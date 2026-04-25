/**
 * Embedding Service
 *
 * Default path is local Ollama using the OpenAI-compatible endpoint.
 * This keeps the hot path local while allowing downstream installs to
 * override provider/model/baseURL/dimensions via config or env.
 */

import OpenAI from 'openai';
import { loadConfig } from './config.ts';

const DEFAULT_PROVIDER = 'ollama';
const DEFAULT_MODEL = 'mxbai-embed-large:latest';
const DEFAULT_DIMENSIONS = 1024;
const DEFAULT_BASE_URL = 'http://127.0.0.1:11434/v1';
const DEFAULT_API_KEY = 'ollama-local';
const MAX_CHARS = 8000;
const MAX_RETRIES = 5;
const BASE_DELAY_MS = 4000;
const MAX_DELAY_MS = 120000;
const BATCH_SIZE = 100;

interface RuntimeEmbeddingConfig {
  provider: 'openai-compatible' | 'ollama';
  model: string;
  dimensions: number;
  baseURL: string;
  apiKey: string;
}

let client: OpenAI | null = null;
let clientKey = '';

function getRuntimeConfig(): RuntimeEmbeddingConfig {
  const config = loadConfig();

  const provider = (config?.embedding_provider
    || process.env.GBRAIN_EMBEDDING_PROVIDER
    || DEFAULT_PROVIDER) as RuntimeEmbeddingConfig['provider'];

  const model = config?.embedding_model
    || process.env.GBRAIN_EMBEDDING_MODEL
    || DEFAULT_MODEL;

  const dimensions = Number(
    config?.embedding_dimensions
    || process.env.GBRAIN_EMBEDDING_DIMENSIONS
    || DEFAULT_DIMENSIONS,
  );

  const baseURL = config?.embedding_base_url
    || process.env.GBRAIN_EMBEDDING_BASE_URL
    || (provider === 'ollama' ? DEFAULT_BASE_URL : 'https://api.openai.com/v1');

  const apiKey = config?.embedding_api_key
    || process.env.GBRAIN_EMBEDDING_API_KEY
    || (provider === 'ollama'
      ? DEFAULT_API_KEY
      : (config?.openai_api_key || process.env.OPENAI_API_KEY || DEFAULT_API_KEY));

  return {
    provider,
    model,
    dimensions,
    baseURL,
    apiKey,
  };
}

function getClient(cfg: RuntimeEmbeddingConfig): OpenAI {
  const nextKey = `${cfg.baseURL}::${cfg.apiKey}`;
  if (!client || clientKey !== nextKey) {
    client = new OpenAI({
      apiKey: cfg.apiKey,
      baseURL: cfg.baseURL,
    });
    clientKey = nextKey;
  }
  return client;
}

export async function embed(text: string): Promise<Float32Array> {
  const truncated = text.slice(0, MAX_CHARS);
  const result = await embedBatch([truncated]);
  return result[0];
}

export interface EmbedBatchOptions {
  onBatchComplete?: (done: number, total: number) => void;
}

export async function embedBatch(
  texts: string[],
  options: EmbedBatchOptions = {},
): Promise<Float32Array[]> {
  const truncated = texts.map(t => t.slice(0, MAX_CHARS));
  const results: Float32Array[] = [];
  const cfg = getRuntimeConfig();

  for (let i = 0; i < truncated.length; i += BATCH_SIZE) {
    const batch = truncated.slice(i, i + BATCH_SIZE);
    const batchResults = await embedBatchWithRetry(cfg, batch);
    results.push(...batchResults);
    options.onBatchComplete?.(results.length, truncated.length);
  }

  return results;
}

async function embedBatchWithRetry(cfg: RuntimeEmbeddingConfig, texts: string[]): Promise<Float32Array[]> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const response = await getClient(cfg).embeddings.create({
        model: cfg.model,
        input: texts,
        dimensions: cfg.dimensions,
        encoding_format: 'float',
      });

      const sorted = response.data.sort((a, b) => a.index - b.index);
      return sorted.map(d => new Float32Array(d.embedding));
    } catch (e: unknown) {
      if (attempt === MAX_RETRIES - 1) throw e;

      let delay = exponentialDelay(attempt);

      if (e instanceof OpenAI.APIError && e.status === 429) {
        const retryAfter = e.headers?.['retry-after'];
        if (retryAfter) {
          const parsed = parseInt(retryAfter, 10);
          if (!isNaN(parsed)) {
            delay = parsed * 1000;
          }
        }
      }

      await sleep(delay);
    }
  }

  throw new Error('Embedding failed after all retries');
}

function exponentialDelay(attempt: number): number {
  const delay = BASE_DELAY_MS * Math.pow(2, attempt);
  return Math.min(delay, MAX_DELAY_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function getEmbeddingRuntimeSummary(): RuntimeEmbeddingConfig {
  return getRuntimeConfig();
}

export const EMBEDDING_PROVIDER = DEFAULT_PROVIDER;
export const EMBEDDING_MODEL = DEFAULT_MODEL;
export const EMBEDDING_DIMENSIONS = DEFAULT_DIMENSIONS;
