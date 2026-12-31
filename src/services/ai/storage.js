/**
 * Browser-only API key & model preferences storage.
 * Default: "session" (sessionStorage — cleared when tab closes).
 * Opt-in:  "local" (localStorage — persists on this device).
 *
 * NEVER puts keys in URLs, source code, build output, or console logs.
 */

const STORAGE_KEY = 'westmere-ai-settings-v1';

const EMPTY_SETTINGS = {
  activeProvider: 'gemini',
  persistence: 'session', // 'session' | 'local'
  providers: {
    gemini: { apiKey: '', textModel: '', imageModel: '', models: [] },
    openai: { apiKey: '', textModel: '', imageModel: '', models: [] },
  },
};

function readRaw(store) {
  try {
    const raw = store.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function loadAiSettings() {
  if (typeof window === 'undefined') return structuredClone(EMPTY_SETTINGS);
  const sess = readRaw(window.sessionStorage);
  const loc = readRaw(window.localStorage);
  const parsed = sess || loc;
  if (!parsed) return structuredClone(EMPTY_SETTINGS);
  return {
    activeProvider: parsed.activeProvider === 'openai' ? 'openai' : 'gemini',
    persistence: sess ? 'session' : 'local',
    providers: {
      gemini: { ...EMPTY_SETTINGS.providers.gemini, ...(parsed.providers?.gemini || {}) },
      openai: { ...EMPTY_SETTINGS.providers.openai, ...(parsed.providers?.openai || {}) },
    },
  };
}

export function saveAiSettings(settings) {
  if (typeof window === 'undefined') return;
  const payload = JSON.stringify(settings);
  if (settings.persistence === 'local') {
    window.localStorage.setItem(STORAGE_KEY, payload);
    window.sessionStorage.removeItem(STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(STORAGE_KEY, payload);
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

export function clearAiSettings() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(STORAGE_KEY);
}

export function clearProviderKey(providerId) {
  const cur = loadAiSettings();
  if (cur.providers[providerId]) {
    cur.providers[providerId] = { apiKey: '', textModel: '', imageModel: '', models: [] };
    saveAiSettings(cur);
  }
  return cur;
}

export function getActiveAiConfig() {
  const settings = loadAiSettings();
  const provider = settings.activeProvider;
  const pCfg = settings.providers[provider] || {};
  return {
    provider,
    providerLabel: provider === 'openai' ? 'OpenAI' : 'Google Gemini',
    apiKey: (pCfg.apiKey || '').trim(),
    textModel: pCfg.textModel || '',
    imageModel: pCfg.imageModel || '',
    hasKey: Boolean((pCfg.apiKey || '').trim()),
  };
}
