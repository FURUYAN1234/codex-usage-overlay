import Store from 'electron-store';
import {app} from 'electron';
import path from 'node:path';
import {existsSync} from 'node:fs';

// A local preview must never claim the installed instance or edit its preferences.
// The one-file Windows build runs in its own user profile across extractions.
export const standalone=app.isPackaged && Boolean(process.env.PORTABLE_EXECUTABLE_FILE);
// Reuse the existing profile when changing distribution format. If both legacy
// profiles already exist, never overwrite one with data from the other.
if(app.isPackaged&&!process.env.CODEX_USAGE_USER_DATA_DIR){
    const folder=app.getPath('userData');
    const single=path.join(app.getPath('appData'),'AI Usage');
    const configured=dir=>existsSync(path.join(dir,'codex-usage-overlay.json'));
    if(configured(single)&&(!configured(folder)||standalone))app.setPath('userData',single);
}
export const previewProfile = process.argv.includes('--preview-profile') ||
    (app.isPackaged && existsSync(path.join(path.dirname(process.execPath),'AI-Usage.preview')));
if(previewProfile&&!process.env.CODEX_USAGE_USER_DATA_DIR){
    const marker=name=>existsSync(path.join(path.dirname(process.execPath),name));
    const profile=marker('AI-Usage.result')?'AI Usage Council Result Preview':marker('AI-Usage.live')?'AI Usage Council Live Preview':marker('AI-Usage.council')?'AI Usage Council Preview':marker('AI-Usage.next')?'AI Usage Deluxe Preview Next':'AI Usage Deluxe Preview';
    app.setPath('userData',path.join(app.getPath('appData'),profile));
}

export const PROVIDER_IDS = Object.freeze(['codex', 'antigravity', 'muse', 'claude', 'grok']);

export function normalizeProviderOrder(value) {
    const list = Array.isArray(value) ? value.filter(id => PROVIDER_IDS.includes(id)) : [];
    const seen = new Set();
    const result = [];
    for (const id of [...list, ...PROVIDER_IDS]) {
        if (!seen.has(id)) {
            seen.add(id);
            result.push(id);
        }
    }
    return result;
}

export function normalizeCollapsed(value) {
    const result = {};
    for (const id of PROVIDER_IDS) {
        result[id] = Boolean(value && typeof value === 'object' && value[id] === true);
    }
    return result;
}

const defaults = {
    autoInstallUpdates: false,
    logPath: 'auto',
    pricingModel: {
        inputPerMillion: 1.25,
        outputPerMillion: 10
    },
    api: {
        enabled: false,
        endpoint: '',
        apiKeyEnv: 'OPENAI_ADMIN_KEY',
        pollIntervalMs: 30_000
    },
    ui: {
        position: 'top-right',
        opacity: 1,
        mode: 'compact',
        clickThrough: false,
        alwaysOnTop: true,
        miniMode: false,
        providerOrder: [...PROVIDER_IDS],
        collapsed: {
            codex: false,
            antigravity: false,
            muse: false,
            claude: false,
            grok: false
        },
        collapsedTouched: {
            codex: false,
            antigravity: false,
            muse: false,
            claude: false,
            grok: false
        },
        bounds: {
            width: 500,
            height: 760
        }
    },
    thresholds: {
        spikeTokens: 1500,
        costWarningUsd: 3,
        idleAfterMs: 45_000
    },
    performance: {
        updateThrottleMs: 500,
        scanIntervalMs: 10_000,
        historyWindowSeconds: 60
    },
    autostart: false
};

export const existingProfile=existsSync(path.join(app.getPath('userData'),'codex-usage-overlay.json'));

export const configStore = new Store({
    name: 'codex-usage-overlay',
    ...(process.env.CODEX_USAGE_USER_DATA_DIR ? { cwd: process.env.CODEX_USAGE_USER_DATA_DIR } : {}),
    defaults
});

export function getConfig() {
    const savedUi = configStore.get('ui') ?? {};
    const merged = {
        ...defaults,
        ...configStore.store,
        pricingModel: {
            ...defaults.pricingModel,
            ...configStore.get('pricingModel')
        },
        api: {
            ...defaults.api,
            ...configStore.get('api')
        },
        ui: {
            ...defaults.ui,
            ...savedUi,
            providerOrder: normalizeProviderOrder(savedUi.providerOrder),
            collapsed: normalizeCollapsed(savedUi.collapsed),
            collapsedTouched: normalizeCollapsed(savedUi.collapsedTouched),
            miniMode: Boolean(savedUi.miniMode),
            alwaysOnTop: savedUi.alwaysOnTop !== false,
            bounds: {
                ...defaults.ui.bounds,
                ...(savedUi.bounds ?? {})
            }
        },
        thresholds: {
            ...defaults.thresholds,
            ...configStore.get('thresholds')
        },
        performance: {
            ...defaults.performance,
            ...configStore.get('performance')
        }
    };
    return {
        ...merged,
        ui: {
            ...merged.ui,
            position: 'top-right',
            opacity: 1,
            mode: 'compact',
            clickThrough: false,
            bounds: {
                width: Math.max(merged.ui.bounds.width, 420),
                height: Math.max(merged.ui.bounds.height, 360)
            }
        }
    };
}

export function updateConfig(patch) {
    const current = getConfig();
    const nextUi = {
        ...current.ui,
        ...patch.ui,
        bounds: {
            ...current.ui.bounds,
            ...(patch.ui?.bounds ?? {})
        }
    };
    if (patch.ui?.providerOrder !== undefined) {
        nextUi.providerOrder = normalizeProviderOrder(patch.ui.providerOrder);
    }
    if (patch.ui?.collapsed !== undefined) {
        nextUi.collapsed = normalizeCollapsed(patch.ui.collapsed);
    }
    if (patch.ui?.miniMode !== undefined) {
        nextUi.miniMode = Boolean(patch.ui.miniMode);
    }
    const next = {
        ...current,
        ...patch,
        pricingModel: {
            ...current.pricingModel,
            ...patch.pricingModel
        },
        api: {
            ...current.api,
            ...patch.api
        },
        ui: nextUi,
        thresholds: {
            ...current.thresholds,
            ...patch.thresholds
        },
        performance: {
            ...current.performance,
            ...patch.performance
        }
    };
    configStore.set(next);
    return next;
}
