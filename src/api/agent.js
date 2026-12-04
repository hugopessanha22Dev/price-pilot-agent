import 'dotenv/config';
import { resumeDealAgent, runDealAgent } from '../agents/graph.js';
import { flushTraces, withSpan } from '../observability/index.js';
import { parseCliArgs } from './cliArgs.js';

async function main() {
  const args = parseCliArgs(process.argv, {
    flags: {
      intent: 'string',
      'thread-id': 'string',
      'discount-pct': 'number',
      'idempotency-key': 'string',
      resume: 'string',
      approved: 'boolean',
    },
  });

  try {
    if (args.resume || args.approved) {
      const threadId = args['thread-id'] || args.resume;
      if (!threadId || threadId === 'true') {
        console.error('Usage: npm run agent -- --thread-id <id> --approved|--resume');
        process.exit(1);
      }
      const result = await withSpan('agent.resume', { threadId }, () => resumeDealAgent(threadId, {
        approved: Boolean(args.approved) || args.resume === 'approve',
        note: 'cli_resume',
      }));
      console.log(JSON.stringify(result, null, 2));
      return;
    }

    if (!args.q) {
      console.error('Usage: npm run agent -- "menor preço RTX 4070" [--intent quote --discount-pct 15]');
      process.exit(1);
    }

    const result = await withSpan('agent.run', { intent: args.intent || 'lookup' }, () => runDealAgent({
      question: args.q,
      intent: args.intent || undefined,
      discount_pct: Number.isFinite(args['discount-pct']) ? args['discount-pct'] : 0,
      idempotency_key: args['idempotency-key'] || undefined,
      thread_id: args['thread-id'] || undefined,
    }));

    console.log(JSON.stringify(result, null, 2));
  } finally {
    await flushTraces();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
