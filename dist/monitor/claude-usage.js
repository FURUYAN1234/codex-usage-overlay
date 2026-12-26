import { execFile, spawn } from 'node:child_process';
import { access, copyFile, mkdir, readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const CLAUDE_HELPER_SOURCE_PATH = path.join(currentDir, 'claude-statusline-helper.cjs');
export const CLAUDE_HELPER_FILENAME = 'claude-statusline.cjs';
export const CLAUDE_CACHE_FILENAME = 'claude-rate-limits.json';
export const CLAUDE_MIN_CLI_VERSION = '2.1.80';
export const CLAUDE_UPDATE_COMMAND = 'npm install -g @anthropic-ai/claude-code@latest';

const MESSAGES = {
  invalid_settings: 'Could not read ~/.claude/settings.json safely / ~/.claude/settings.json の形式を確認できなかったため変更を中止しました',
  custom_existing: 'Existing Claude Code statusLine preserved / 既存のstatusLine設定を保護するため上書きしていません',
  setup_failed: 'Could not configure Claude Code statusLine / Claude Code のstatusLine連携を設定できませんでした',
  remove_failed: 'Could not remove Claude Code statusLine / Claude Code のstatusLine連携を解除できませんでした',
  update_failed: 'Could not update Claude Code CLI automatically / Claude Code CLI の自動更新に失敗しました',
  npm_missing: 'npm was not found (Node.js required for auto-update) / 自動更新に必要な npm（Node.js）が見つかりませんでした',
  response: 'Could not read Claude statusLine cache / Claudeのローカル残量データを確認できませんでした',
  cancelled: 'Request canceled / 取得を中止しました'
};

export class ClaudeUsageReadError extends Error {
  constructor(code) {
    super(MESSAGES[code] || MESSAGES.response);
    this.code = code;
  }
}

export function claudeErrorMessage(error) {
  return error instanceof ClaudeUsageReadError
    ? MESSAGES[error.code] || MESSAGES.response
    : MESSAGES.response;
}

export function resolveClaudePaths({ env = process.env, home = homedir() } = {}) {
  const baseDir = env.AI_USAGE_CLAUDE_DATA_DIR
    ? path.resolve(env.AI_USAGE_CLAUDE_DATA_DIR)
    : env.LOCALAPPDATA
      ? path.join(env.LOCALAPPDATA, 'codex-usage-overlay')
      : path.join(home, '.cache', 'codex-usage-overlay');
  const claudeDir = path.join(home, '.claude');
  const settingsPath = path.join(claudeDir, 'settings.json');
  const helperPath = path.join(baseDir, CLAUDE_HELPER_FILENAME);
  const cachePath = env.AI_USAGE_CLAUDE_CACHE_PATH
    ? path.resolve(env.AI_USAGE_CLAUDE_CACHE_PATH)
    : path.join(baseDir, CLAUDE_CACHE_FILENAME);
  return { baseDir, claudeDir, settingsPath, helperPath, cachePath };
}

export function toPosixPath(filePath) {
  return String(filePath || '').replace(/\\/g, '/');
}

export function buildManagedStatusLineCommand(helperPath) {
  return `node "${toPosixPath(helperPath)}"`;
}

export function isManagedStatusLine(statusLine, helperPath) {
  if (!statusLine || typeof statusLine !== 'object') return false;
  if (statusLine.type !== 'command' || typeof statusLine.command !== 'string') return false;
  const normalizedCmd = toPosixPath(statusLine.command).toLowerCase();
  const normalizedHelper = toPosixPath(helperPath).toLowerCase();
  return normalizedCmd.includes(normalizedHelper) || normalizedCmd.includes('codex-usage-overlay/claude-statusline.cjs');
}

export function buildManualSettingsSnippet(helperPath) {
  return JSON.stringify({
    statusLine: {
      type: 'command',
      command: buildManagedStatusLineCommand(helperPath)
    }
  }, null, 2);
}

export function buildCustomStatusLineSnippet(cachePath) {
  const target = toPosixPath(cachePath);
  return [
    `// Save Claude Code statusLine rate_limits for AI Usage (${target})`,
    `if (data?.rate_limits) {`,
    `  fs.mkdirSync(${JSON.stringify(toPosixPath(path.dirname(cachePath)))}, { recursive: true });`,
    `  fs.writeFileSync(${JSON.stringify(target)}, JSON.stringify({`,
    `    schemaVersion: 1,`,
    `    source: 'claude-code-statusline',`,
    `    updatedAt: new Date().toISOString(),`,
    `    rate_limits: {`,
    `      five_hour: data.rate_limits.five_hour ?? null,`,
    `      seven_day: data.rate_limits.seven_day ?? null`,
    `    }`,
    `  }, null, 2));`,
    `}`
  ].join('\n');
}

function parseResetSeconds(value) {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    if (value >= 1e12 && value < 1e16) return Math.floor(value / 1000);
    if (value < 1e12) return Math.floor(value);
    return null;
  }
  if (typeof value === 'string' && value.trim()) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms) && ms > 0 && ms < 1e16) return Math.floor(ms / 1000);
  }
  return null;
}

