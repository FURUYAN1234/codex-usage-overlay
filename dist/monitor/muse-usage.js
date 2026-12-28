import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Muse CLI へ渡す引数境界（モデル実行を伴わない読み取り専用の残量照会のみ許可）
export const MUSE_CLI_ARGS = Object.freeze(['usage', '--json']);

const MESSAGES = {
  missing: 'Muse CLI not found / Muse CLIが見つかりません',
  no_allowance: 'Muse Code plan not active (Muse desktop app currently has no public usage API) / Muse Code プラン未契約（Muse デスクトップ版のサブスク残量を取得する公式手段は現在提供されていません）',
  auth: 'Sign in to Muse / Museへのログインが必要です',
  timeout: 'Muse request timed out / Museの取得がタイムアウトしました',
  connection: 'Could not connect to Muse / Museに接続できませんでした',
  account: 'Could not fetch Muse usage / Museの残量を取得できませんでした',
  response: 'Could not read Muse data / Museの残量データを確認できませんでした',
  cancelled: 'Request canceled / 取得を中止しました',
  cleanup: 'Could not confirm helper exit / 取得用プロセスの終了を確認できませんでした'
};

export class MuseUsageReadError extends Error {
  constructor(code) {
    super(MESSAGES[code] || MESSAGES.response);
    this.code = code;
  }
}

export function museErrorMessage(error) {
  return error instanceof MuseUsageReadError
    ? MESSAGES[error.code] || MESSAGES.response
    : MESSAGES.response;
}

function windowLabel(kind, durationMins) {
  if (kind === 'weekly' || durationMins === 10080) return 'Weekly window / 週間枠';
  if (Number.isFinite(durationMins) && durationMins > 0) {
    if (durationMins % 1440 === 0) return `${durationMins / 1440}-day window / ${durationMins / 1440}日間枠`;
    if (durationMins % 60 === 0) return `${durationMins / 60}-hour window / ${durationMins / 60}時間枠`;
    return `${durationMins}-minute window / ${durationMins}分間枠`;
  }
  return kind === 'window' ? '5-hour window / 5時間枠' : 'Usage window / 利用枠';
}

function normalizeMuseWindow(raw, kind) {
  if (!raw || typeof raw !== 'object') return null;
  let remainingPercent = null;
  let usedPercent = null;
  if (typeof raw.usedPercent === 'number' && Number.isFinite(raw.usedPercent) && raw.usedPercent >= 0 && raw.usedPercent <= 100) {
    usedPercent = Math.round(raw.usedPercent * 10) / 10;
    remainingPercent = Math.round((100 - raw.usedPercent) * 10) / 10;
  } else if (typeof raw.used_percent === 'number' && Number.isFinite(raw.used_percent) && raw.used_percent >= 0 && raw.used_percent <= 100) {
    usedPercent = Math.round(raw.used_percent * 10) / 10;
    remainingPercent = Math.round((100 - raw.used_percent) * 10) / 10;
  } else if (typeof raw.remainingFraction === 'number' && Number.isFinite(raw.remainingFraction) && raw.remainingFraction >= 0 && raw.remainingFraction <= 1) {
    remainingPercent = Math.round(raw.remainingFraction * 1000) / 10;
    usedPercent = Math.round((100 - remainingPercent) * 10) / 10;
  } else {
    return null;
  }

  let resetsAt = null;
  const ms = typeof raw.resetsAtMs === 'number' ? raw.resetsAtMs
    : typeof raw.resets_at_ms === 'number' ? raw.resets_at_ms
    : typeof raw.resetsAt === 'string' ? Date.parse(raw.resetsAt)
    : typeof raw.resets_at === 'string' ? Date.parse(raw.resets_at)
    : null;
  if (typeof ms === 'number' && Number.isFinite(ms) && ms > 0 && ms < 1e16) {
    resetsAt = Math.floor(ms / 1000);
  }
  const durationMins = Number.isFinite(raw.windowDurationMins) ? raw.windowDurationMins
    : Number.isFinite(raw.window_duration_mins) ? raw.window_duration_mins : null;
  return {
    label: windowLabel(kind, durationMins),
    usedPercent,
    remainingPercent,
    resetsAt
  };
}

export function normalizeMuseUsage(payload, now = Date.now()) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid Muse usage response');
  }
  const schemaVersion = payload.schemaVersion ?? payload.schema_version;
  if (schemaVersion !== 1) {
    throw new Error('Unsupported Muse usage schema version');
  }
  if (!payload.allowance || typeof payload.allowance !== 'object') {
    const reason = String(payload.reason || '').toLowerCase();
    if (reason === 'server_sent_no_usage') {
      return {
        status: 'pending',
        reason,
        message: 'Waiting for usage data / 利用枠の反映待ちです。初回利用前は残量が届かないことがあります。Muse Codeを一度使ってから「更新」を押してください。',
        updatedAt: new Date(now).toISOString(),
        plan: null,
        buckets: []
      };
    }
    if (reason === 'no_allowance' || reason === 'no_subscription') {
      return {
        status: 'unavailable',
        reason: 'no_allowance',
        message: MESSAGES.no_allowance,
        updatedAt: new Date(now).toISOString(),
        plan: null,
        buckets: []
      };
    }
    if (reason.includes('auth') || reason.includes('login') || reason.includes('sign')) {
      throw new MuseUsageReadError('auth');
    }
    throw new MuseUsageReadError('response');
  }

  const allowance = payload.allowance;
  const primary = normalizeMuseWindow(allowance.window || allowance.primary, 'window');
  const secondary = normalizeMuseWindow(allowance.weekly || allowance.secondary, 'weekly');
  if (!primary && !secondary) throw new MuseUsageReadError('response');
  const rawTier = typeof allowance.tier === 'string'
    ? allowance.tier.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 40)
    : null;

  return {
    status: 'ready',
    updatedAt: new Date(now).toISOString(),
    plan: rawTier || null,
    buckets: [{
      id: 'muse',
      title: 'Muse',
      primary,
      secondary
    }]
  };
}

