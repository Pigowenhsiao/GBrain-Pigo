import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import type { GBrainConfig } from './config.ts';
import { loadConfig } from './config.ts';

export interface LlmRuntimeConfig {
  provider: 'openai-compatible' | 'ollama' | 'openrouter';
  model: string;
  baseURL: string;
  apiKey: string;
  fallback?: {
    provider: 'openai-compatible' | 'ollama' | 'openrouter';
    model: string;
    baseURL: string;
    apiKey: string;
  };
}

const DEFAULT_OLLAMA_BASE_URL = 'http://127.0.0.1:11434/v1';
const DEFAULT_MINIMAX_BASE_URL = 'https://api.minimaxi.chat/v1';
const DEFAULT_OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const DEFAULT_MINIMAX_MODEL = 'minimax/MiniMax-M2.7';
const DEFAULT_OPENROUTER_MODEL = 'openai/gpt-oss-20b:free';
const DEFAULT_OLLAMA_API_KEY = 'ollama-local';

function cfg(): GBrainConfig | null {
  return loadConfig();
}

export function getLlmRuntimeConfig(): LlmRuntimeConfig {
  const config = cfg();
  const provider = (config?.llm_provider || process.env.GBRAIN_LLM_PROVIDER || 'openai-compatible') as LlmRuntimeConfig['provider'];
  const model = config?.llm_model || process.env.GBRAIN_LLM_MODEL || DEFAULT_MINIMAX_MODEL;
  const baseURL = config?.llm_base_url || process.env.GBRAIN_LLM_BASE_URL || (provider === 'openrouter'
    ? DEFAULT_OPENROUTER_BASE_URL
    : provider === 'ollama'
      ? DEFAULT_OLLAMA_BASE_URL
      : DEFAULT_MINIMAX_BASE_URL);
  const apiKey = config?.llm_api_key || process.env.GBRAIN_LLM_API_KEY || (provider === 'openrouter'
    ? (config?.openrouter_api_key || process.env.OPENROUTER_API_KEY || '')
    : provider === 'ollama'
      ? DEFAULT_OLLAMA_API_KEY
      : (process.env.MINIMAX_API_KEY || ''));

  const fallbackProvider = (config?.llm_fallback_provider || process.env.GBRAIN_LLM_FALLBACK_PROVIDER || 'openrouter') as LlmRuntimeConfig['provider'];
  const fallbackModel = config?.llm_fallback_model || process.env.GBRAIN_LLM_FALLBACK_MODEL || DEFAULT_OPENROUTER_MODEL;
  const fallbackBaseURL = config?.llm_fallback_base_url || process.env.GBRAIN_LLM_FALLBACK_BASE_URL || DEFAULT_OPENROUTER_BASE_URL;
  const fallbackApiKey = config?.llm_fallback_api_key || process.env.GBRAIN_LLM_FALLBACK_API_KEY || config?.openrouter_api_key || process.env.OPENROUTER_API_KEY || '';

  return {
    provider,
    model,
    baseURL,
    apiKey,
    fallback: fallbackApiKey ? {
      provider: fallbackProvider,
      model: fallbackModel,
      baseURL: fallbackBaseURL,
      apiKey: fallbackApiKey,
    } : undefined,
  };
}

export function createOpenAICompatibleClient(baseURL: string, apiKey: string): OpenAI {
  return new OpenAI({ apiKey, baseURL });
}

export function createAnthropicClient(): Anthropic {
  return new Anthropic();
}
