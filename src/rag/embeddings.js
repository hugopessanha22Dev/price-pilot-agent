import { Embeddings } from '@langchain/core/embeddings';
import { pipeline } from '@xenova/transformers';
import { appConfig } from '../config.js';

/**
 * Free local embeddings via Transformers.js (no paid API).
 * Model default: Xenova/all-MiniLM-L6-v2 → 384 dims
 */
export const EMBEDDING_DIMS = appConfig.embedding.dims;

let extractorPromise;

export function embeddingModel() {
  return appConfig.embedding.model;
}

async function getExtractor() {
  if (!extractorPromise) {
    const model = embeddingModel();
    console.log(`Loading local embedding model: ${model}`);
    extractorPromise = pipeline('feature-extraction', model);
  }
  return extractorPromise;
}

export async function embedTexts(texts) {
  if (!texts.length) return [];
  const extractor = await getExtractor();
  const vectors = [];
  for (const text of texts) {
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    vectors.push(Array.from(output.data));
  }
  return vectors;
}

export async function embedQuery(text) {
  const [vec] = await embedTexts([text]);
  return vec;
}

/** LangChain embeddings interface over the local MiniLM model. */
class LocalMiniLMEmbeddings extends Embeddings {
  constructor() {
    super({});
  }

  embedDocuments(texts) {
    return embedTexts(texts);
  }

  embedQuery(text) {
    return embedQuery(text);
  }
}

let sharedEmbeddings;

export function localEmbeddings() {
  if (!sharedEmbeddings) sharedEmbeddings = new LocalMiniLMEmbeddings();
  return sharedEmbeddings;
}
