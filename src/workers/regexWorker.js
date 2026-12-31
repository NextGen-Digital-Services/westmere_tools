import { runRegexTest } from '../engines/developer/utilityTools';

self.onmessage = (e) => {
  const { id, text, pattern, flags, replacement } = e.data || {};
  const result = runRegexTest(text || '', pattern || '', flags || 'g', replacement);
  self.postMessage({ id, result });
};
