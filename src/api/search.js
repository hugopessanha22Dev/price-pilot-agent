import 'dotenv/config';
import { hybridSearch } from '../rag/search.js';
import { filtersFromCli, parseCliArgs } from './cliArgs.js';

async function main() {
  const args = parseCliArgs(process.argv, {
    flags: {
      limit: 'number',
      category: 'string',
      store: 'string',
      platform: 'string',
    },
  });

  if (!args.q) {
    console.error('Usage: npm run search -- "menor preço RTX 4070 com cupom" [--category gpu]');
    process.exit(1);
  }

  const limit = Number.isFinite(args.limit) ? args.limit : 5;
  const filters = filtersFromCli(args);

  const result = await hybridSearch(args.q, { limit, filters });
  console.log(JSON.stringify({ query: args.q, filters, ...result }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
