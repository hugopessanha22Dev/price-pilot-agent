/**
 * Optional LLM-as-Judge for answer quality (skipped cleanly without keys).
 * Usage: npm run eval:judge
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import { availableProviders, chat } from '../src/llm/llm.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CASES_PATH = path.join(__dirname, 'golden', 'cases.json');

async function main() {
  if (!availableProviders().length) {
    console.log(JSON.stringify({
      skipped: true,
      reason: 'no_llm_keys',
      hint: 'Defina GEMINI_API_KEY ou GROQ_API_KEY para rodar o judge.',
    }, null, 2));
    return;
  }

  const cases = JSON.parse(await fs.readFile(CASES_PATH, 'utf8'));
  const sample = cases.filter((c) => c.suite === 'retrieval').slice(0, 5);

  const results = [];
  for (const item of sample) {
    const user = [
      'Avalie se a pergunta abaixo é respondível com corpus de preços/cupons (sim/nao + score 0-1).',
      `Pergunta: ${item.query}`,
      'Responda JSON: {"ok":boolean,"score":number,"note":string}',
    ].join('\n');

    try {
      const out = await chat({
        system: 'Você é um juiz de eval de pricing CS. Responda só JSON.',
        messages: [{ role: 'user', content: user }],
      });
      results.push({ id: item.id, provider: out.provider, text: String(out.text).slice(0, 400) });
    } catch (err) {
      results.push({ id: item.id, error: err.message || String(err) });
    }
  }

  console.log(JSON.stringify({
    skipped: false,
    n: results.length,
    results,
    calibration: 'docs/eval-calibration.md',
  }, null, 2));
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
