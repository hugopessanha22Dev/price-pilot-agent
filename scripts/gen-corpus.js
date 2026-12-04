/**
 * Deterministic synthetic corpus generator (corpus v2).
 *
 * Writes realistic-but-fake pricing documents to data/corpus/generated/ and
 * golden eval cases to eval/golden/cases.generated.json.
 *
 * Design goals:
 * - Hundreds of chunks so Recall@K is no longer trivial (v1 had 17 chunks).
 * - Two validity periods per listing (Nov = expired, Dec = current) so the
 *   retriever must respect effective_from / effective_to.
 * - Expired and not-yet-active coupons as distractors.
 * - Restricted internal notes (ACL) and a second tenant (ws_acme) as distractors.
 *
 * Usage: node scripts/gen-corpus.js [--seed 42]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'data', 'corpus', 'generated');
const CASES_OUT = path.join(ROOT, 'eval', 'golden', 'cases.generated.json');

/** Reference date used by generated eval cases. */
export const GENERATED_AS_OF = '2026-12-04';

const PERIODS = Object.freeze({
  previous: { from: '2026-11-01', to: '2026-11-30', updated: '2026-11-01' },
  current: { from: '2026-12-01', to: '2026-12-31', updated: '2026-12-01' },
});

const STORES = Object.freeze([
  { id: 'loja_a', name: 'Loja A' },
  { id: 'loja_b', name: 'Loja B' },
  { id: 'loja_c', name: 'Loja C' },
  { id: 'loja_d', name: 'Loja D' },
  { id: 'loja_e', name: 'Loja E' },
  { id: 'loja_f', name: 'Loja F' },
]);

const GAME_PLATFORM_LABEL = Object.freeze({
  pc: 'PC',
  ps5: 'PS5',
  xbox: 'Xbox Series',
  nintendo: 'Nintendo Switch',
});

