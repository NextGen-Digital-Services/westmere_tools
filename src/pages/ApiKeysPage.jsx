import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, Trash2, CheckCircle2, AlertTriangle, RefreshCw, ArrowLeft } from 'lucide-react';
import { SITE_CONFIG } from '../config/site';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import {
  loadAiSettings,
  saveAiSettings,
  clearProviderKey,
  clearAiSettings,
  testKey,
} from '../services/ai';

const PROVIDERS = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    docsNote: 'Uses https://generativelanguage.googleapis.com with the x-goog-api-key header (browser CORS supported).',
    keyPlaceholder: 'Paste your Gemini API key',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    docsNote: 'Uses https://api.openai.com/v1 with Authorization: Bearer header. Direct browser calls may be blocked by CORS depending on your browser/account policy.',
    keyPlaceholder: 'Paste your OpenAI API key',
  },
];

export function ApiKeysPage() {
  useDocumentMeta(
    `API Key Settings — ${SITE_CONFIG.name}`,
    'Configure your own Google Gemini or OpenAI API key locally in your browser. Keys are never sent to WESTMERE TOOLS.'
  );

  const [settings, setSettings] = useState(() => loadAiSettings());
  const [showKey, setShowKey] = useState({ gemini: false, openai: false });
  const [testing, setTesting] = useState({ gemini: false, openai: false });
  const [status, setStatus] = useState({ gemini: null, openai: null });

  const update = (next) => {
    setSettings(next);
    saveAiSettings(next);
  };

  const setProviderField = (providerId, field, value) => {
    const next = {
      ...settings,
      providers: {
        ...settings.providers,
        [providerId]: { ...settings.providers[providerId], [field]: value },
      },
    };
    update(next);
  };

  const handleTest = async (providerId) => {
    const apiKey = (settings.providers[providerId]?.apiKey || '').trim();
    if (!apiKey) {
      setStatus((s) => ({ ...s, [providerId]: { ok: false, message: 'Paste an API key first.' } }));
      return;
    }
    setTesting((t) => ({ ...t, [providerId]: true }));
    setStatus((s) => ({ ...s, [providerId]: null }));
    try {
      const res = await testKey(providerId, { apiKey });
      const textModels = res.models.filter((m) => m.kind === 'text' || m.kind === 'both');
      const imageModels = res.models.filter((m) => m.kind === 'image' || m.kind === 'both');
      const cur = settings.providers[providerId];
      const next = {
        ...settings,
        providers: {
          ...settings.providers,
          [providerId]: {
            ...cur,
            models: res.models,
            textModel: textModels.some((m) => m.id === cur.textModel) ? cur.textModel : (textModels[0]?.id || ''),
            imageModel: imageModels.some((m) => m.id === cur.imageModel) ? cur.imageModel : (imageModels[0]?.id || ''),
          },
        },
      };
      update(next);
      setStatus((s) => ({
        ...s,
        [providerId]: {
          ok: true,
          message: `Connected! Loaded ${res.modelCount} model(s) (${textModels.length} text, ${imageModels.length} image).`,
        },
      }));
    } catch (err) {
      setStatus((s) => ({
        ...s,
        [providerId]: { ok: false, message: err?.message || 'Connection failed.' },
      }));
    } finally {
      setTesting((t) => ({ ...t, [providerId]: false }));
    }
  };

  const handleDeleteProvider = (providerId) => {
    const next = clearProviderKey(providerId);
    setSettings(next);
    setStatus((s) => ({ ...s, [providerId]: null }));
  };

  const handleDeleteAll = () => {
    clearAiSettings();
    setSettings(loadAiSettings());
    setStatus({ gemini: null, openai: null });
  };

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 880, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <Link to="/ai-tools" className="btn btn-ghost btn-sm" style={{ marginBottom: 10 }}>
            <ArrowLeft size={14} /> Back to AI Studio
          </Link>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <KeyRound size={26} aria-hidden="true" /> API Key Settings
          </h1>
          <p style={{ marginTop: 6, color: 'var(--text-secondary)', fontSize: 14.5 }}>
            Bring your own Google Gemini or OpenAI API key. Requests go directly from your browser to the chosen provider. WESTMERE TOOLS has no backend and never stores or sees your key.
          </p>
        </div>

        <div className="alert alert-warning">
          <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ fontSize: 13.5 }}>
            <strong>Security &amp; billing notice:</strong> Avoid saving keys on shared or public computers. API usage is billed directly to your provider account. Keys are never added to URLs, source code, or logs.
          </div>
        </div>

        <div className="stage-card" style={{ padding: 20, display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="control-group" style={{ margin: 0, minWidth: 220 }}>
            <label className="control-label" htmlFor="active-provider">Active Provider</label>
            <select
              id="active-provider"
              className="select-field"
              value={settings.activeProvider}
              onChange={(e) => update({ ...settings, activeProvider: e.target.value })}
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
            </select>
          </div>

          <div className="control-group" style={{ margin: 0, minWidth: 240 }}>
            <span className="control-label">Key Storage</span>
            <div className="segmented">
              <button
                type="button"
                className={settings.persistence === 'session' ? 'active' : ''}
                onClick={() => update({ ...settings, persistence: 'session' })}
              >
                This session only
              </button>
              <button
                type="button"
                className={settings.persistence === 'local' ? 'active' : ''}
                onClick={() => update({ ...settings, persistence: 'local' })}
              >
                Remember on device
              </button>
            </div>
          </div>

          <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteAll}>
            <Trash2 size={14} /> Delete all keys
          </button>
        </div>

        {PROVIDERS.map((prov) => {
          const pCfg = settings.providers[prov.id] || {};
          const models = pCfg.models || [];
          const textModels = models.filter((m) => m.kind === 'text' || m.kind === 'both');
          const imageModels = models.filter((m) => m.kind === 'image' || m.kind === 'both');
          const st = status[prov.id];

          return (
            <div key={prov.id} className="stage-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                    {prov.name}
                    {settings.activeProvider === prov.id && <span className="badge badge-success">Active</span>}
                  </h2>
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>{prov.docsNote}</p>
                </div>
                {pCfg.apiKey && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleDeleteProvider(prov.id)}>
                    <Trash2 size={14} /> Delete key
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
                  <input
                    type={showKey[prov.id] ? 'text' : 'password'}
                    className="input-field"
                    style={{ paddingRight: 44, fontFamily: 'var(--font-mono)' }}
                    placeholder={prov.keyPlaceholder}
                    value={pCfg.apiKey || ''}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => setProviderField(prov.id, 'apiKey', e.target.value)}
                    aria-label={`${prov.name} API key`}
                  />
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 34, height: 34 }}
                    aria-label={showKey[prov.id] ? 'Hide API key' : 'Show API key'}
                    onClick={() => setShowKey((prev) => ({ ...prev, [prov.id]: !prev[prov.id] }))}
                  >
                    {showKey[prov.id] ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={testing[prov.id]}
                  onClick={() => handleTest(prov.id)}
                >
                  <RefreshCw size={15} className={testing[prov.id] ? 'spin' : ''} />
                  {testing[prov.id] ? 'Testing…' : 'Test connection'}
                </button>
              </div>

              {st && (
                <div className={`alert ${st.ok ? 'alert-success' : 'alert-danger'}`} role="alert">
                  {st.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                  <span>{st.message}</span>
                </div>
              )}

              <div className="control-row-2">
                <div className="control-group">
                  <label className="control-label" htmlFor={`${prov.id}-text-model`}>Text model</label>
                  <select
                    id={`${prov.id}-text-model`}
                    className="select-field"
                    value={pCfg.textModel || ''}
                    disabled={textModels.length === 0}
                    onChange={(e) => setProviderField(prov.id, 'textModel', e.target.value)}
                  >
                    {textModels.length === 0 ? (
                      <option value="">Click &quot;Test connection&quot; to load models</option>
                    ) : (
                      textModels.map((m) => (
                        <option key={m.id} value={m.id}>{m.displayName || m.id}</option>
                      ))
                    )}
                  </select>
                </div>
                <div className="control-group">
                  <label className="control-label" htmlFor={`${prov.id}-image-model`}>Image model</label>
                  <select
                    id={`${prov.id}-image-model`}
                    className="select-field"
                    value={pCfg.imageModel || ''}
                    disabled={imageModels.length === 0}
                    onChange={(e) => setProviderField(prov.id, 'imageModel', e.target.value)}
                  >
                    {imageModels.length === 0 ? (
                      <option value="">No image models loaded</option>
                    ) : (
                      imageModels.map((m) => (
                        <option key={m.id} value={m.id}>{m.displayName || m.id}</option>
                      ))
                    )}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
