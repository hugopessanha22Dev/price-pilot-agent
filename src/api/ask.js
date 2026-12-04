import 'dotenv/config';
import { askPricePilot } from '../rag/rag.js';
import { flushTraces } from '../observability/index.js';
import { filtersFromCli, parseCliArgs } from './cliArgs.js';

async function main() {
  const args = parseCliArgs(process.argv, {
    flags: {
      limit: 'number',
      category: 'string',
      'no-rewrite': 'boolean',
    },
  });

  // normalize kebab flag onto camel property for readability at call site
  const noRewrite = Boolean(args['no-rewrite']);
  const limit = Number.isFinite(args.limit) ? args.limit : 5;

  if (!args.q) {
    console.error('Usage: npm run ask -- "menor preço RTX 4070 com cupom"');
    process.exit(1);
  }

  try {
    const result = await askPricePilot(args.q, {
      limit,
      filters: filtersFromCli(args, ['category']),
      rewrite: !noRewrite,
    });

    console.log(JSON.stringify({
      question: result.question,
      rewrite: result.rewrite,
      mode: result.search?.mode,
      context: result.context,
      hits: (result.search?.hits || []).map((h) => ({
        rank: h.rank,
        chunk_id: h.chunk_id,
        file: h.file,
        score: h.score,
      })),
      answer: result.answer,
      citation: result.citation,
      safety: result.safety,
      provider: result.provider,
      model: result.model,
    }, null, 2));
  } finally {
    await flushTraces();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
