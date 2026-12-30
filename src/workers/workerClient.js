import * as Comlink from 'comlink';

let workerInstance = null;
let workerApi = null;

export function getImageWorker() {
  if (!workerApi) {
    workerInstance = new Worker(new URL('../workers/imageWorker.js', import.meta.url), {
      type: 'module',
    });
    workerApi = Comlink.wrap(workerInstance);
  }
  return workerApi;
}

export function resetImageWorker() {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
    workerApi = null;
  }
}
