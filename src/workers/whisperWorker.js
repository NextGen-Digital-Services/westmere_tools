/**
 * Dedicated Web Worker for local Whisper transcription via @huggingface/transformers.
 */
import { pipeline, env } from '@huggingface/transformers';

env.allowLocalModels = false;

let transcriber = null;
let loadedModel = null;

self.onmessage = async (event) => {
  const { type, modelId, audioData, language } = event.data || {};
  if (type !== 'transcribe') return;

  try {
    if (!transcriber || loadedModel !== modelId) {
      self.postMessage({ type: 'status', message: `Loading ${modelId}…` });
      transcriber = await pipeline('automatic-speech-recognition', modelId, {
        dtype: 'q8',
        progress_callback: (info) => {
          if (info.status === 'progress') {
            self.postMessage({
              type: 'progress',
              file: info.file || '',
              percent: Math.round(info.progress || 0),
              loaded: info.loaded || 0,
              total: info.total || 0,
            });
          }
        },
      });
      loadedModel = modelId;
    }

    self.postMessage({ type: 'status', message: 'Transcribing audio locally…' });
    const opts = {
      return_timestamps: true,
      chunk_length_s: 30,
      stride_length_s: 5,
      ...(language && language !== 'auto' ? { language, task: 'transcribe' } : {}),
    };
    const result = await transcriber(audioData, opts);
    self.postMessage({
      type: 'done',
      text: result?.text || '',
      chunks: result?.chunks || [],
    });
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err?.message || 'Transcription failed in browser worker.',
    });
  }
};
