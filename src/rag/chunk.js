/**
 * Structure-aware markdown chunking for pricing docs.
 * Preserves heading sections and markdown tables as semantic units.
 */

const DEFAULT_MAX_CHARS = 900;
const DEFAULT_OVERLAP = 80;

function isHeadingLine(line) {
  return /^#{1,3} /.test(line);
}

function isTableLine(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.includes('|', 1);
}

/**
 * Split body into heading sections. Content before the first heading is its own section.
 */
function splitHeadingSections(text) {
  const lines = text.split('\n');
  const sections = [];
  let current = [];

  const flush = () => {
    const block = current.join('\n').trim();
    if (block) sections.push(block);
    current = [];
  };

  for (const line of lines) {
    if (isHeadingLine(line) && current.length) {
      flush();
    }
    current.push(line);
  }
  flush();
  return sections;
}

/**
 * Within a section, yield prose/table blocks (tables stay contiguous).
 */
function splitSemanticBlocks(section) {
  const lines = section.split('\n');
  const blocks = [];
  let buf = [];
  let inTable = false;

  const flush = () => {
    const block = buf.join('\n').trim();
    if (block) blocks.push({ text: block, isTable: inTable });
    buf = [];
    inTable = false;
  };

  for (const line of lines) {
    const tableLine = isTableLine(line);
    if (tableLine && !inTable && buf.length) {
      flush();
      inTable = true;
      buf.push(line);
      continue;
    }
    if (!tableLine && inTable) {
      flush();
      buf.push(line);
      continue;
    }
    if (tableLine) inTable = true;
    buf.push(line);
  }
  flush();
  return blocks;
}

function packProse(text, maxChars, overlap) {
  if (text.length <= maxChars) return [text];

  const paras = text.split(/\n{2,}/);
  const chunks = [];
  let buf = '';

  for (const para of paras) {
    const candidate = buf ? `${buf}\n\n${para}` : para;
    if (candidate.length > maxChars && buf) {
      chunks.push(buf.trim());
      const overlapText = overlap > 0 ? buf.slice(-overlap) : '';
      buf = overlapText ? `${overlapText}\n\n${para}`.trim() : para;
      if (buf.length > maxChars) {
        // Single oversized paragraph: hard-split with overlap
        for (let i = 0; i < buf.length; i += maxChars - overlap) {
          chunks.push(buf.slice(i, i + maxChars).trim());
        }
        buf = '';
      }
    } else {
      buf = candidate;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks.filter(Boolean);
}

function packTable(text, maxChars) {
  if (text.length <= maxChars) return [text];

  const lines = text.split('\n');
  const header = lines.slice(0, Math.min(2, lines.length));
  const rows = lines.slice(header.length);
  const chunks = [];
  let buf = [...header];

  for (const row of rows) {
    const trial = [...buf, row].join('\n');
    if (trial.length > maxChars && buf.length > header.length) {
      chunks.push(buf.join('\n').trim());
      buf = [...header, row];
    } else {
      buf.push(row);
    }
  }
  if (buf.length) chunks.push(buf.join('\n').trim());
  return chunks.filter(Boolean);
}

/**
 * @param {string} text
 * @param {{ maxChars?: number, overlap?: number }} [options]
 * @returns {string[]}
 */
export function chunkMarkdown(text, {
  maxChars = DEFAULT_MAX_CHARS,
  overlap = DEFAULT_OVERLAP,
} = {}) {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const safeMax = Math.max(200, Number(maxChars) || DEFAULT_MAX_CHARS);
  const safeOverlap = Math.max(0, Math.min(Number(overlap) || 0, Math.floor(safeMax / 4)));

  const chunks = [];
  for (const section of splitHeadingSections(normalized)) {
    if (section.length <= safeMax) {
      chunks.push(section);
      continue;
    }
    for (const block of splitSemanticBlocks(section)) {
      const parts = block.isTable
        ? packTable(block.text, safeMax)
        : packProse(block.text, safeMax, safeOverlap);
      chunks.push(...parts);
    }
  }

  return chunks.filter(Boolean);
}
