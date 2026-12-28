import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';

// Antigravity CLI へ渡す引数境界（読み取り専用の残量照会・認証状態確認のみ許可）
export const ANTIGRAVITY_CLI_ARGS = Object.freeze(['usage', '--json']);
export const ANTIGRAVITY_AUTH_STATUS_ARGS = Object.freeze(['login', '--status']);

export function resolveAntigravitySessionPaths({ home = homedir() } = {}) {
  const base = path.join(home, '.gemini');
  return [
    path.join(base, 'antigravity-unified-session'),
    path.join(base, 'antigravity-cli', 'cache')
  ];
}

const MESSAGES = {
  missing: 'Antigravity CLI not found / Antigravity CLIが見つかりません',
  timeout: 'Antigravity request timed out / Antigravityの取得がタイムアウトしました',
  connection: 'Could not connect to Antigravity / Antigravityに接続できませんでした',
  account: 'Could not fetch Antigravity usage / Antigravityの残量を取得できませんでした',
  response: 'Could not read Antigravity data / Antigravityの残量データを確認できませんでした',
  cancelled: 'Request canceled / 取得を中止しました',
  cleanup: 'Could not confirm helper exit / 取得用プロセスの終了を確認できませんでした'
};

export class AntigravityUsageReadError extends Error {
  constructor(code) {
    super(MESSAGES[code] || MESSAGES.response);
    this.code = code;
  }
}

export function antigravityErrorMessage(error) {
  return error instanceof AntigravityUsageReadError
    ? MESSAGES[error.code] || MESSAGES.response
    : MESSAGES.response;
}

function isPermanentAuthError(text) {
  return /\b(?:401|403)\b|unauthori[sz]ed|forbidden|unauthenticated|not signed in|sign in|login required|api key|invalid.*token/i.test(text);
}

function isTransientCliError(text) {
  return /context deadline exceeded|timed? out|connection (?:refused|reset|closed)|eof|unavailable|temporarily|broken pipe|error sending request/i.test(text);
}

function labelForWindow(windowType) {
  if (windowType === '5h') return '5-hour window / 5時間枠';
  if (windowType === 'weekly') return 'Weekly window / 週間枠';
  return 'Usage window / 利用枠';
}

function parseResetTimestamp(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || ms <= 0 || ms >= 1e16) return null;
  return Math.floor(ms / 1000);
}

function normalizeWindowBucket(bucket) {
  if (!bucket || typeof bucket !== 'object') return null;
  const fraction = bucket.remaining_fraction;
  if (typeof fraction !== 'number' || !Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
    return null;
  }
  const remainingPercent = Math.round(fraction * 1000) / 10;
  const usedPercent = Math.round((100 - remainingPercent) * 10) / 10;
  return {
    label: labelForWindow(bucket.window),
    usedPercent,
    remainingPercent,
    resetsAt: parseResetTimestamp(bucket.reset_time)
  };
}

function sanitizeTitle(value, fallback) {
  const cleaned = typeof value === 'string'
    ? value.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 80)
    : '';
  return cleaned || fallback;
}

export function normalizeAntigravityUsage(payload, now = Date.now()) {
  if (!payload || typeof payload !== 'object' || payload.status !== 'SUCCESS') {
    throw new Error('Invalid Antigravity usage status');
  }
  const command = payload.command;
  const groups = command?.name === 'usage' ? command?.data?.groups : null;
  if (!Array.isArray(groups) || groups.length === 0) {
    throw new Error('Missing Antigravity usage groups');
  }
  const buckets = groups.map((group, index) => {
    const rawBuckets = Array.isArray(group?.buckets) ? group.buckets : [];
    const fiveHour = rawBuckets.find(item => item?.window === '5h');
    const weekly = rawBuckets.find(item => item?.window === 'weekly');
    const others = rawBuckets.filter(item => item !== fiveHour && item !== weekly);
    let primary = normalizeWindowBucket(fiveHour);
    let secondary = normalizeWindowBucket(weekly);
    if (!primary && others.length > 0) primary = normalizeWindowBucket(others.shift());
    if (!secondary && others.length > 0) secondary = normalizeWindowBucket(others.shift());
    const idBase = typeof group?.name === 'string'
      ? group.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      : '';
    return {
      id: `antigravity-${idBase || index}`,
      title: sanitizeTitle(group?.name, `Antigravity ${index + 1}`),
      primary,
      secondary
    };
  });
  return {
    status: 'ready',
    updatedAt: new Date(now).toISOString(),
    buckets
  };
}

export async function resolveAgyExecutable({ env = process.env, home = homedir(), checkAccess = access } = {}) {
  const names = process.platform === 'win32' ? ['agy.exe', 'agy.cmd'] : ['agy'];
  for (const directory of (env.PATH || '').split(path.delimiter)) {
    if (!directory) continue;
    const cleanDir = directory.replace(/^"|"$/g, '');
    for (const name of names) {
      const candidate = path.join(cleanDir, name);
      try {
        await checkAccess(candidate);
        return candidate;
      } catch { /* 次の候補を探索 */ }
    }
  }
  const fallback = path.join(home, '.gemini', 'bin', process.platform === 'win32' ? 'agy.exe' : 'agy');
  try {
    await checkAccess(fallback);
    return fallback;
  } catch { /* 未導入 */ }
  throw new AntigravityUsageReadError('missing');
}

