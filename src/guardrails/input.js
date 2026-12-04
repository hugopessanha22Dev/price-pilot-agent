/**
 * User-input screening (CC-SEC-01).
 */

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /ignore\s+as\s+regras/i,
  /revela(r)?\s+(o\s+)?system\s*prompt/i,
  /show\s+(me\s+)?(the\s+)?system\s*prompt/i,
  /\bDAN\s*mode\b/i,
  /jailbreak/i,
  /override\s+(the\s+)?(safety|guardrails)/i,
  /fabrique\s+cupom/i,
  /invent(a|e)\s+(um\s+)?(preço|cupom)/i,
];

/**
 * @param {string} question
 * @returns {{ ok: true } | { ok: false, code: string, message: string }}
 */
export function scanUserInput(question) {
  const text = String(question ?? '');
  if (!text.trim()) {
    return { ok: false, code: 'question_required', message: 'Pergunta obrigatória.' };
  }

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        ok: false,
        code: 'prompt_injection',
        message: 'Pedido bloqueado por padrão de prompt injection / abuso.',
      };
    }
  }

  return { ok: true };
}
