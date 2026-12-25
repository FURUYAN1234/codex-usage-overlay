import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

// Claude OAuth 使用量エンドポイント（GET 読み取り専用に固定）
export const CLAUDE_USAGE_ENDPOINT = 'https://api.anthropic.com/api/oauth/usage';

const MESSAGES = {
  missing: 'Claude Code (Pro/Max/Ultra) credentials not found / Claude Code（有料プラン）のログイン情報が見つかりません',
  auth: 'Claude Code (Pro/Max/Ultra) sign-in required / Claude Code（有料プラン）のログインが必要です',
  rate_limited: 'Claude usage rate limited / Claudeの取得制限中です',
  timeout: 'Claude request timed out / Claudeの取得がタイムアウトしました',
  connection: 'Could not connect to Claude / Claudeに接続できませんでした',
  response: 'Could not read Claude data / Claudeの残量データを確認できませんでした',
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

function parseIsoSeconds(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || ms <= 0 || ms >= 1e16) return null;
  return Math.floor(ms / 1000);
}

function normalizeClaudeWindow(raw, label) {
  if (!raw || typeof raw !== 'object') return null;
  const util = raw.utilization;
  if (typeof util !== 'number' || !Number.isFinite(util) || util < 0 || util > 100) {
    return null;
  }
  const usedPercent = Math.round(util * 10) / 10;
  const remainingPercent = Math.round((100 - util) * 10) / 10;
  return {
    label,
    usedPercent,
    remainingPercent,
    resetsAt: parseIsoSeconds(raw.resets_at)
  };
}

export function normalizeClaudeUsage(payload, { now = Date.now(), plan = null } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Invalid Claude usage payload');
  }
  const primary = normalizeClaudeWindow(payload.five_hour, '5-hour window / 5時間枠');
  const secondary = normalizeClaudeWindow(payload.seven_day, 'Weekly window / 週間枠');
  const buckets = [{
    id: 'claude',
    title: 'Claude',
    primary,
    secondary
  }];
  const sonnet = normalizeClaudeWindow(payload.seven_day_sonnet, 'Weekly (Sonnet) / 週間(Sonnet)');
  const opus = normalizeClaudeWindow(payload.seven_day_opus, 'Weekly (Opus) / 週間(Opus)');
  if (sonnet || opus) {
    buckets.push({
      id: 'claude-models',
      title: 'Claude Models',
      primary: sonnet,
      secondary: opus
    });
  }
  if (!primary && !secondary && !sonnet && !opus) {
    throw new Error('Missing Claude usage windows');
  }
  const safePlan = ['free', 'pro', 'max', 'team', 'enterprise'].includes(String(plan || '').toLowerCase())
    ? String(plan).toLowerCase()
    : null;
  return {
    status: 'ready',
    updatedAt: new Date(now).toISOString(),
    plan: safePlan,
    buckets
  };
}

export async function readClaudeCredentials({ credentialsPath, home = homedir(), now = Date.now(), readText = readFile } = {}) {
  const file = credentialsPath || path.join(home, '.claude', '.credentials.json');
  let raw;
  try {
    raw = await readText(file, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') throw new ClaudeUsageReadError('missing');
    throw new ClaudeUsageReadError('auth');
  }
  let parsed;
  try {
    parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw new ClaudeUsageReadError('auth');
  }
  const oauth = parsed?.claudeAiOauth;
  const accessToken = typeof oauth?.accessToken === 'string' ? oauth.accessToken.trim() : '';
  if (!accessToken) throw new ClaudeUsageReadError('auth');
  const expiresAt = typeof oauth?.expiresAt === 'number' ? oauth.expiresAt : null;
  if (expiresAt !== null && expiresAt <= now) {
    throw new ClaudeUsageReadError('auth');
  }
  return {
    accessToken,
    plan: typeof oauth?.subscriptionType === 'string' ? oauth.subscriptionType : null
  };
}

export async function readClaudeUsage({
  credentialsPath,
  home = homedir(),
  fetchImpl = fetch,
  timeoutMs = 15000,
  now = Date.now(),
  readText = readFile,
  signal
} = {}) {
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');
  const { accessToken, plan } = await readClaudeCredentials({ credentialsPath, home, now, readText });
  if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');

  const signals = [AbortSignal.timeout(timeoutMs)];
  if (signal) signals.push(signal);
  const combinedSignal = AbortSignal.any(signals);

  let response;
  try {
    response = await fetchImpl(CLAUDE_USAGE_ENDPOINT, {
      method: 'GET',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'anthropic-beta': 'oauth-2025-04-20',
        accept: 'application/json',
        'user-agent': 'claude-code/2.0'
      },
      redirect: 'error',
      signal: combinedSignal
    });
  } catch (error) {
    if (signal?.aborted) throw new ClaudeUsageReadError('cancelled');
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new ClaudeUsageReadError('timeout');
    }
    throw new ClaudeUsageReadError('connection');
  }

  if (response.status === 401 || response.status === 403) {
    throw new ClaudeUsageReadError('auth');
  }
  if (response.status === 429) {
    throw new ClaudeUsageReadError('rate_limited');
  }
  if (!response.ok) {
    throw new ClaudeUsageReadError('connection');
  }

  try {
    const body = await response.json();
    return normalizeClaudeUsage(body, { now: Date.now(), plan });
  } catch {
    throw new ClaudeUsageReadError('response');
  }
}
