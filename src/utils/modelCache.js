/**
 * IndexedDB cache for downloaded AI models with streaming fetch progress.
 * Caches binary weights after the first download so subsequent runs start offline.
 */
import { SITE_CONFIG } from '../config/site';

const STORE_NAME = 'models';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(SITE_CONFIG.cacheDbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getCachedModel(key) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function setCachedModel(key, arrayBuffer) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const req = tx.objectStore(STORE_NAME).put(arrayBuffer, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return false;
  }
}

export async function clearModelCache() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/**
 * Fetch a model URL with real byte progress and cache it in IndexedDB.
 */
export async function fetchModelWithCache(cacheKey, urls, onProgress, signal) {
  const cached = await getCachedModel(cacheKey);
  if (cached && cached.byteLength > 0) {
    onProgress?.({ phase: 'model', percent: 100, loaded: cached.byteLength, total: cached.byteLength, cached: true });
    return cached;
  }

  const candidates = Array.isArray(urls) ? urls : [urls];
  let lastError = null;

  for (const url of candidates) {
    try {
      const res = await fetch(url, { signal, mode: 'cors' });
      if (!res.ok) {
        lastError = new Error(`HTTP ${res.status} fetching model from ${url}`);
        continue;
      }

      const contentLength = Number(res.headers.get('content-length')) || 0;
      const reader = res.body?.getReader();
      if (!reader) {
        const buf = await res.arrayBuffer();
        await setCachedModel(cacheKey, buf);
        onProgress?.({ phase: 'model', percent: 100, loaded: buf.byteLength, total: buf.byteLength, cached: false });
        return buf;
      }

      const chunks = [];
      let loaded = 0;
      while (true) {
        if (signal?.aborted) {
          reader.cancel().catch(() => {});
          throw new DOMException('Download cancelled.', 'AbortError');
        }
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        loaded += value.byteLength;
        const percent = contentLength > 0 ? Math.min(99, Math.round((loaded / contentLength) * 100)) : 0;
        onProgress?.({ phase: 'model', percent, loaded, total: contentLength || loaded, cached: false });
      }

      const merged = new Uint8Array(loaded);
      let offset = 0;
      for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const buffer = merged.buffer;
      await setCachedModel(cacheKey, buffer);
      onProgress?.({ phase: 'model', percent: 100, loaded, total: loaded, cached: false });
      return buffer;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      lastError = err;
    }
  }

  throw lastError || new Error('Failed to download AI model.');
}
