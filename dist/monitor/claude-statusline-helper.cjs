#!/usr/bin/env node
'use strict';

// Claude Code 公式 statusLine の標準入力 JSON から rate_limits（5時間枠・週間枠）のみを抽出し、
// AI Usage 用のローカルキャッシュ JSON へ安全に書き出す最小ヘルパー。
// 認証情報・会話内容・作業パス等は一切読み取らず保存しません。

const fs = require('node:fs');
const path = require('node:path');

const CACHE_PATH = process.env.AI_USAGE_CLAUDE_CACHE_PATH
  ? path.resolve(process.env.AI_USAGE_CLAUDE_CACHE_PATH)
  : path.join(__dirname, 'claude-rate-limits.json');

function validPercent(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
    ? Math.round(value * 10) / 10
    : null;
}

function validResetSeconds(value) {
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

function pickWindow(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const used = validPercent(raw.used_percentage);
  if (used === null) return null;
  const resetsAt = validResetSeconds(raw.resets_at);
  return {
    used_percentage: used,
    resets_at: resetsAt
  };
}

function formatRemaining(win) {
  if (!win) return null;
  const rem = Math.max(0, Math.min(100, Math.round((100 - win.used_percentage) * 10) / 10));
  return `${Math.round(rem)}%`;
}

function writeCacheAtomic(cacheFile, payload) {
  const dir = path.dirname(cacheFile);
  fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${cacheFile}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  try {
    fs.renameSync(tmpFile, cacheFile);
  } catch {
    fs.copyFileSync(tmpFile, cacheFile);
    try { fs.unlinkSync(tmpFile); } catch {}
  }
}

let rawInput = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  if (rawInput.length < 512 * 1024) rawInput += chunk;
});
process.stdin.on('end', () => {
  let data = null;
  try {
    data = JSON.parse(rawInput.replace(/^\uFEFF/, ''));
  } catch {
    process.stdout.write('');
    return;
  }

  const rl = data && typeof data.rate_limits === 'object' && !Array.isArray(data.rate_limits)
    ? data.rate_limits
    : null;
  const fiveHour = pickWindow(rl && rl.five_hour);
  const sevenDay = pickWindow(rl && rl.seven_day);

  if (fiveHour || sevenDay) {
    try {
      writeCacheAtomic(CACHE_PATH, {
        schemaVersion: 1,
        source: 'claude-code-statusline',
        updatedAt: new Date().toISOString(),
        rate_limits: {
          five_hour: fiveHour,
          seven_day: sevenDay
        }
      });
    } catch {
      // キャッシュ書き込み失敗時も Claude Code のステータスラインを壊さない
    }
  }

  const parts = [];
  const modelName = data && data.model && typeof data.model.display_name === 'string'
    ? data.model.display_name.trim()
    : '';
  if (modelName) parts.push(modelName);
  const rem5 = formatRemaining(fiveHour);
  const rem7 = formatRemaining(sevenDay);
  if (rem5) parts.push(`5h ${rem5} left`);
  if (rem7) parts.push(`7d ${rem7} left`);
  process.stdout.write(parts.join(' | '));
});
