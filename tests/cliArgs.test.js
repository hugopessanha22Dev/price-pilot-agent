import { describe, it, expect } from 'vitest';
import { filtersFromCli, parseCliArgs } from '../src/api/cliArgs.js';

describe('parseCliArgs', () => {
  it('parses positional query and flags', () => {
    const args = parseCliArgs(
      ['node', 'ask.js', 'menor', 'preço', 'RTX', '--limit', '3', '--category', 'gpu', '--no-rewrite'],
      { flags: { limit: 'number', category: 'string', 'no-rewrite': 'boolean' } },
    );
    expect(args.q).toBe('menor preço RTX');
    expect(args.limit).toBe(3);
    expect(args.category).toBe('gpu');
    expect(args['no-rewrite']).toBe(true);
  });

  it('builds filters from allowlisted cli keys', () => {
    expect(filtersFromCli({ category: 'gpu', store: 'loja_a', junk: 'x' })).toEqual({
      category: 'gpu',
      store: 'loja_a',
    });
  });
});
