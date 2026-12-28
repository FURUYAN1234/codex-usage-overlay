import { spawn } from 'node:child_process';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { resolveCodexExecutable } from '../monitor/account-usage.js';
import { resolveAgyExecutable } from '../monitor/antigravity-usage.js';
import { resolveMuseCommand } from '../monitor/muse-usage.js';

// ログイン時に外部ブラウザーへ開くことを許可する公式認証ホストのみ
const ALLOWED_LOGIN_HOSTS = new Set([
  'auth.meta.com',
  'www.meta.ai',
  'meta.ai',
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

export async function resolveLoginCommand(providerId) {
  if (providerId === 'grok') {
    return { command: join(homedir(), '.grok', 'bin', process.platform === 'win32' ? 'grok.exe' : 'grok'),
      args: ['login', '--oauth'], autoOpenBrowser: false };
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

  function cancel(providerId, { notifyIfOpened = true } = {}) {
    const entry = active.get(providerId);
    if (!entry) return;
    entry.cancelled = true;
    clearTimeout(entry.timer);
    try { entry.child.kill(); } catch {}
    active.delete(providerId);
    onStateChange?.(providerId, null);
    if (notifyIfOpened && (entry.openedUrl || entry.selfOpensBrowser)) {
      onComplete?.(providerId, false, { cancelled: true, maybeSignedIn: true });
    }
  }

  function cancelAll() {
    for (const id of [...active.keys()]) cancel(id, { notifyIfOpened: false });
  }

  async function start(providerId) {
    cancel(providerId, { notifyIfOpened: false });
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

    const selfOpensBrowser = providerId === 'grok' || providerId === 'antigravity' || providerId === 'codex';
    const entry = {
      child,
      cancelled: false,
      openedUrl: null,
      selfOpensBrowser,
      sentEnter: false,
      code: null,
      buffer: '',
      timer: setTimeout(() => cancel(providerId, { notifyIfOpened: true }), 300_000)
    };
    active.set(providerId, entry);
    onStateChange?.(providerId, { active: true, code: null, opened: selfOpensBrowser, preparing: false });

    const handleOutput = chunk => {
      if (entry.cancelled) return;
      if (providerId === 'grok') return; // OAuth opens its own browser. Discard authentication output.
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
    const streamError = () => {
      if (active.get(providerId) === entry) cancel(providerId);
    };
    child.stdout?.on('error', streamError);
    child.stderr?.on('error', streamError);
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
      onComplete?.(providerId, code === 0, { cancelled: false, maybeSignedIn: true });
    });
    return true;
  }

  return { start, cancel, cancelAll };
}
