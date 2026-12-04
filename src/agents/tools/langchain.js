/**
 * Deal tools as LangChain tools. The graph and any LCEL agent call these.
 */
import { tool } from '@langchain/core/tools';
import {
  compareOptions,
  createQuoteDraft,
  priceLookup,
  requestDiscountApproval,
} from './index.js';
import {
  CompareOptionsInput,
  CreateQuoteDraftInput,
  PriceLookupInput,
  RequestDiscountApprovalInput,
} from './schemas.js';

export const priceLookupTool = tool(
  async (input) => priceLookup(input),
  {
    name: 'priceLookup',
    description: 'Busca ofertas no corpus PricePilot e devolve chunk_ids citáveis.',
    schema: PriceLookupInput,
  },
);

export const compareOptionsTool = tool(
  async (input) => compareOptions(input),
  {
    name: 'compareOptions',
    description: 'Compara duas buscas de produto e resume qual lado tem a melhor oferta.',
    schema: CompareOptionsInput,
  },
);

export const createQuoteDraftTool = tool(
  async (input) => createQuoteDraft(input),
  {
    name: 'createQuoteDraft',
    description: 'Cria um rascunho de cotação com desconto, idempotente pela idempotency_key.',
    schema: CreateQuoteDraftInput,
  },
);

export const requestDiscountApprovalTool = tool(
  async (input) => requestDiscountApproval(input),
  {
    name: 'requestDiscountApproval',
    description: 'Decide se um desconto passa direto ou precisa de aprovação humana.',
    schema: RequestDiscountApprovalInput,
  },
);

const dealTools = Object.freeze([
  priceLookupTool,
  compareOptionsTool,
  createQuoteDraftTool,
  requestDiscountApprovalTool,
]);

/** invoke() returns the tool payload. ToolMessage is unwrapped when present. */
export async function invokeDealTool(lcTool, input) {
  const result = await lcTool.invoke(input);
  if (result && typeof result === 'object' && 'tool_call_id' in result && 'content' in result) {
    const { content } = result;
    if (typeof content === 'string') {
      try {
        return JSON.parse(content);
      } catch {
        return content;
      }
    }
    return content;
  }
  return result;
}
