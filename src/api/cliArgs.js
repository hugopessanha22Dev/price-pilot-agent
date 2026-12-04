/**
 * Shared CLI flag parsing for ask/search entrypoints (DRY).
 */

/**
 * @param {string[]} argv
 * @param {{
 *   flags?: Record<string, 'string'|'number'|'boolean'>,
 * }} [options]
 */
export function parseCliArgs(argv, { flags = {} } = {}) {
  const args = { q: '', ...Object.fromEntries(
    Object.entries(flags).map(([key, type]) => [key, type === 'boolean' ? false : type === 'number' ? undefined : '']),
  ) };

  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) {
      args.q = args.q ? `${args.q} ${token}` : token;
      continue;
    }

    const name = token.slice(2);
    const type = flags[name];
    if (!type) continue;

    if (type === 'boolean') {
      args[name] = true;
      continue;
    }

    const raw = argv[++i];
    if (type === 'number') args[name] = Number(raw);
    else args[name] = raw ?? '';
  }

  args.q = String(args.q || '').trim();
  return args;
}

export function filtersFromCli(args, keys = ['category', 'store', 'platform']) {
  const filters = {};
  for (const key of keys) {
    if (args[key]) filters[key] = args[key];
  }
  return filters;
}