function normalizeStatusLineWindow(raw, label) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const used = raw.used_percentage;
  if (typeof used !== 'number' || !Number.isFinite(used) || used < 0 || used > 100) {
    return null;
  }
  const usedPercent = Math.round(used * 10) / 10;
  const remainingPercent = Math.round((100 - used) * 10) / 10;
  return {
    label,
    usedPercent,
    remainingPercent,
    resetsAt: parseResetSeconds(raw.resets_at)
  };
}

export function normalizeClaudeUsage(payload, { now = Date.now(), integration = null } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid Claude statusLine payload');
  }
  const rateLimits = payload.rate_limits && typeof payload.rate_limits === 'object' && !Array.isArray(payload.rate_limits)
    ? payload.rate_limits
    : payload;
  const primary = normalizeStatusLineWindow(rateLimits.five_hour, '5-hour window / 5時間枠');
  const secondary = normalizeStatusLineWindow(rateLimits.seven_day, 'Weekly window / 週間枠');
  if (!primary && !secondary) {
    throw new Error('Missing Claude statusLine rate_limits windows');
  }

  let updatedAt = new Date(now).toISOString();
  if (typeof payload.updatedAt === 'string' && Number.isFinite(Date.parse(payload.updatedAt))) {
    updatedAt = new Date(Date.parse(payload.updatedAt)).toISOString();
  }

  return {
    status: 'ready',
    source: 'statusline',
    updatedAt,
    plan: null,
    integration,
    buckets: [{
      id: 'claude',
      title: 'Claude',
      primary,
      secondary
    }]
  };
}

export async function inspectClaudeStatusLineConfig({ env = process.env, home = homedir(), readText = readFile } = {}) {
  const paths = resolveClaudePaths({ env, home });
  let raw;
  try {
    raw = await readText(paths.settingsPath, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return {
        mode: 'unconfigured',
        managed: false,
        hasCustom: false,
        settingsValid: true,
        ...paths
      };
    }
    return {
      mode: 'invalid_settings',
      managed: false,
      hasCustom: false,
      settingsValid: false,
      ...paths
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return {
      mode: 'invalid_settings',
      managed: false,
      hasCustom: false,
      settingsValid: false,
      ...paths
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      mode: 'invalid_settings',
      managed: false,
      hasCustom: false,
      settingsValid: false,
      ...paths
    };
  }

  if (!parsed.statusLine) {
    return {
      mode: 'unconfigured',
      managed: false,
      hasCustom: false,
      settingsValid: true,
      ...paths
    };
  }

  if (isManagedStatusLine(parsed.statusLine, paths.helperPath)) {
    return {
      mode: 'managed',
      managed: true,
      hasCustom: false,
      settingsValid: true,
      ...paths
    };
  }

  return {
    mode: 'custom_existing',
    managed: false,
    hasCustom: true,
    settingsValid: true,
    ...paths
  };
}

async function writeTextAtomic(filePath, content) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  await writeFile(tmpPath, content, 'utf8');
  try {
    await rename(tmpPath, filePath);
  } catch {
    await copyFile(tmpPath, filePath);
    await unlink(tmpPath).catch(() => {});
  }
}

