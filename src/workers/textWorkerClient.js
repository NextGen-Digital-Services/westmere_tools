import * as Comlink from 'comlink';

let workerInstance = null;
let workerApi = null;

export function getTextWorker() {
  if (!workerApi) {
    workerInstance = new Worker(new URL('../workers/textWorker.js', import.meta.url), {
      type: 'module',
    });
    workerApi = Comlink.wrap(workerInstance);
  }
  return workerApi;
}

/**
 * Execute regex in a dedicated worker with a hard timeout to prevent ReDoS tab freezes.
 */
export function runRegexWithTimeout(text, pattern, flags, replacement, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('../workers/regexWorker.js', import.meta.url), {
      type: 'module',
    });
    const reqId = Date.now() + Math.random();
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({
        ok: false,
        timedOut: true,
        error: `Pattern timed out after ${timeoutMs} ms. Simplify nested quantifiers (e.g. (a+)+) to avoid backtracking.`,
      });
    }, timeoutMs);

    worker.onmessage = (e) => {
      if (e.data?.id !== reqId) return;
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data.result);
    };

    worker.onerror = (err) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ ok: false, error: err?.message || 'Regex worker error.' });
    };

    worker.postMessage({ id: reqId, text, pattern, flags, replacement });
  });
}
