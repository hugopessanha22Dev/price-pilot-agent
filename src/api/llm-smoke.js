import 'dotenv/config';
import { availableProviders, chat, llmConfig } from '../llm/llm.js';

async function main() {
  const cfg = llmConfig();
  const available = availableProviders();
  console.log({
    provider_mode: cfg.provider,
    available,
    gemini_model: cfg.geminiModel,
    groq_model: cfg.groqModel,
  });

  if (!available.length) {
    console.log('Sem keys ainda. Crie GEMINI_API_KEY e/ou GROQ_API_KEY (docs/API_KEYS.md).');
    process.exit(0);
  }

  const result = await chat({
    system:
      'Você é o PricePilot CS. Responda em PT-BR, curto. Nunca invente preço. Se faltar fonte, diga que precisa do corpus.',
    messages: [
      {
        role: 'user',
        content: 'Em uma frase: qual sua regra para escolher o melhor preço de um produto?',
      },
    ],
  });

  console.log(result);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
