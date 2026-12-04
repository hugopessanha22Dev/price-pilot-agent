import http from 'node:http';
import fs from 'node:fs/promises';
import { appConfig, keyStatus } from '../config.js';
import { INDEX_PATH } from '../rag/corpus.js';
import { askPricePilot } from '../rag/rag.js';
import { availableProviders } from '../llm/llm.js';
import { resumeDealAgent, runDealAgent } from '../agents/graph.js';
import {
  parseAgentRequest,
  parseAgentResumeRequest,
  parseAskRequest,
  readJsonBody,
} from './requestGuards.js';

const { port, corsOrigin } = appConfig;

async function readIndexSummary() {
  try {
    const raw = await fs.readFile(INDEX_PATH, 'utf8');
    const index = JSON.parse(raw);
    return {
      docs: index.docs?.length ?? 0,
      chunks: index.chunks?.length ?? 0,
      generated_at: index.generated_at ?? null,
      embeddings: index.embeddings ?? null,
    };
  } catch {
    return { docs: 0, chunks: 0, generated_at: null };
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': corsOrigin,
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': corsOrigin,
        'access-control-allow-methods': 'GET,POST,OPTIONS',
        'access-control-allow-headers': 'content-type',
      });
      res.end();
      return;
    }

    if (req.method === 'GET' && req.url === '/health') {
      const summary = await readIndexSummary();
      sendJson(res, 200, {
        ok: true,
        service: 'pricepilot-cs',
        phase: 'F2-agentic',
        llm_providers: availableProviders(),
        keys: keyStatus(),
        index: summary,
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/ask') {
      const bodyResult = await readJsonBody(req);
      if (!bodyResult.ok) {
        sendJson(res, bodyResult.status, { error: bodyResult.error });
        return;
      }

      const parsed = parseAskRequest(bodyResult.value);
      if (!parsed.ok) {
        sendJson(res, parsed.status, { error: parsed.error });
        return;
      }

      const { question, limit, filters, rewrite, rerank } = parsed.value;
      const result = await askPricePilot(question, {
        limit,
        filters,
        rewrite,
        rerank,
      });
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && req.url === '/agent') {
      const bodyResult = await readJsonBody(req);
      if (!bodyResult.ok) {
        sendJson(res, bodyResult.status, { error: bodyResult.error });
        return;
      }
      const parsed = parseAgentRequest(bodyResult.value);
      if (!parsed.ok) {
        sendJson(res, parsed.status, { error: parsed.error });
        return;
      }
      const result = await runDealAgent(parsed.value);
      sendJson(res, 200, result);
      return;
    }

    if (req.method === 'POST' && req.url === '/agent/resume') {
      const bodyResult = await readJsonBody(req);
      if (!bodyResult.ok) {
        sendJson(res, bodyResult.status, { error: bodyResult.error });
        return;
      }
      const parsed = parseAgentResumeRequest(bodyResult.value);
      if (!parsed.ok) {
        sendJson(res, parsed.status, { error: parsed.error });
        return;
      }
      const result = await resumeDealAgent(
        parsed.value.thread_id,
        parsed.value.decision,
      );
      sendJson(res, 200, result);
      return;
    }

    sendJson(res, 404, {
      error: 'not_found',
      hint: 'GET /health | POST /ask | POST /agent | POST /agent/resume',
    });
  } catch (err) {
    console.error('[server] internal_error', err);
    sendJson(res, 500, { error: 'internal_error' });
  }
});

server.listen(port, () => {
  console.log(`PricePilot CS on http://localhost:${port}`);
  console.log('GET /health');
  console.log('POST /ask | POST /agent | POST /agent/resume');
});