export async function configureClaudeStatusLine({
  env = process.env,
  home = homedir(),
  helperSourcePath = CLAUDE_HELPER_SOURCE_PATH
} = {}) {
  const paths = resolveClaudePaths({ env, home });
  const helperCode = await readFile(helperSourcePath, 'utf8');
  await writeTextAtomic(paths.helperPath, helperCode);

  let settings = {};
  try {
    const raw = await readFile(paths.settingsPath, 'utf8');
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new ClaudeUsageReadError('invalid_settings');
    }
    settings = parsed;
  } catch (error) {
    if (error instanceof ClaudeUsageReadError) throw error;
    if (error?.code !== 'ENOENT') {
      throw new ClaudeUsageReadError('invalid_settings');
    }
  }

  if (settings.statusLine && !isManagedStatusLine(settings.statusLine, paths.helperPath)) {
    return {
      ok: false,
      reason: 'custom_existing',
      paths
    };
  }

  const nextSettings = {
    ...settings,
    statusLine: {
      type: 'command',
      command: buildManagedStatusLineCommand(paths.helperPath)
    }
  };
  await writeTextAtomic(paths.settingsPath, `${JSON.stringify(nextSettings, null, 2)}\n`);
  return {
    ok: true,
    reason: 'configured',
    paths
  };
}

export async function removeClaudeStatusLine({ env = process.env, home = homedir() } = {}) {
  const paths = resolveClaudePaths({ env, home });
  let settings;
  try {
    const raw = await readFile(paths.settingsPath, 'utf8');
    settings = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch (error) {
    if (error?.code === 'ENOENT') {
      await unlink(paths.cachePath).catch(() => {});
      return { ok: true, reason: 'already_absent', paths };
    }
    throw new ClaudeUsageReadError('invalid_settings');
  }

  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new ClaudeUsageReadError('invalid_settings');
  }

  if (settings.statusLine && !isManagedStatusLine(settings.statusLine, paths.helperPath)) {
    return { ok: false, reason: 'custom_existing', paths };
  }

  if ('statusLine' in settings) {
    const nextSettings = { ...settings };
    delete nextSettings.statusLine;
    await writeTextAtomic(paths.settingsPath, `${JSON.stringify(nextSettings, null, 2)}\n`);
  }
  await unlink(paths.cachePath).catch(() => {});
  return { ok: true, reason: 'removed', paths };
}

