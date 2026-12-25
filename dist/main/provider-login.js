import { spawn } from 'node:child_process';
import { access, readdir, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { resolveCodexExecutable } from '../monitor/account-usage.js';
import { resolveAgyExecutable } from '../monitor/antigravity-usage.js';
import { resolveMuseCommand } from '../monitor/muse-usage.js';

// ログイン時に外部ブラウザーへ開くことを許可する公式認証ホストのみ
const ALLOWED_LOGIN_HOSTS = new Set([
  'auth.meta.com',
  'www.meta.ai',
  'meta.ai',
  'claude.ai',
  'claude.com',
  'console.anthropic.com',
  'platform.claude.com',
  'accounts.google.com',
  'auth.openai.com',
  'chatgpt.com',
  'localhost',
  '127.0.0.1'
]);

export function isAllowedLoginUrl(raw) {
  try {
    const parsed = new URL(raw);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (isLocal) return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    return parsed.protocol === 'https:' && ALLOWED_LOGIN_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function extractLoginHints(text) {
  const clean = String(text || '').replace(/\x1b\[[0-9;]*[A-Za-z]/g, '');
  const urls = [...clean.matchAll(/https?:\/\/[^\s"'<>)\]]+/g)]
    .map(m => m[0].replace(/[.,;:]+$/, ''))
    .filter(isAllowedLoginUrl);
  const codeFromUrl = urls.map(u => {
    try { return new URL(u).searchParams.get('code') || new URL(u).searchParams.get('user_code') || ''; }
    catch { return ''; }
  }).find(c => /^[A-Z0-9-]{4,24}$/i.test(c)) || null;
  const codeFromText = clean.match(/(?:confirm this code matches|code|コード)[:\s\r\n]+([A-Z0-9]{3,8}-[A-Z0-9]{3,8})/i)?.[1] || null;
  return {
    url: urls[0] || null,
    code: codeFromUrl || codeFromText || null,
    wantsEnter: /press enter/i.test(clean)
  };
}

export async function resolveClaudeLoginExecutable({ env = process.env, home = homedir(), checkAccess = access } = {}) {
  const appData = env.APPDATA || path.join(home, 'AppData', 'Roaming');
  const bundledRoot = path.join(appData, 'Claude', 'claude-code');
  try {
    const entries = await readdir(bundledRoot, { withFileTypes: true });
    const candidates = await Promise.all(entries.filter(e => e.isDirectory()).map(async e => {
      const exe = path.join(bundledRoot, e.name, 'claude.exe');
      try { return { exe, mtime: (await stat(exe)).mtimeMs, supportsAuthLogin: true }; } catch { return null; }
    }));
    const latest = candidates.filter(Boolean).sort((a, b) => b.mtime - a.mtime)[0];
    if (latest) return latest;
  } catch { /* フォールバックへ */ }

  const names = process.platform === 'win32' ? ['claude.exe', 'claude.cmd'] : ['claude'];
  for (const dir of (env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const clean = dir.replace(/^"|"$/g, '');
    for (const name of names) {
      const candidate = path.join(clean, name);
      try { await checkAccess(candidate); return { exe: candidate, supportsAuthLogin: false }; } catch {}
    }
  }
  return null;
}

export async function resolveLoginCommand(providerId) {
  if (providerId === 'claude') {
    const found = await resolveClaudeLoginExecutable();
    if (!found || !found.supportsAuthLogin) return null;
    return { command: found.exe, args: ['auth', 'login'], autoOpenBrowser: false };
  }
  if (providerId === 'muse') {
    const target = await resolveMuseCommand().catch(() => null);
    if (!target) return null;
    if (target.command === 'wsl.exe') {
      return { command: 'wsl.exe', args: ['-d', 'Ubuntu', '--', target.args[3], 'login'], autoOpenBrowser: true };
    }
    return { command: target.command, args: ['login'], autoOpenBrowser: true };
  }
  if (providerId === 'antigravity') {
    const exe = await resolveAgyExecutable().catch(() => null);
    if (!exe) return null;
    return { command: exe, args: ['login'], autoOpenBrowser: true };
  }
  if (providerId === 'codex') {
    const exe = await resolveCodexExecutable().catch(() => null);
    if (!exe) return null;
    return { command: exe, args: ['login'], autoOpenBrowser: true };
  }
  return null;
}

export function createLoginManager({ openExternal, spawnProcess = spawn, resolveCommand = resolveLoginCommand, onStateChange, onComplete } = {}) {
  const active = new Map();

  function cancel(providerId) {
    const entry = active.get(providerId);
    if (!entry) return;
    entry.cancelled = true;
    clearTimeout(entry.timer);
    try { entry.child.kill(); } catch {}
    active.delete(providerId);
    onStateChange?.(providerId, null);
  }

  function cancelAll() {
    for (const id of [...active.keys()]) cancel(id);
  }

  async function start(providerId) {
    cancel(providerId);
    onStateChange?.(providerId, { active: true, code: null, opened: false, preparing: true });
    const spec = await resolveCommand(providerId);
    if (!spec) {
      onStateChange?.(providerId, null);
      return false;
    }

    let child;
    try {
      child = spawnProcess(spec.command, [...spec.args], {
        cwd: tmpdir(),
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe']
      });
    } catch {
      onStateChange?.(providerId, null);
      return false;
    }

    const entry = {
      child,
      cancelled: false,
      openedUrl: null,
      sentEnter: false,
      code: null,
      buffer: '',
      timer: setTimeout(() => cancel(providerId), 300_000)
    };
    active.set(providerId, entry);
    onStateChange?.(providerId, { active: true, code: null, opened: false, preparing: false });

    const handleOutput = chunk => {
      if (entry.cancelled) return;
      entry.buffer += chunk.toString('utf8');
      if (entry.buffer.length > 32 * 1024) entry.buffer = entry.buffer.slice(-16 * 1024);
      const hints = extractLoginHints(entry.buffer);
      let changed = false;
      if (hints.code && hints.code !== entry.code) {
        entry.code = hints.code;
        changed = true;
      }
      if (hints.url && !entry.openedUrl && spec.autoOpenBrowser) {
        entry.openedUrl = hints.url;
        changed = true;
        try { void openExternal?.(hints.url); } catch {}
      }
      if (hints.wantsEnter && !entry.sentEnter) {
        entry.sentEnter = true;
        try { child.stdin?.write('\n'); } catch {}
      }
      if (changed) {
        onStateChange?.(providerId, { active: true, code: entry.code, opened: Boolean(entry.openedUrl || !spec.autoOpenBrowser) });
      }
    };

    child.stdout?.setEncoding?.('utf8');
    child.stderr?.setEncoding?.('utf8');
    child.stdout?.on('data', handleOutput);
    child.stderr?.on('data', handleOutput);
    child.stdin?.on('error', () => {});
    child.on('error', () => {
      if (entry.cancelled) return;
      clearTimeout(entry.timer);
      active.delete(providerId);
      onStateChange?.(providerId, null);
      onComplete?.(providerId, false);
    });
    child.on('exit', code => {
      if (entry.cancelled) return;
      clearTimeout(entry.timer);
      active.delete(providerId);
      onStateChange?.(providerId, null);
      onComplete?.(providerId, code === 0);
    });
    return true;
  }

  return { start, cancel, cancelAll };
}