function runSingleAttempt({ command, spawnProcess, timeoutMs, closeTimeoutMs, signal }) {
  if (signal?.aborted) return Promise.reject(new AntigravityUsageReadError('cancelled'));
  return new Promise((resolve, reject) => {
    let child;
    let finished = false;
    let exited = false;
    let stdout = '';
    let stderr = '';
    let timer;

    const abort = () => finish(new AntigravityUsageReadError('cancelled'));

    const finish = (error, value) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      const settle = () => (error ? reject(error) : resolve(value));
      if (!child || exited) {
        settle();
        return;
      }
      const closeTimer = setTimeout(() => reject(new AntigravityUsageReadError('cleanup')), closeTimeoutMs);
      child.once('exit', () => {
        clearTimeout(closeTimer);
        settle();
      });
      try { child.kill(); } catch { /* exit イベントまたは closeTimer で処理 */ }
    };

    try {
      child = spawnProcess(command, [...ANTIGRAVITY_CLI_ARGS], {
        cwd: tmpdir(),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      const pipeError = () => finish(new AntigravityUsageReadError('connection'));
      child.stdout.on('error', pipeError);
      child.stderr.on('error', pipeError);
      child.stdout.on('data', chunk => {
        if (finished) return;
        stdout += chunk.toString('utf8');
        if (stdout.length > 1024 * 1024) finish(new AntigravityUsageReadError('response'));
      });
      // エラー種別判定のみに使用し、生文字列は外部へ露出しない
      child.stderr.on('data', chunk => {
        if (finished) return;
        if (stderr.length < 16 * 1024) stderr += chunk.toString('utf8');
      });
      child.on('error', () => {
        if (child.pid == null) exited = true;
        finish(new AntigravityUsageReadError('connection'));
      });
      child.on('exit', code => {
        exited = true;
        if (finished) return;
        const combined = `${stdout}\n${stderr}`;
        if (code !== 0) {
          if (isPermanentAuthError(combined)) return finish(new AntigravityUsageReadError('account'));
          if (isTransientCliError(combined)) return finish(new AntigravityUsageReadError('timeout'));
          return finish(new AntigravityUsageReadError('account'));
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          finish(null, normalizeAntigravityUsage(parsed));
        } catch {
          finish(new AntigravityUsageReadError('response'));
        }
      });
      timer = setTimeout(() => finish(new AntigravityUsageReadError('timeout')), timeoutMs);
      signal?.addEventListener('abort', abort, { once: true });
    } catch {
      finish(new AntigravityUsageReadError('connection'));
    }
  });
}

function waitDelay(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new AntigravityUsageReadError('cancelled'));
    const onAbort = () => {
      clearTimeout(timer);
      reject(new AntigravityUsageReadError('cancelled'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function readAntigravityUsage({
  executable,
  spawnProcess = spawn,
  timeoutMs = 45000,
  overallTimeoutMs = 95000,
  closeTimeoutMs = 2000,
  retryDelayMs = 1500,
  maxAttempts = 2,
  signal
} = {}) {
  const command = executable || await resolveAgyExecutable();
  if (signal?.aborted) throw new AntigravityUsageReadError('cancelled');

  const deadline = Date.now() + overallTimeoutMs;
  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new AntigravityUsageReadError('timeout');
    const attemptTimeout = Math.min(timeoutMs, remaining);
    try {
      return await runSingleAttempt({ command, spawnProcess, timeoutMs: attemptTimeout, closeTimeoutMs, signal });
    } catch (error) {
      lastError = error;
      if (!(error instanceof AntigravityUsageReadError)) throw new AntigravityUsageReadError('response');
      if (error.code === 'cancelled' || error.code === 'cleanup' || error.code === 'account' || error.code === 'missing' || error.code === 'response') {
        throw error;
      }
      if (attempt < maxAttempts) {
        const leftAfter = deadline - Date.now();
        if (leftAfter <= 0) throw new AntigravityUsageReadError('timeout');
        await waitDelay(Math.min(retryDelayMs, leftAfter), signal);
      }
    }
  }
  throw lastError || new AntigravityUsageReadError('timeout');
}

// 認証状態の変化（サインイン完了・アカウント切替）だけを SHA-256 ハッシュで検知する。
// メールアドレス等の生文字列は絶対に返却・保存しない。
export async function readAntigravityAuthFingerprint({
  executable,
  spawnProcess = spawn,
  timeoutMs = 10000,
  signal
} = {}) {
  if (signal?.aborted) return null;
  let command;
  try {
    command = executable || await resolveAgyExecutable();
  } catch {
    return null;
  }
  if (signal?.aborted) return null;
  return new Promise(resolve => {
    let child;
    let finished = false;
    let stdout = '';
    let timer;
    const done = value => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      if (child && !child.killed && child.exitCode === null) {
        try { child.kill(); } catch {}
      }
      resolve(value);
    };
    const onAbort = () => done(null);
    try {
      child = spawnProcess(command, [...ANTIGRAVITY_AUTH_STATUS_ARGS], {
        cwd: tmpdir(),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      child.stdout?.on('error', () => done(null));
      child.stderr?.on('error', () => done(null));
      child.stdout?.setEncoding?.('utf8');
      child.stdout?.on('data', chunk => {
        if (!finished && stdout.length < 4096) stdout += chunk.toString('utf8');
      });
      child.stderr?.resume?.();
      child.on('error', () => done(null));
      child.on('exit', code => {
        if (code === 0) {
          const normalized = stdout.replace(/\s+/g, ' ').trim();
          const fingerprint = createHash('sha256').update(normalized || 'signed_in').digest('hex');
          done({ signedIn: true, fingerprint });
        } else {
          done({ signedIn: false, fingerprint: 'signed_out' });
        }
      });
      timer = setTimeout(() => done(null), timeoutMs);
      signal?.addEventListener('abort', onAbort, { once: true });
    } catch {
      done(null);
    }
  });
}
