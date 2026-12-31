/**
 * Google Gemini REST adapter (official generativelanguage.googleapis.com API).
 * Authenticates via `x-goog-api-key` header (NEVER in query string URLs).
 */
import {
  AiProviderError,
  classifyHttpError,
  createRequestSignal,
  normalizeFetchFailure,
  withRetry,
} from './errors';

const LABEL = 'Google Gemini';
const BASE = 'https://generativelanguage.googleapis.com/v1beta';

function normalizeModelId(id = '') {
  return String(id || '').replace(/^models\//, '').trim();
}

export const geminiAdapter = {
  id: 'gemini',
  label: LABEL,

  async listModels({ apiKey, fetchImpl = fetch, signal, timeoutMs = 20000 }) {
    if (!apiKey?.trim()) {
      throw new AiProviderError('MISSING_KEY', 'Add your Google Gemini API key in API Key Settings.');
    }
    const req = createRequestSignal(signal, timeoutMs);
    try {
      const res = await fetchImpl(`${BASE}/models`, {
        method: 'GET',
        headers: { 'x-goog-api-key': apiKey.trim() },
        signal: req.signal,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw classifyHttpError(LABEL, res.status, errBody?.error?.message || res.statusText, apiKey);
      }
      const data = await res.json();
      const models = (data.models || []).map((m) => {
        const id = normalizeModelId(m.name);
        const methods = m.supportedGenerationMethods || [];
        const isImage = /imagen|image/i.test(id) || methods.includes('predict');
        const isText = methods.includes('generateContent') && !/imagen|embedding|tts/i.test(id);
        return {
          id,
          displayName: m.displayName || id,
          kind: isImage && !isText ? 'image' : isImage ? 'both' : isText ? 'text' : 'other',
          methods,
        };
      });
      return models;
    } catch (err) {
      throw normalizeFetchFailure(err, LABEL, req.wasTimedOut(), apiKey);
    } finally {
      req.cleanup();
    }
  },

  async testKey({ apiKey, fetchImpl = fetch, signal, timeoutMs = 15000 }) {
    const models = await geminiAdapter.listModels({ apiKey, fetchImpl, signal, timeoutMs });
    return { ok: true, modelCount: models.length, models };
  },

  async generateText({
    apiKey,
    model,
    systemInstruction = '',
    prompt,
    temperature = 0.7,
    onChunk,
    fetchImpl = fetch,
    signal,
    timeoutMs = 60000,
    maxRetries = 2,
  }) {
    if (!apiKey?.trim()) {
      throw new AiProviderError('MISSING_KEY', 'Add your Google Gemini API key in API Key Settings.');
    }
    const modelId = normalizeModelId(model);
    if (!modelId) {
      throw new AiProviderError('UNSUPPORTED_MODEL', 'Select a Gemini text model in API Key Settings.');
    }

    const body = {
      contents: [{ role: 'user', parts: [{ text: String(prompt || '') }] }],
      generationConfig: { temperature },
      ...(systemInstruction
        ? { systemInstruction: { parts: [{ text: String(systemInstruction) }] } }
        : {}),
    };

    const wantsStream = typeof onChunk === 'function';
    const endpoint = wantsStream
      ? `${BASE}/models/${encodeURIComponent(modelId)}:streamGenerateContent?alt=sse`
      : `${BASE}/models/${encodeURIComponent(modelId)}:generateContent`;

    return withRetry(
      async () => {
        const req = createRequestSignal(signal, timeoutMs);
        try {
          const res = await fetchImpl(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey.trim(),
            },
            body: JSON.stringify(body),
            signal: req.signal,
          });
          if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            throw classifyHttpError(LABEL, res.status, errBody?.error?.message || res.statusText, apiKey);
          }

          if (wantsStream && res.body && typeof res.body.getReader === 'function') {
            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let fullText = '';

            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split(/\r?\n/);
              buffer = lines.pop() || '';
              for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed.startsWith('data:')) continue;
                const payload = trimmed.slice(5).trim();
                if (!payload || payload === '[DONE]') continue;
                let parsed;
                try {
                  parsed = JSON.parse(payload);
                } catch {
                  continue;
                }
                if (parsed.promptFeedback?.blockReason) {
                  throw new AiProviderError(
                    'BLOCKED_CONTENT',
                    `${LABEL} blocked this request (${parsed.promptFeedback.blockReason}).`
                  );
                }
                const delta = (parsed.candidates?.[0]?.content?.parts || [])
                  .map((p) => p.text || '')
                  .join('');
                if (delta) {
                  fullText += delta;
                  onChunk(delta, fullText);
                }
              }
            }
            return { text: fullText, model: modelId, provider: 'gemini' };
          }

          const data = await res.json();
          if (data.promptFeedback?.blockReason) {
            throw new AiProviderError(
              'BLOCKED_CONTENT',
              `${LABEL} blocked this request (${data.promptFeedback.blockReason}).`
            );
          }
          const finish = data.candidates?.[0]?.finishReason;
          if (finish === 'SAFETY' || finish === 'RECITATION') {
            throw new AiProviderError(
              'BLOCKED_CONTENT',
              `${LABEL} stopped generation due to safety policy (${finish}).`
            );
          }
          const text = (data.candidates?.[0]?.content?.parts || [])
            .map((p) => p.text || '')
            .join('');
          if (wantsStream && text) onChunk(text, text);
          return { text, model: modelId, provider: 'gemini' };
        } catch (err) {
          throw normalizeFetchFailure(err, LABEL, req.wasTimedOut(), apiKey);
        } finally {
          req.cleanup();
        }
      },
      { maxRetries, signal }
    );
  },

  async generateImage({
    apiKey,
    model,
    prompt,
    size = '1:1',
    fetchImpl = fetch,
    signal,
    timeoutMs = 90000,
  }) {
    if (!apiKey?.trim()) {
      throw new AiProviderError('MISSING_KEY', 'Add your Google Gemini API key in API Key Settings.');
    }
    const modelId = normalizeModelId(model);
    if (!modelId) {
      throw new AiProviderError('UNSUPPORTED_MODEL', 'Select a Gemini/Imagen image model in API Key Settings.');
    }

    const req = createRequestSignal(signal, timeoutMs);
    try {
      const isImagen = /^imagen/i.test(modelId);
      const endpoint = isImagen
        ? `${BASE}/models/${encodeURIComponent(modelId)}:predict`
        : `${BASE}/models/${encodeURIComponent(modelId)}:generateContent`;

      const ratio = size.includes(':') ? size : size === '1024x1792' ? '9:16' : size === '1792x1024' ? '16:9' : '1:1';
      const body = isImagen
        ? {
            instances: [{ prompt: String(prompt || '') }],
            parameters: { sampleCount: 1, aspectRatio: ratio },
          }
        : {
            contents: [{ role: 'user', parts: [{ text: String(prompt || '') }] }],
            generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
          };

      const res = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
        body: JSON.stringify(body),
        signal: req.signal,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw classifyHttpError(LABEL, res.status, errBody?.error?.message || res.statusText, apiKey);
      }
      const data = await res.json();

      if (isImagen) {
        const pred = data.predictions?.[0];
        const b64 = pred?.bytesBase64Encoded;
        const mime = pred?.mimeType || 'image/png';
        if (!b64) {
          throw new AiProviderError('UNSUPPORTED_MODEL', 'No image was returned by this model.');
        }
        return { dataUrl: `data:${mime};base64,${b64}`, mimeType: mime, model: modelId, provider: 'gemini' };
      }

      const parts = data.candidates?.[0]?.content?.parts || [];
      const inline = parts.find((p) => p.inlineData?.data);
      if (!inline) {
        throw new AiProviderError(
          'UNSUPPORTED_MODEL',
          'Your key or selected Gemini model did not return image data. Choose an image-capable model in API Key Settings.'
        );
      }
      const mime = inline.inlineData.mimeType || 'image/png';
      return {
        dataUrl: `data:${mime};base64,${inline.inlineData.data}`,
        mimeType: mime,
        model: modelId,
        provider: 'gemini',
      };
    } catch (err) {
      throw normalizeFetchFailure(err, LABEL, req.wasTimedOut(), apiKey);
    } finally {
      req.cleanup();
    }
  },
};