export function parseSemver(text) {
  const match = String(text || '').match(/(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    raw: `${match[1]}.${match[2]}.${match[3]}`
  };
}

export function isSupportedClaudeCliVersion(versionText) {
  const parsed = parseSemver(versionText);
  if (!parsed) return null;
  if (parsed.major !== 2) return parsed.major > 2;
  if (parsed.minor !== 1) return parsed.minor > 1;
  return parsed.patch >= 80;
}

export async function detectClaudeCliInfo({
  env = process.env,
  home = homedir(),
  execFileImpl = execFile,
  readText = readFile,
  platform = process.platform,
  timeoutMs = 8000
} = {}) {
  // 1. まず Windows npm グローバル導入版の package.json を即時読み取り（サブプロセス・タイムアウト不要）
  if (platform === 'win32') {
    const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const npmPkgPaths = [
      path.join(appData, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'package.json'),
      ...(env.NVM_SYMLINK ? [path.join(env.NVM_SYMLINK, 'node_modules', '@anthropic-ai', 'claude-code', 'package.json')] : [])
    ];
    for (const pkgPath of npmPkgPaths) {
      try {
        const raw = await readText(pkgPath, 'utf8');
        const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
        const ver = parseSemver(parsed?.version);
        if (ver) {
          const supported = Boolean(isSupportedClaudeCliVersion(ver.raw));
          return { status: supported ? 'supported' : 'outdated', version: ver.raw, supported };
        }
      } catch { /* 次候補へ */ }
    }
  }

  // 2. PATH 上の claude --version を確認
  const run = (cmd, args) => new Promise(resolve => {
    try {
      execFileImpl(cmd, args, { timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) => {
        if (error) return resolve(null);
        const parsed = parseSemver(`${stdout || ''}\n${stderr || ''}`);
        resolve(parsed ? parsed.raw : null);
      });
    } catch {
      resolve(null);
    }
  });

  const version = platform === 'win32'
    ? (await run('claude.exe', ['--version'])) || (await run('cmd.exe', ['/d', '/s', '/c', 'claude --version']))
    : await run('claude', ['--version']);

  if (version) {
    const supported = Boolean(isSupportedClaudeCliVersion(version));
    return {
      status: supported ? 'supported' : 'outdated',
      version,
      supported
    };
  }

  // 3. Claude Desktop 同梱の claude-code ディレクトリを確認
  if (platform === 'win32') {
    const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
    const bundledRoot = path.join(appData, 'Claude', 'claude-code');
    try {
      const dirs = await readdir(bundledRoot, { withFileTypes: true });
      const versions = dirs
        .filter(d => d.isDirectory())
        .map(d => parseSemver(d.name))
        .filter(Boolean)
        .sort((a, b) => (b.major - a.major) || (b.minor - a.minor) || (b.patch - a.patch));
      if (versions.length > 0) {
        const latest = versions[0].raw;
        const supported = Boolean(isSupportedClaudeCliVersion(latest));
        return { status: supported ? 'supported' : 'outdated', version: latest, supported };
      }
    } catch { /* 未導入 */ }
  }

  return { status: 'missing', version: null, supported: false };
}

function buildCliHint(cliInfo) {
  if (!cliInfo || cliInfo.status === 'supported') return '';
  if (cliInfo.status === 'outdated') {
    return `\n⚠ Detected CLI: v${cliInfo.version} (needs v${CLAUDE_MIN_CLI_VERSION}+) / 現在の CLI は v${cliInfo.version} のため v${CLAUDE_MIN_CLI_VERSION} 以上へ要更新`;
  }
  return `\n⚠ claude CLI not found (needs v${CLAUDE_MIN_CLI_VERSION}+) / ターミナル版 claude CLI 未検出（v${CLAUDE_MIN_CLI_VERSION} 以上が必要）`;
}

export async function resolveNpmExecutable({ env = process.env, platform = process.platform, checkAccess = access } = {}) {
  const candidates = [];
  if (platform === 'win32') {
    const programFiles = env.ProgramFiles || 'C:\\Program Files';
    const programFilesX86 = env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const localAppData = env.LOCALAPPDATA || '';
    if (env.NVM_SYMLINK) candidates.push(path.join(env.NVM_SYMLINK, 'npm.cmd'));
    candidates.push(path.join(programFiles, 'nodejs', 'npm.cmd'));
    candidates.push(path.join(programFilesX86, 'nodejs', 'npm.cmd'));
    if (localAppData) candidates.push(path.join(localAppData, 'Programs', 'nodejs', 'npm.cmd'));
    for (const dir of (env.PATH || '').split(path.delimiter)) {
      if (!dir) continue;
      candidates.push(path.join(dir.replace(/^"|"$/g, ''), 'npm.cmd'));
    }
  } else {
    for (const dir of (env.PATH || '').split(path.delimiter)) {
      if (!dir) continue;
      candidates.push(path.join(dir.replace(/^"|"$/g, ''), 'npm'));
    }
  }
  const seen = new Set();
  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      await checkAccess(candidate);
      return candidate;
    } catch { /* 次候補へ */ }
  }
  return null;
}

