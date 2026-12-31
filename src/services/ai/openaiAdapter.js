/**
 * OpenAI REST adapter (official api.openai.com/v1 API).
 * Authenticates via `Authorization: Bearer <key>` header (never in URLs).
 */
import {
  AiProviderError,
  classifyHttpError,
  createRequestSignal,
  normalizeFetchFailure,
  withRetry,
} from './errors';

const LABEL = 'OpenAI';
const BASE = 'https://api.openai.com/v1';

export const openaiAdapter = {
  id: 'openai',
  label: LABEL,

  async listModels({ apiKey, fetchImpl = fetch, signal, timeoutMs = 20000 }) {
    if (!apiKey?.trim()) {
      throw new AiProviderError('MISSING_KEY', 'Add your OpenAI API key in API Key Settings.');
    }
    const req = createRequestSignal(signal, timeoutMs);
    try {
      const res = await fetchImpl(`${BASE}/models`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        signal: req.signal,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw classifyHttpError(LABEL, res.status, errBody?.error?.message || res.statusText, apiKey);
      }
      const data = await res.json();
      return (data.data || [])
        .map((m) => {
          const id = m.id;
          const isImage = /image|dall-e/i.test(id);
          const isSkip = /embedding|whisper|tts|moderation|audio|realtime|babbage|davinci/i.test(id);
          return {
            id,
            displayName: id,
            kind: isImage ? 'image' : isSkip ? 'other' : 'text',
          };
        })
        .sort((a, b) => a.id.localeCompare(b.id));
    } catch (err) {
      throw normalizeFetchFailure(err, LABEL, req.wasTimedOut(), apiKey);
    } finally {
      req.cleanup();
    }
  },

  async testKey({ apiKey, fetchImpl = fetch, signal, timeoutMs = 15000 }) {
    const models = await openaiAdapter.listModels({ apiKey, fetchImpl, signal, timeoutMs });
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
      throw new AiProviderError('MISSING_KEY', 'Add your OpenAI API key in API Key Settings.');
    }
    if (!model?.trim()) {
      throw new AiProviderError('UNSUPPORTED_MODEL', 'Select an OpenAI text model in API Key Settings.');
    }

    const messages = [];
    if (systemInstruction) messages.push({ role: 'system', content: String(systemInstruction) });
    messages.push({ role: 'user', content: String(prompt || '') });

    const wantsStream = typeof onChunk === 'function';
    const body = {
      model: model.trim(),
      messages,
      stream: wantsStream,
      ...(!/^o[134]/i.test(model) ? { temperature } : {}),
    };

    return withRetry(
      async () => {
        const req = createRequestSignal(signal, timeoutMs);
        try {
          const res = await fetchImpl(`${BASE}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey.trim()}`,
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
                const choice = parsed.choices?.[0];
                if (choice?.finish_reason === 'content_filter') {
                  throw new AiProviderError(
                    'BLOCKED_CONTENT',
                    `${LABEL} blocked output due to its content safety filter.`
                  );
                }
                const delta = choice?.delta?.content || '';
                if (delta) {
                  fullText += delta;
                  onChunk(delta, fullText);
                }
              }
            }
            return { text: fullText, model: model.trim(), provider: 'openai' };
          }

          const data = await res.json();
          const choice = data.choices?.[0];
          if (choice?.finish_reason === 'content_filter') {
            throw new AiProviderError(
              'BLOCKED_CONTENT',
              `${LABEL} blocked output due to its content safety filter.`
            );
          }
          const text = choice?.message?.content || '';
          if (wantsStream && text) onChunk(text, text);
          return { text, model: model.trim(), provider: 'openai' };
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
    size = '1024x1024',
    fetchImpl = fetch,
    signal,
    timeoutMs = 90000,
  }) {
    if (!apiKey?.trim()) {
      throw new AiProviderError('MISSING_KEY', 'Add your OpenAI API key in API Key Settings.');
    }
    if (!model?.trim()) {
      throw new AiProviderError('UNSUPPORTED_MODEL', 'Select an OpenAI image model in API Key Settings.');
    }

    const req = createRequestSignal(signal, timeoutMs);
    try {
      const payload = {
        model: model.trim(),
        prompt: String(prompt || ''),
        n: 1,
        ...(size && !size.includes(':') ? { size } : { size: '1024x1024' }),
      };

      const res = await fetchImpl(`${BASE}/images/generations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey.trim()}`,
        },
        body: JSON.stringify(payload),
        signal: req.signal,
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw classifyHttpError(LABEL, res.status, errBody?.error?.message || res.statusText, apiKey);
      }
      const data = await res.json();
      const first = data.data?.[0];
      if (first?.b64_json) {
        return {
          dataUrl: `data:image/png;base64,${first.b64_json}`,
          mimeType: 'image/png',
          model: model.trim(),
          provider: 'openai',
        };
      }
      if (first?.url) {
        return {
          dataUrl: first.url,
          mimeType: 'image/png',
          model: model.trim(),
          provider: 'openai',
        };
      }
      throw new AiProviderError(
        'UNSUPPORTED_MODEL',
        'No image was returned. Confirm your OpenAI key has access to the selected image model.'
      );
    } catch (err) {
      throw normalizeFetchFailure(err, LABEL, req.wasTimedOut(), apiKey);
    } finally {
      req.cleanup();
    }
  },
};
