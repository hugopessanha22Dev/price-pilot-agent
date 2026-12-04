/**
 * LangChain retriever over the existing hybrid search (BM25 + pgvector + rerank).
 */
import { Document } from '@langchain/core/documents';
import { BaseRetriever } from '@langchain/core/retrievers';
import { hybridSearch } from './search.js';

export class PricePilotRetriever extends BaseRetriever {
  constructor(fields = {}) {
    super(fields);
    this.lc_namespace = ['pricepilot', 'retrievers'];
    this.limit = fields.limit ?? 5;
    this.filters = fields.filters ?? {};
    this.workspaceId = fields.workspaceId ?? 'ws_demo';
    this.rerank = fields.rerank !== false;
    this.asOf = fields.asOf;
    this.lastSearch = null;
  }

  async _getRelevantDocuments(query) {
    const search = await hybridSearch(query, {
      limit: this.limit,
      filters: this.filters,
      workspaceId: this.workspaceId,
      rerank: this.rerank,
      asOf: this.asOf,
    });
    this.lastSearch = search;
    return (search.hits || []).map((hit) => new Document({
      pageContent: hit.text,
      metadata: {
        chunk_id: hit.chunk_id,
        doc_id: hit.doc_id,
        file: hit.file,
        score: hit.score,
        rank: hit.rank,
        hit,
      },
    }));
  }
}

export function hitsFromDocuments(docs) {
  return (docs || []).map((doc) => doc.metadata?.hit).filter(Boolean);
}