export async function resolveNpmRunner({ env = process.env, platform = process.platform, checkAccess = access } = {}) {
  const npmExe = await resolveNpmExecutable({ env, platform, checkAccess });
  if (!npmExe) return null;
  if (platform === 'win32') {
    const dir = path.dirname(npmExe);
    const nodeExe = path.join(dir, 'node.exe');
    const npmCliJs = path.join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js');
    try {
      await checkAccess(nodeExe);
      await checkAccess(npmCliJs);
      return { command: nodeExe, prefixArgs: [npmCliJs], verbatim: false, npmExe };
    } catch {
      return { command: 'cmd.exe', prefixArgs: ['/d', '/s', '/c'], rawCmdPrefix: `"${npmExe}"`, verbatim: true, npmExe };
    }
  }
  return { command: npmExe, prefixArgs: [], verbatim: false, npmExe };
}

export async function updateClaudeCli({
  spawnProcess = spawn,
  env = process.env,
  home = homedir(),
  platform = process.platform,
  timeoutMs = 180000,
  signal,
  checkAccess = access,
  readText = readFile,
  execFileImpl = execFile
} = {}) {
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');
  const runner = await resolveNpmRunner({ env, platform, checkAccess });
  if (!runner) throw new ClaudeUsageReadError('npm_missing');
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');

  const npmArgs = ['install', '-g', '@anthropic-ai/claude-code@latest'];
  const cmd = runner.command;
  const args = runner.verbatim
    ? [...runner.prefixArgs, `"${runner.rawCmdPrefix} ${npmArgs.join(' ')}"`]
    : [...runner.prefixArgs, ...npmArgs];

  await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (err) reject(err);
      else resolve();
    };

    let child;
    try {
      child = spawnProcess(cmd, args, {
        cwd: tmpdir(),
        env,
        windowsHide: true,
        windowsVerbatimArguments: Boolean(runner.verbatim),
        stdio: ['ignore', 'ignore', 'ignore']
      });
    } catch {
      finish(new ClaudeUsageReadError('update_failed'));
      return;
    }

    const killChild = () => {
      try { child.kill(); } catch {}
    };
    const onAbort = () => {
      killChild();
      finish(new ClaudeUsageReadError('cancelled'));
    };
    const timer = setTimeout(() => {
      killChild();
      finish(new ClaudeUsageReadError('update_failed'));
    }, timeoutMs);

    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', () => finish(new ClaudeUsageReadError('update_failed')));
    child.on('exit', code => {
      if (code === 0) finish(null);
      else finish(new ClaudeUsageReadError('update_failed'));
    });
  });

  const cli = await detectClaudeCliInfo({ env, home, readText, execFileImpl, platform });
  if (!cli.supported) {
    throw new ClaudeUsageReadError('update_failed');
  }
  return { ok: true, cli };
}

export const CLAUDE_LAUNCHER_FILENAME = 'launch-claude-cli.cmd';
export const CLAUDE_SESSION_DIRNAME = 'claude-session';

export async function launchClaudeTerminal({
  openPath,
  env = process.env,
  home = homedir(),
  platform = process.platform
} = {}) {
  if (platform !== 'win32' || typeof openPath !== 'function') return false;
  const paths = resolveClaudePaths({ env, home });
  const launcherPath = path.join(paths.baseDir, CLAUDE_LAUNCHER_FILENAME);
  const sessionDir = path.join(paths.baseDir, CLAUDE_SESSION_DIRNAME);
  const script = [
    '@echo off',
    'chcp 65001 >nul',
    'title Claude Code CLI (AI Usage)',
    'set "PATH=%APPDATA%\\npm;%PATH%"',
    `if not exist "${sessionDir}" mkdir "${sessionDir}"`,
    `cd /d "${sessionDir}"`,
    'echo ============================================================',
    'echo   AI Usage - Claude Code statusLine Sync / Claude 残量同期',
    'echo ============================================================',
    'echo   [1] If prompted to sign in, log in with your Claude paid plan.',
    'echo       未ログインの場合は、案内に従い Claude 有料プランでログイン。',
    'echo   [2] If "Trust this folder?" appears (first time only):',
    'echo       Press Down Arrow -^> Enter ("Yes, I trust this folder")',
    'echo       「Trust this folder?」が出たら（初回のみ）: ↓キー → Enter',
    'echo   [3] Type a short message (e.g. hi) and press Enter.',
    'echo       入力欄が出たら「hi」など一言だけ打って Enter。',
    'echo   [4] When Claude replies, AI Usage updates automatically.',
    'echo       返答が出た瞬間に AI Usage へ 5時間枠・週間枠が反映されます。',
    'echo ============================================================',
    'echo.',
    'call claude',
    'echo.',
    'pause',
    ''
  ].join('\r\n');
  try {
    await mkdir(sessionDir, { recursive: true });
    await writeTextAtomic(launcherPath, script);
    const err = await openPath(launcherPath);
    return !err;
  } catch {
    return false;
  }
}