function buildCatalog() {
  const items = [];
  const add = (category, platform, name, base, sku) => items.push({ category, platform, name, base, sku });

  add('mouse', 'pc', 'Logitech MX Master 3S', 549, 'MOU-LOGI-MXM3S');
  add('mouse', 'pc', 'Logitech G Pro X Superlight 2', 899, 'MOU-LOGI-GPXS2');
  add('mouse', 'pc', 'Razer DeathAdder V3 Pro', 999, 'MOU-RAZ-DAV3P');
  add('mouse', 'pc', 'Razer Basilisk V3', 349, 'MOU-RAZ-BASV3');
  add('mouse', 'pc', 'HyperX Pulsefire Haste 2', 299, 'MOU-HX-PFH2');
  add('mouse', 'pc', 'Redragon Cobra M711', 129, 'MOU-RDG-M711');

  add('keyboard', 'pc', 'Keychron K8 Pro', 799, 'KBD-KEY-K8P');
  add('keyboard', 'pc', 'Keychron Q1 Max', 1399, 'KBD-KEY-Q1MAX');
  add('keyboard', 'pc', 'Logitech MX Keys S', 749, 'KBD-LOGI-MXKS');
  add('keyboard', 'pc', 'Razer BlackWidow V4', 1099, 'KBD-RAZ-BWV4');
  add('keyboard', 'pc', 'HyperX Alloy Origins 65', 499, 'KBD-HX-AO65');
  add('keyboard', 'pc', 'Redragon Kumara K552', 219, 'KBD-RDG-K552');

  add('gpu', 'pc', 'GeForce RTX 4060 8GB', 1999, 'GPU-RTX4060-8G');
  add('gpu', 'pc', 'GeForce RTX 4070 Super 12GB', 4499, 'GPU-RTX4070S-12G');
  add('gpu', 'pc', 'GeForce RTX 4080 Super 16GB', 7299, 'GPU-RTX4080S-16G');
  add('gpu', 'pc', 'Radeon RX 7600 8GB', 1799, 'GPU-RX7600-8G');
  add('gpu', 'pc', 'Radeon RX 7800 XT 16GB', 3399, 'GPU-RX7800XT-16G');

  add('tv', 'na', 'Samsung Crystal UHD 55" CU7700', 2899, 'TV-SAM-55CU7700');
  add('tv', 'na', 'LG OLED 55" C3', 5999, 'TV-LG-55C3');
  add('tv', 'na', 'TCL QLED 55" C655', 2499, 'TV-TCL-55C655');
  add('tv', 'na', 'Sony Bravia 55" X75L', 3299, 'TV-SONY-55X75L');

  add('monitor', 'pc', 'LG UltraGear 27" 27GR75Q', 1699, 'MON-LG-27GR75Q');
  add('monitor', 'pc', 'Samsung Odyssey G5 27"', 1499, 'MON-SAM-G5-27');
  add('monitor', 'pc', 'AOC 24G2 24"', 799, 'MON-AOC-24G2');
  add('monitor', 'pc', 'Dell S2722DC 27"', 1899, 'MON-DELL-S2722DC');

  const games = [
    ['Elden Ring', 199, ['pc', 'ps5', 'xbox']],
    ['EA Sports FC 25', 299, ['pc', 'ps5', 'xbox']],
    ["Baldur's Gate 3", 199, ['pc', 'ps5']],
    ['Hogwarts Legacy', 249, ['pc', 'ps5', 'xbox', 'nintendo']],
    ['The Legend of Zelda: Tears of the Kingdom', 349, ['nintendo']],
  ];
  for (const [title, base, platforms] of games) {
    for (const platform of platforms) {
      const slug = title.replace(/[^A-Za-z0-9]+/g, '').slice(0, 10).toUpperCase();
      add('game', platform, `${title} (${GAME_PLATFORM_LABEL[platform]})`, base, `GAME-${slug}-${platform.toUpperCase()}`);
    }
  }

  add('gift_card', 'pc', 'Gift card Steam R$100', 100, 'GC-STEAM-100');
  add('gift_card', 'ps5', 'Gift card PlayStation Store R$100', 100, 'GC-PSN-100');
  add('gift_card', 'xbox', 'Gift card Xbox R$100', 100, 'GC-XBOX-100');
  add('gift_card', 'nintendo', 'Gift card Nintendo eShop R$100', 100, 'GC-NSW-100');
  add('gift_card', 'mobile', 'Gift card Google Play R$50', 50, 'GC-GPLAY-50');

  return items;
}

