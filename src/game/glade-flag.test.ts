/**
 * The flag of «Моя галявина» (./glade-flag.ts): shut in the published game - no wicket, no download - until it is
 * published; open only with `?debug&glade`.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gladeAsked, withGlade } from './glade-flag';

describe('the flag of the glade', () => {
  it('is asked for only with debug on and the parameter glade', () => {
    expect(gladeAsked(false, new URLSearchParams(''))).toBe(false);
    expect(gladeAsked(false, new URLSearchParams('glade'))).toBe(false);
    expect(gladeAsked(true, new URLSearchParams('debug'))).toBe(false);
    expect(gladeAsked(true, new URLSearchParams('debug&glade'))).toBe(true);
  });

  it('shut: the next worlds to download are the same without the glade; open: the glade with them', () => {
    expect(withGlade(['glade', 'forest', 'sea'], false)).toEqual(['forest', 'sea']);
    expect(withGlade(['glade', 'forest', 'sea'], true)).toEqual(['glade', 'forest', 'sea']);
  });

  it('the start reads it and every download of the next worlds goes through it; the hub builds its wicket only when open', () => {
    const main = readFileSync(new URL('../main.ts', import.meta.url), 'utf8');
    expect(main).toMatch(/setGladeOpen\(gladeAsked\(debug, params\)\)/);
    const calls = [...main.matchAll(/downloadNext\(([^;]*)\)/g)].map((m) => m[1]);
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c).toMatch(/^withGlade\(nextWorlds\(/);
    const hub = readFileSync(new URL('../worlds/hub/index.ts', import.meta.url), 'utf8');
    expect(hub).toMatch(/if \(gladeOpen\(\)\) \{\n\s+buildWicket\(/);
  });
});
