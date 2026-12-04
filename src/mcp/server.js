/**
 * MCP stdio server exposing PricePilot deal tools (local only — no network auth).
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  compareOptions,
  createQuoteDraft,
  DEAL_TOOL_NAMES,
  priceLookup,
  requestDiscountApproval,
} from '../agents/tools/index.js';

function asText(payload) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
  };
}

export function createDealsMcpServer() {
  const server = new McpServer({
    name: 'pricepilot-deals',
    version: '0.2.0',
  });

  server.registerTool(
    'priceLookup',
    {
      title: 'Price lookup',
      description: 'Busca ofertas no corpus PricePilot com chunk_ids citáveis',
      inputSchema: {
        query: z.string(),
        limit: z.number().optional(),
        category: z.string().optional(),
      },
    },
    async (args) => asText(await priceLookup(args)),
  );

  server.registerTool(
    'compareOptions',
    {
      title: 'Compare options',
      description: 'Compara duas queries de produto/oferta',
      inputSchema: {
        left_query: z.string(),
        right_query: z.string(),
        limit: z.number().optional(),
      },
    },
    async (args) => asText(await compareOptions(args)),
  );

  server.registerTool(
    'createQuoteDraft',
    {
      title: 'Create quote draft',
      description: 'Cria draft de cotação idempotente',
      inputSchema: {
        product_query: z.string(),
        chunk_id: z.string().optional(),
        discount_pct: z.number().optional(),
        idempotency_key: z.string(),
        currency: z.string().optional(),
      },
    },
    async (args) => asText(await createQuoteDraft(args)),
  );

  server.registerTool(
    'requestDiscountApproval',
    {
      title: 'Request discount approval',
      description: 'Avalia se desconto exige HITL manager',
      inputSchema: {
        quote_id: z.string(),
        discount_pct: z.number(),
        reason: z.string().optional(),
      },
    },
    async (args) => asText(requestDiscountApproval(args)),
  );

  return server;
}

export { DEAL_TOOL_NAMES };

async function main() {
  const server = createDealsMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isDirect = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/src/mcp/server.js');
if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