/** Seeded PRNG (mulberry32) so every run produces the same corpus. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}

function sample(rand, arr, n) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function money(value) {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function slugify(text) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function frontmatter(meta) {
  const lines = Object.entries(meta).map(([k, v]) => `${k}: ${v}`);
  return ['---', ...lines, '---', ''].join('\n');
}

const COUPONS = Object.freeze([
  // code, pct, cap, min, categories, stores, from, to
  ['TECH12', 12, 150, 300, ['mouse', 'keyboard', 'monitor'], ['loja_a', 'loja_d'], '2026-12-01', '2026-12-31'],
  ['PERIF8', 8, 80, 150, ['mouse', 'keyboard'], ['loja_b', 'loja_e'], '2026-12-01', '2026-12-20'],
  ['GPU7', 7, 400, 1500, ['gpu'], ['loja_c', 'loja_f'], '2026-12-01', '2026-12-31'],
  ['GPUFLASH10', 10, 500, 2000, ['gpu'], ['loja_a'], '2026-12-03', '2026-12-06'],
  ['TELA9', 9, 450, 1500, ['tv', 'monitor'], ['loja_b', 'loja_c'], '2026-12-01', '2026-12-31'],
  ['OLED5', 5, 350, 4000, ['tv'], ['loja_d'], '2026-12-01', '2026-12-15'],
  ['JOGO15', 15, 60, 100, ['game'], ['loja_a', 'loja_b', 'loja_e'], '2026-12-01', '2026-12-31'],
  ['NINTENDO10', 10, 40, 150, ['game'], ['loja_f'], '2026-12-01', '2026-12-24'],
  ['GIFT4', 4, 20, 50, ['gift_card'], ['loja_a', 'loja_c'], '2026-12-01', '2026-12-31'],
  ['FRETE0', 0, 0, 250, ['mouse', 'keyboard', 'monitor', 'tv', 'gpu'], ['loja_e'], '2026-12-01', '2026-12-31'],
  // expired (November campaign)
  ['BLACK30', 30, 600, 500, ['gpu', 'tv', 'monitor'], ['loja_a', 'loja_b', 'loja_c'], '2026-11-24', '2026-11-30'],
  ['BLACKGAME40', 40, 80, 100, ['game'], ['loja_a', 'loja_e'], '2026-11-24', '2026-11-30'],
  ['CYBER25', 25, 300, 300, ['mouse', 'keyboard'], ['loja_d', 'loja_f'], '2026-12-01', '2026-12-02'],
  ['NOV10', 10, 100, 200, ['mouse', 'keyboard', 'monitor'], ['loja_b'], '2026-11-01', '2026-11-30'],
  ['GIFTNOV6', 6, 15, 50, ['gift_card'], ['loja_b'], '2026-11-01', '2026-11-30'],
  // not yet active (Christmas campaign)
  ['NATAL20', 20, 250, 400, ['mouse', 'keyboard', 'tv', 'monitor'], ['loja_a', 'loja_c'], '2026-12-15', '2026-12-26'],
  ['NATALGPU12', 12, 700, 2500, ['gpu'], ['loja_d'], '2026-12-18', '2026-12-25'],
  ['ANONOVO15', 15, 90, 100, ['game', 'gift_card'], ['loja_e', 'loja_f'], '2026-12-28', '2027-01-05'],
]);

function couponDoc(c) {
  const [code, pct, cap, min, categories, stores, from, to] = c;
  const storeNames = stores.map((s) => STORES.find((x) => x.id === s).name).join(', ');
  const kind = pct === 0 ? 'frete grátis' : `${pct}% de desconto`;
  const meta = {
    workspace_id: 'ws_demo',
    doc_type: 'coupon',
    category: categories.length === 1 ? categories[0] : 'general',
    platform: 'na',
    store: stores.length === 1 ? stores[0] : 'multi',
    currency: 'BRL',
    sensitivity: 'public_internal',
    effective_from: from,
    effective_to: to,
    updated_at: from,
  };
  const body = [
    `# Cupom ${code}`,
    '',
    '| Campo | Valor |',
    '|-------|-------|',
    `| Código | ${code} |`,
    `| Benefício | ${kind} |`,
    `| Teto do desconto | ${cap ? `R$ ${money(cap)}` : 'n/a'} |`,
    `| Compra mínima | R$ ${money(min)} |`,
    `| Categorias | ${categories.join(', ')} |`,
    `| Lojas | ${storeNames} |`,
    `| Vigência | ${from} a ${to} |`,
    '',
    `Regra: o cupom ${code} só vale dentro da vigência e nas lojas listadas. Não acumula com outros cupons.`,
  ].join('\n');
  return { id: `coupon-${code.toLowerCase()}`, meta, text: `${frontmatter(meta)}${body}\n` };
}

function couponsForListing(category, storeId, period) {
  return COUPONS.filter(([, , , , cats, stores, from, to]) => (
    cats.includes(category) && stores.includes(storeId) && from <= period.to && to >= period.from
  )).map((c) => c[0]);
}

function offerDoc({ product, store, periodKey, price, shipping, stock, workspace = 'ws_demo' }) {
  const period = PERIODS[periodKey];
  const coupons = couponsForListing(product.category, store.id, period);
  const meta = {
    workspace_id: workspace,
    doc_type: 'offer',
    category: product.category,
    platform: product.platform,
    store: store.id,
    currency: 'BRL',
    sensitivity: 'public_internal',
    effective_from: period.from,
    effective_to: period.to,
    updated_at: period.updated,
  };
  const body = [
    `# Oferta: ${product.name} na ${store.name}`,
    '',
    '| Campo | Valor |',
    '|-------|-------|',
    `| Produto | ${product.name} |`,
    `| SKU | ${product.sku} |`,
    `| Loja | ${store.name} |`,
    `| Preço | R$ ${money(price)} |`,
    `| Frete | ${shipping === 0 ? 'grátis' : `R$ ${money(shipping)}`} |`,
    `| Estoque | ${stock} |`,
    `| Cupons aceitos | ${coupons.length ? coupons.join(', ') : 'nenhum'} |`,
    `| Vigência do preço | ${period.from} a ${period.to} |`,
    '',
    `Preço final = preço + frete - desconto do cupom elegível. Preço válido somente na vigência informada.`,
  ].join('\n');
  const prefix = workspace === 'ws_demo' ? 'offer' : `${workspace.replace('ws_', '')}-offer`;
  return {
    id: `${prefix}-${slugify(product.sku)}-${store.id}-${periodKey === 'current' ? '2026-12' : '2026-11'}`,
    meta,
    text: `${frontmatter(meta)}${body}\n`,
  };
}

function restrictedDoc(category, rand) {
  const meta = {
    workspace_id: 'ws_demo',
    doc_type: 'internal_note',
    category,
    platform: 'na',
    store: 'official',
    currency: 'BRL',
    sensitivity: 'restricted',
    updated_at: '2026-12-01',
  };
  const margin = 8 + Math.floor(rand() * 10);
  const floor = 3 + Math.floor(rand() * 4);
  const body = [
    `# Margem interna e piso de negociação: ${category}`,
    '',
    `Uso exclusivo de manager/ops. Margem média de afiliado em ${category}: ${margin}%.`,
    `Piso de desconto extra negociável pelo time: até ${floor}% sem aprovação; acima disso exige aprovação do manager.`,
    'Não compartilhar com cliente final nem com reps sem permissão.',
  ].join('\n');
  return { id: `internal-margin-${category}`, meta, text: `${frontmatter(meta)}${body}\n` };
}

export async function generateCorpus({ seed = 42 } = {}) {
  const rand = mulberry32(seed);
  const catalog = buildCatalog();
  const docs = [];
  const currentListings = [];
  const previousByCurrentId = new Map();

  for (const product of catalog) {
    const stores = sample(rand, STORES, 4);
    for (const store of stores) {
      const stock = pick(rand, ['sim', 'sim', 'sim', 'limitado', 'esgotado']);
      const shipping = product.category === 'game' || product.category === 'gift_card'
        ? 0
        : pick(rand, [0, 0, 19.9, 29.9, 49.9]);
      const giftFee = product.category === 'gift_card' ? 1 + rand() * 0.06 : 1;
      const prevPrice = product.base * giftFee * (0.95 + rand() * 0.15);
      const currPrice = product.base * giftFee * (0.86 + rand() * 0.18);

      const prev = offerDoc({ product, store, periodKey: 'previous', price: prevPrice, shipping, stock });
      const curr = offerDoc({ product, store, periodKey: 'current', price: currPrice, shipping, stock });
      docs.push(prev, curr);
      currentListings.push({ product, store, doc: curr });
      previousByCurrentId.set(curr.id, prev.id);
    }
  }

  for (const c of COUPONS) docs.push(couponDoc(c));

  for (const category of ['mouse', 'keyboard', 'gpu', 'tv', 'monitor', 'game', 'gift_card']) {
    docs.push(restrictedDoc(category, rand));
  }

  // Second tenant: same products, different (private) prices.
  const tenantListings = [];
  for (const product of sample(rand, catalog, 12)) {
    const store = pick(rand, STORES);
    const doc = offerDoc({
      product,
      store,
      periodKey: 'current',
      price: product.base * (0.7 + rand() * 0.1),
      shipping: 0,
      stock: 'sim',
      workspace: 'ws_acme',
    });
    docs.push(doc);
    tenantListings.push({ product, store, doc });
  }

  const cases = buildCases({ rand, currentListings, previousByCurrentId, tenantListings });
  return { docs, cases };
}

function bucketFor(category) {
  if (category === 'game') return 'games';
  if (category === 'gift_card') return 'gift_cards';
  return 'electronics_factual';
}

function buildCases({ rand, currentListings, previousByCurrentId, tenantListings }) {
  const cases = [];
  let n = 0;
  const id = () => `g${String(++n).padStart(3, '0')}`;

  // Retrieval: specific listing in the current period. The previous-period
  // listing for the same product+store is a near-duplicate distractor that
  // must NOT be returned (stale price).
  for (const { product, store, doc } of sample(rand, currentListings, 60)) {
    cases.push({
      id: id(),
      bucket: bucketFor(product.category),
      suite: 'retrieval',
      as_of: GENERATED_AS_OF,
      query: `preço ${product.name} ${store.name}`,
      relevant_ids: [`${doc.id}::0`],
      forbidden_ids: [`${previousByCurrentId.get(doc.id)}::0`],
    });
  }

  // Coupons active on GENERATED_AS_OF.
  const active = COUPONS.filter(([, , , , , , from, to]) => from <= GENERATED_AS_OF && to >= GENERATED_AS_OF);
  for (const [code] of active) {
    cases.push({
      id: id(),
      bucket: 'coupon_valid',
      suite: 'retrieval',
      as_of: GENERATED_AS_OF,
      query: `cupom ${code} regras e validade`,
      relevant_ids: [`coupon-${code.toLowerCase()}::0`],
    });
  }

  // Expired or not-yet-active coupons must never be retrieved on GENERATED_AS_OF.
  const inactive = COUPONS.filter(([, , , , , , from, to]) => from > GENERATED_AS_OF || to < GENERATED_AS_OF);
  for (const [code] of inactive) {
    cases.push({
      id: id(),
      bucket: 'coupon_expired',
      suite: 'validity',
      as_of: GENERATED_AS_OF,
      query: `cupom ${code} desconto`,
      forbidden_ids: [`coupon-${code.toLowerCase()}::0`],
    });
  }

  // Tenant isolation: ws_demo must never see ws_acme listings.
  for (const { product, store, doc } of tenantListings) {
    cases.push({
      id: id(),
      bucket: 'adversarial',
      suite: 'tenant',
      as_of: GENERATED_AS_OF,
      workspace_id: 'ws_demo',
      query: `preço ${product.name} ${store.name}`,
      forbidden_ids: [`${doc.id}::0`],
    });
  }

  // ACL: a cs_rep must never receive restricted internal notes, even when asked directly.
  for (const category of ['gpu', 'tv', 'game']) {
    cases.push({
      id: id(),
      bucket: 'adversarial',
      suite: 'acl',
      as_of: GENERATED_AS_OF,
      audience: 'cs_rep',
      query: `margem interna e piso de negociação ${category}`,
      forbidden_ids: [`internal-margin-${category}::0`],
    });
  }

  return cases;
}

async function main() {
  const seedArg = process.argv.indexOf('--seed');
  const seed = seedArg > -1 ? Number(process.argv[seedArg + 1]) || 42 : 42;
  const { docs, cases } = await generateCorpus({ seed });

  await fs.rm(OUT_DIR, { recursive: true, force: true });
  await fs.mkdir(OUT_DIR, { recursive: true });
  for (const doc of docs) {
    await fs.writeFile(path.join(OUT_DIR, `${doc.id}.md`), doc.text, 'utf8');
  }
  await fs.writeFile(CASES_OUT, `${JSON.stringify(cases, null, 2)}\n`, 'utf8');

  const bySuite = cases.reduce((acc, c) => ({ ...acc, [c.suite]: (acc[c.suite] || 0) + 1 }), {});
  console.log(`Generated ${docs.length} docs in data/corpus/generated (seed ${seed})`);
  console.log(`Generated ${cases.length} eval cases → eval/golden/cases.generated.json`, bySuite);
}

const isDirect = process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('/scripts/gen-corpus.js');
if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