export async function readClaudeUsage({
  env = process.env,
  home = homedir(),
  now = Date.now(),
  readText = readFile,
  statFile = stat,
  detectCli = detectClaudeCliInfo,
  signal
} = {}) {
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');
  const config = await inspectClaudeStatusLineConfig({ env, home, readText });
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');

  const cliInfo = detectCli ? await detectCli().catch(() => null) : null;
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');

  const integration = {
    mode: config.mode,
    managed: config.managed,
    hasCustom: config.hasCustom,
    cachePath: toPosixPath(config.cachePath),
    helperPath: toPosixPath(config.helperPath),
    cli: cliInfo
  };

  let raw;
  let fallbackTime = now;
  try {
    raw = await readText(config.cachePath, 'utf8');
    try {
      const info = await statFile(config.cachePath);
      if (typeof info?.mtimeMs === 'number' && Number.isFinite(info.mtimeMs)) {
        fallbackTime = info.mtimeMs;
      }
    } catch { /* mtime が取れない場合は now を使用 */ }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw new ClaudeUsageReadError('response');
    }
    const cliHint = buildCliHint(cliInfo);
    if (config.mode === 'managed') {
      return {
        status: 'waiting',
        source: 'statusline',
        updatedAt: new Date(now).toISOString(),
        plan: null,
        integration,
        message: `Waiting for 1 turn in terminal Claude Code CLI (v${CLAUDE_MIN_CLI_VERSION}+). Claude Desktop chat does not update this card.\n設定済み。ターミナルで Claude Code CLI（v${CLAUDE_MIN_CLI_VERSION}以上）から1回送信すると自動反映されます（デスクトップ版の通常チャットは対象外・ブラウザー認証は開きません）。${cliHint}`,
        buckets: []
      };
    }
    if (config.mode === 'custom_existing') {
      return {
        status: 'setup_custom',
        source: 'statusline',
        updatedAt: new Date(now).toISOString(),
        plan: null,
        integration,
        message: `Existing statusLine preserved. Terminal Claude Code CLI (v${CLAUDE_MIN_CLI_VERSION}+) only — save rate_limits JSON from your script.\n既存 statusLine を保護しています。ターミナル版 Claude Code CLI（v${CLAUDE_MIN_CLI_VERSION}以上）専用です（デスクトップ版の通常チャットは対象外）。${cliHint}`,
        buckets: []
      };
    }
    if (config.mode === 'invalid_settings') {
      throw new ClaudeUsageReadError('invalid_settings');
    }
    return {
      status: 'setup_required',
      source: 'statusline',
      updatedAt: new Date(now).toISOString(),
      plan: null,
      integration,
      message: `For terminal Claude Code CLI (v${CLAUDE_MIN_CLI_VERSION}+) via official statusLine (no credentials/API). Claude Desktop chat is not supported.\nターミナル版 Claude Code CLI（v${CLAUDE_MIN_CLI_VERSION}以上）の公式 statusLine 専用です（認証情報・API送信なし。デスクトップ版の通常チャットは対象外）。${cliHint}`,
      buckets: []
    };
  }

  try {
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
    return normalizeClaudeUsage(parsed, { now: fallbackTime, integration });
  } catch {
    throw new ClaudeUsageReadError('response');
  }
}
