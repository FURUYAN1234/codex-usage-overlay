// 32x32 BGRA ビットマップに残り％をくっきり描画するトレイアイコン生成モジュール

const FONT_5X7 = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000']
};

const FONT_4X7 = {
  '0': ['0110', '1001', '1001', '1001', '1001', '1001', '0110'],
  '1': ['0100', '1100', '0100', '0100', '0100', '0100', '1110']
};

const PROVIDER_COLORS_RGB = {
  codex: [30, 102, 176],
  antigravity: [27, 127, 58],
  muse: [109, 66, 199],
  grok: [38, 98, 115],
  claude: [184, 93, 25]
};

export function extractPrimaryPercent(providerState) {
  const buckets = providerState?.data?.buckets;
  if (!Array.isArray(buckets) || buckets.length === 0) return null;
  for (const bucket of buckets) {
    if (typeof bucket?.primary?.remainingPercent === 'number') return bucket.primary.remainingPercent;
    if (typeof bucket?.secondary?.remainingPercent === 'number') return bucket.secondary.remainingPercent;
  }
  return null;
}

export function extractProviderPercents(providerState) {
  const buckets = providerState?.data?.buckets;
  if (!Array.isArray(buckets) || buckets.length === 0) return [];
  const first = buckets[0];
  const values = [];
  if (typeof first?.primary?.remainingPercent === 'number') values.push(first.primary.remainingPercent);
  if (typeof first?.secondary?.remainingPercent === 'number') values.push(first.secondary.remainingPercent);
  return values;
}

export function pickTraySummary(state) {
  const order = Array.isArray(state?.ui?.providerOrder) ? state.ui.providerOrder : ['codex', 'antigravity', 'muse', 'claude', 'grok'];
  const collapsed = state?.ui?.collapsed || {};
  const map = {
    codex: { short: 'C', label: 'Codex', state: { data: state?.data, error: state?.error, refreshing: state?.refreshing } },
    antigravity: { short: 'AG', label: 'Antigravity', state: state?.antigravity },
    muse: { short: 'M', label: 'Muse', state: state?.muse },
    grok: { short: 'G', label: 'Grok Build', state: state?.grok },
    claude: { short: 'Cl', label: 'Claude', state: state?.claude }
  };

  let primaryProvider = null;
  let primaryPercent = null;
  const visibleOrder = order.filter(id => !collapsed[id]);
  for (const id of [...visibleOrder, ...order]) {
    const pct = extractPrimaryPercent(map[id]?.state);
    if (pct !== null) {
      primaryProvider = id;
      primaryPercent = pct;
      break;
    }
  }

  const tooltipParts = [];
  const titleParts = [];
  for (const id of order) {
    const item = map[id];
    if (!item) continue;
    const pcts = extractProviderPercents(item.state);
    if (pcts.length > 0) {
      const formatted = pcts.map(v => `${Math.round(v)}%`).join('/');
      tooltipParts.push(`${item.label} ${formatted}`);
      if (!collapsed[id]) titleParts.push(`${item.short}:${Math.round(pcts[0])}%`);
    } else if (['unavailable', 'setup_required', 'setup_custom', 'waiting'].includes(item.state?.data?.status)) {
      tooltipParts.push(`${item.label} --`);
    } else if (item.state?.error) {
      tooltipParts.push(`${item.label} !`);
    } else {
      tooltipParts.push(`${item.label} --`);
    }
  }

  return {
    primaryProvider: primaryProvider || 'codex',
    primaryPercent,
    tooltip: tooltipParts.join(' | ') || 'AI Usage / 残量',
    windowTitle: titleParts.length > 0 ? `${titleParts.join(' ')} | AI Usage / 残量` : 'Codex & AI Usage / 残量'
  };
}

function setPixel(buf, width, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= width || y >= width) return;
  const i = (y * width + x) * 4;
  // Electron nativeImage.createFromBitmap は Windows で BGRA 順
  buf[i] = b;
  buf[i + 1] = g;
  buf[i + 2] = r;
  buf[i + 3] = a;
}

export function renderTrayBitmap(percent, providerId = 'codex') {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  const rounded = typeof percent === 'number' && Number.isFinite(percent)
    ? Math.max(0, Math.min(100, Math.round(percent)))
    : null;

  let [bgR, bgG, bgB] = PROVIDER_COLORS_RGB[providerId] || PROVIDER_COLORS_RGB.codex;
  if (rounded === null) {
    [bgR, bgG, bgB] = [91, 107, 127];
  } else if (rounded <= 10) {
    [bgR, bgG, bgB] = [201, 59, 52];
  } else if (rounded <= 20) {
    [bgR, bgG, bgB] = [184, 125, 7];
  }

  // 角丸背景の塗りつぶし
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const corner = (x < 3 && y < 3 && x + y < 3) ||
        (x >= size - 3 && y < 3 && (size - 1 - x) + y < 3) ||
        (x < 3 && y >= size - 3 && x + (size - 1 - y) < 3) ||
        (x >= size - 3 && y >= size - 3 && (size - 1 - x) + (size - 1 - y) < 3);
      if (!corner) setPixel(buf, size, x, y, bgR, bgG, bgB, 255);
    }
  }

  // 下部に残量バーを描画（y=26..28）
  const barWidth = rounded === null ? 0 : Math.round((rounded / 100) * 24);
  for (let y = 26; y <= 28; y++) {
    for (let x = 4; x < 28; x++) {
      const active = x - 4 < barWidth;
      setPixel(buf, size, x, y, active ? 255 : Math.max(0, bgR - 40), active ? 255 : Math.max(0, bgG - 40), active ? 255 : Math.max(0, bgB - 40), 255);
    }
  }

  // 数値テキスト描画
  if (rounded === 100) {
    // 100 は 4x7 グリフを2倍スケールで3桁中央配置
    const glyphs = [FONT_4X7['1'], FONT_4X7['0'], FONT_4X7['0']];
    const startX = 2;
    const startY = 7;
    glyphs.forEach((glyph, idx) => {
      const ox = startX + idx * 9;
      for (let gy = 0; gy < glyph.length; gy++) {
        for (let gx = 0; gx < glyph[gy].length; gx++) {
          if (glyph[gy][gx] !== '1') continue;
          for (let dy = 0; dy < 2; dy++) {
            for (let dx = 0; dx < 2; dx++) {
              setPixel(buf, size, ox + gx * 2 + dx, startY + gy * 2 + dy, 255, 255, 255, 255);
            }
          }
        }
      }
    });
  } else {
    const text = rounded === null ? '--' : String(rounded);
    const scale = 2;
    const charW = 5 * scale;
    const gap = 2;
    const totalW = text.length * charW + (text.length - 1) * gap;
    const startX = Math.floor((size - totalW) / 2);
    const startY = 7;
    for (let c = 0; c < text.length; c++) {
      const glyph = FONT_5X7[text[c]] || FONT_5X7['-'];
      const ox = startX + c * (charW + gap);
      for (let gy = 0; gy < glyph.length; gy++) {
        for (let gx = 0; gx < glyph[gy].length; gx++) {
          if (glyph[gy][gx] !== '1') continue;
          for (let dy = 0; dy < scale; dy++) {
            for (let dx = 0; dx < scale; dx++) {
              setPixel(buf, size, ox + gx * scale + dx, startY + gy * scale + dy, 255, 255, 255, 255);
            }
          }
        }
      }
    }
  }

  return buf;
}
