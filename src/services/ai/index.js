/**
 * Unified AI Provider facade.
 * Swap or add a backend adapter here without changing any UI component.
 */
import { geminiAdapter } from './geminiAdapter';
import { openaiAdapter } from './openaiAdapter';
import { getActiveAiConfig } from './storage';
import { AiProviderError } from './errors';

const ADAPTERS = {
  gemini: geminiAdapter,
  openai: openaiAdapter,
};

export function getProviderAdapter(providerId) {
  return ADAPTERS[providerId] || geminiAdapter;
}

export async function testKey(providerId, params) {
  return getProviderAdapter(providerId).testKey(params);
}

export async function listModels(providerId, params) {
  return getProviderAdapter(providerId).listModels(params);
}

export async function generateText(params = {}) {
  const cfg = getActiveAiConfig();
  const provider = params.provider || cfg.provider;
  const apiKey = params.apiKey ?? cfg.apiKey;
  const model = params.model ?? cfg.textModel;
  if (!apiKey) {
    throw new AiProviderError(
      'MISSING_KEY',
      'No API key configured. Open API Key Settings to add your Google Gemini or OpenAI key.'
    );
  }
  return getProviderAdapter(provider).generateText({ ...params, apiKey, model });
}

export async function generateImage(params = {}) {
  const cfg = getActiveAiConfig();
  const provider = params.provider || cfg.provider;
  const apiKey = params.apiKey ?? cfg.apiKey;
  const model = params.model ?? cfg.imageModel;
  if (!apiKey) {
    throw new AiProviderError(
      'MISSING_KEY',
      'No API key configured. Open API Key Settings to add your Google Gemini or OpenAI key.'
    );
  }
  return getProviderAdapter(provider).generateImage({ ...params, apiKey, model });
}

export { loadAiSettings, saveAiSettings, clearAiSettings, clearProviderKey, getActiveAiConfig } from './storage';
export { AiProviderError } from './errors';