export async function resolveMuseCommand({ env = process.env, checkAccess = access, spawnProcess = spawn } = {}) {
  const names = process.platform === 'win32' ? ['muse.exe', 'muse.cmd'] : ['muse'];
  for (const directory of (env.PATH || '').split(path.delimiter)) {
    if (!directory) continue;
    const cleanDir = directory.replace(/^"|"$/g, '');
    for (const name of names) {
      const candidate = path.join(cleanDir, name);
      try {
        await checkAccess(candidate);
        return { command: candidate, args: [...MUSE_CLI_ARGS] };
      } catch { /* 次の候補へ */ }
    }
  }
  if (process.platform === 'win32') {
    // WSL Ubuntu 内の Muse CLI を検出（読み取り専用の存在確認）
    const found = await new Promise((resolve, reject) => {
      let out = '';
      let settled = false;
      const done = value => { if (!settled) { settled = true; resolve(value); } };
      try {
        const probe = spawnProcess('wsl.exe', ['-d', 'Ubuntu', '--', 'bash', '-lc', 'if [ -x "$HOME/.local/bin/muse" ]; then echo "$HOME/.local/bin/muse"; else command -v muse 2>/dev/null || true; fi'], {
          cwd: tmpdir(),
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'ignore']
        });
        const fail = code => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { probe.kill(); } catch {}
          reject(new MuseUsageReadError(code));
        };
        const timer = setTimeout(() => fail('timeout'), 15000);
        probe.stdout.on('error', () => fail('connection'));
        probe.stdout.setEncoding('utf8');
        probe.stdout.on('data', chunk => { if (out.length < 4096) out += chunk; });
        probe.on('error', () => { clearTimeout(timer); done(''); });
        probe.on('exit', () => { clearTimeout(timer); done(out.trim().split(/\r?\n/)[0] || ''); });
      } catch { done(''); }
    });
    if (found && /^\/[A-Za-z0-9._/@+-]+$/.test(found)) {
      return { command: 'wsl.exe', args: ['-d', 'Ubuntu', '--', found, ...MUSE_CLI_ARGS] };
    }
  }
  throw new MuseUsageReadError('missing');
}

export async function readMuseUsage({
  target,
  spawnProcess = spawn,
  timeoutMs = 20000,
  closeTimeoutMs = 2000,
  signal
} = {}) {
  const resolved = target || await resolveMuseCommand({ spawnProcess });
  if (signal?.aborted) throw new MuseUsageReadError('cancelled');

  return new Promise((resolve, reject) => {
    let child;
    let finished = false;
    let exited = false;
    let stdout = '';
    let stderr = '';
    let timer;

    const abort = () => finish(new MuseUsageReadError('cancelled'));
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
      const closeTimer = setTimeout(() => reject(new MuseUsageReadError('cleanup')), closeTimeoutMs);
      child.once('exit', () => { clearTimeout(closeTimer); settle(); });
      try { child.kill(); } catch {}
    };

    try {
      child = spawnProcess(resolved.command, [...resolved.args], {
        cwd: tmpdir(),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      });
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      const pipeError = () => finish(new MuseUsageReadError('connection'));
      child.stdout.on('error', pipeError);
      child.stderr.on('error', pipeError);
      child.stdout.on('data', chunk => {
        if (finished) return;
        stdout += chunk.toString('utf8');
        if (stdout.length > 512 * 1024) finish(new MuseUsageReadError('response'));
      });
      child.stderr.on('data', chunk => {
        if (finished) return;
        if (stderr.length < 16 * 1024) stderr += chunk.toString('utf8');
      });
      child.on('error', () => {
        if (child.pid == null) exited = true;
        finish(new MuseUsageReadError('connection'));
      });
      child.on('exit', code => {
        exited = true;
        if (finished) return;
        const combined = `${stdout}\n${stderr}`;
        if (code !== 0) {
          if (/\b(?:401|403)\b|unauthori[sz]ed|not logged in|login/i.test(combined)) {
            return finish(new MuseUsageReadError('auth'));
          }
          return finish(new MuseUsageReadError('account'));
        }
        try {
          const parsed = JSON.parse(stdout.trim());
          finish(null, normalizeMuseUsage(parsed));
        } catch (err) {
          if (err instanceof MuseUsageReadError) return finish(err);
          finish(new MuseUsageReadError('response'));
        }
      });
      timer = setTimeout(() => finish(new MuseUsageReadError('timeout')), timeoutMs);
      signal?.addEventListener('abort', abort, { once: true });
    } catch {
      finish(new MuseUsageReadError('connection'));
    }
  });
}
