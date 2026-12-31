/**
 * Normalized AI provider errors and retry/timeout helpers.
 * Never logs or attaches API keys to error objects or messages.
 */

export class AiProviderError extends Error {
  constructor(code, message, { status = 0, retryable = false } = {}) {
    super(message);
    this.name = 'AiProviderError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function sanitizeErrorText(text = '', secretKey = '') {
  let out = String(text || '');
  if (secretKey && secretKey.length > 4) {
    out = out.split(secretKey).join('[REDACTED]');
  }
  return out;
}

export function classifyHttpError(providerLabel, status, rawMessage = '', secretKey = '') {
  const detail = sanitizeErrorText(rawMessage, secretKey).slice(0, 260);
  if (status === 401 || (status === 400 && /api.?key|invalid.?key/i.test(detail))) {
    return new AiProviderError(
      'INVALID_KEY',
      `${providerLabel} rejected the API key. Check your key in API Key Settings.`,
      { status, retryable: false }
    );
  }
  if (status === 403) {
    return new AiProviderError(
      'INVALID_KEY',
      `${providerLabel} denied access (HTTP 403). Your key may lack permission or billing for this model.`,
      { status, retryable: false }
    );
  }
  if (status === 404) {
    return new AiProviderError(
      'UNSUPPORTED_MODEL',
      `The selected model is not available on your ${providerLabel} account. Reload models in API Key Settings.`,
      { status, retryable: false }
    );
  }
  if (status === 429) {
    const isQuota = /quota|billing|exceeded your current|insufficient_quota/i.test(detail);
    return new AiProviderError(
      isQuota ? 'QUOTA' : 'RATE_LIMIT',
      isQuota
        ? `${providerLabel} quota exceeded. Check your plan or billing limits.`
        : `${providerLabel} rate limit reached (HTTP 429). Wait a moment and try again.`,
      { status, retryable: !isQuota }
    );
  }
  if (status >= 500 && status <= 599) {
    return new AiProviderError(
      'NETWORK',
      `${providerLabel} is temporarily unavailable (HTTP ${status}).`,
      { status, retryable: true }
    );
  }
  if (/safety|blocked|policy|content_filter|recitation/i.test(detail)) {
    return new AiProviderError(
      'BLOCKED_CONTENT',
      `${providerLabel} blocked this prompt or output due to its content safety policy.`,
      { status, retryable: false }
    );
  }
  if (/model|unsupported|not found|not supported/i.test(detail)) {
    return new AiProviderError(
      'UNSUPPORTED_MODEL',
      `${providerLabel}: ${detail || 'Selected model does not support this operation.'}`,
      { status, retryable: false }
    );
  }
  return new AiProviderError(
    'NETWORK',
    `${providerLabel} error (HTTP ${status}): ${detail || 'Request failed.'}`,
    { status, retryable: false }
  );
}

/**
 * Combined AbortSignal with timeout and user cancel.
 */
export function createRequestSignal(userSignal, timeoutMs = 45000) {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error('TIMEOUT'));
  }, timeoutMs);

  const onUserAbort = () => controller.abort(userSignal?.reason || new Error('CANCELLED'));
  if (userSignal) {
    if (userSignal.aborted) {
      clearTimeout(timer);
      controller.abort(userSignal.reason || new Error('CANCELLED'));
    } else {
      userSignal.addEventListener('abort', onUserAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    wasTimedOut: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      userSignal?.removeEventListener('abort', onUserAbort);
    },
  };
}

/**
 * Run a fetch function with exponential backoff retry for temporary errors ONLY.
 */
export async function withRetry(fn, { maxRetries = 2, baseDelayMs = 400, signal } = {}) {
  let attempt = 0;
  while (true) {
    if (signal?.aborted) {
      throw new AiProviderError('CANCELLED', 'Generation cancelled.', { retryable: false });
    }
    try {
      return await fn(attempt);
    } catch (err) {
      if (signal?.aborted) {
        throw new AiProviderError('CANCELLED', 'Generation cancelled.', { retryable: false });
      }
      const canRetry = err instanceof AiProviderError && err.retryable && attempt < maxRetries;
      if (!canRetry) throw err;
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
      attempt += 1;
    }
  }
}

export function normalizeFetchFailure(err, providerLabel, wasTimedOut, secretKey = '') {
  if (err instanceof AiProviderError) return err;
  if (wasTimedOut) {
    return new AiProviderError(
      'TIMEOUT',
      `${providerLabel} request timed out. Try shorter input or retry.`,
      { retryable: true }
    );
  }
  if (err?.name === 'AbortError' || err?.message === 'CANCELLED') {
    return new AiProviderError('CANCELLED', 'Generation cancelled.', { retryable: false });
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new AiProviderError('OFFLINE', 'You appear to be offline. Check your internet connection.', {
      retryable: false,
    });
  }
  const msg = sanitizeErrorText(err?.message || 'Network error', secretKey);
  return new AiProviderError(
    'NETWORK',
    `Could not reach ${providerLabel}. Check your network connection or browser CORS policy (${msg}).`,
    { retryable: true }
  );
}
