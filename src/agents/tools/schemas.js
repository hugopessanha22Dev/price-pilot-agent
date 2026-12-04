import { z } from 'zod';

export const PriceLookupInput = z.object({
  query: z.string().min(1).max(500),
  limit: z.number().int().min(1).max(10).default(5),
  category: z.string().max(64).optional(),
});

export const PriceLookupOutput = z.object({
  ok: z.boolean(),
  query: z.string(),
  mode: z.string().optional(),
  offers: z.array(z.object({
    chunk_id: z.string(),
    doc_id: z.string().optional(),
    score: z.number().optional(),
    excerpt: z.string(),
  })),
  error: z.string().optional(),
});

export const CompareOptionsInput = z.object({
  left_query: z.string().min(1).max(500),
  right_query: z.string().min(1).max(500),
  limit: z.number().int().min(1).max(5).default(3),
});

export const CompareOptionsOutput = z.object({
  ok: z.boolean(),
  left: PriceLookupOutput,
  right: PriceLookupOutput,
  summary: z.string(),
  error: z.string().optional(),
});

export const CreateQuoteDraftInput = z.object({
  product_query: z.string().min(1).max(500),
  chunk_id: z.string().min(1).max(128).optional(),
  discount_pct: z.number().min(0).max(80).default(0),
  idempotency_key: z.string().min(8).max(128),
  currency: z.string().max(8).default('BRL'),
});

export const CreateQuoteDraftOutput = z.object({
  ok: z.boolean(),
  quote_id: z.string(),
  idempotency_key: z.string(),
  reused: z.boolean(),
  product_query: z.string(),
  source_chunk_id: z.string().nullable(),
  discount_pct: z.number(),
  currency: z.string(),
  created_at: z.string(),
  error: z.string().optional(),
});

export const RequestDiscountApprovalInput = z.object({
  quote_id: z.string().min(1).max(128),
  discount_pct: z.number().min(0).max(80),
  reason: z.string().max(500).default('deal_request'),
});

export const RequestDiscountApprovalOutput = z.object({
  ok: z.boolean(),
  quote_id: z.string(),
  discount_pct: z.number(),
  needs_approval: z.boolean(),
  threshold_pct: z.number(),
  status: z.enum(['auto_approved', 'pending_approval', 'rejected']),
  error: z.string().optional(),
});
