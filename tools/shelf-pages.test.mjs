import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHELF_SILHOUETTES, SHELF_WITH_CHANGES, shelfRowOk, shelfRows } from './shelf-pages.mjs';

describe('the pages of the shelf the block changes accepts (tools/shelf-pages.mjs)', () => {
  it('with silhouettes only: no page of the changes, the map of the year by name only', () => {
    expect(shelfRowOk([], SHELF_SILHOUETTES)).toBe(true);
    expect(shelfRowOk(['shelf', 'year'], SHELF_SILHOUETTES)).toBe(true);
    // the page of the changes come with silhouettes only is a failure, with the map of the year or without it
    expect(shelfRowOk(['shelf', 'changes'], SHELF_SILHOUETTES)).toBe(false);
    expect(shelfRowOk(['shelf', 'changes', 'year'], SHELF_SILHOUETTES)).toBe(false);
    // any other second page is no map of the year
    for (const other of ['riddles', 'school']) expect(shelfRowOk(['shelf', other], SHELF_SILHOUETTES)).toBe(false);
  });
  it('a thing changed: the page of the changes there, the map of the year besides, nothing else', () => {
    expect(shelfRowOk(['shelf', 'changes'], SHELF_WITH_CHANGES)).toBe(true);
    expect(shelfRowOk(['shelf', 'changes', 'year'], SHELF_WITH_CHANGES)).toBe(true);
    expect(shelfRowOk([], SHELF_WITH_CHANGES)).toBe(false);
    expect(shelfRowOk(['shelf', 'year'], SHELF_WITH_CHANGES)).toBe(false);
    expect(shelfRowOk(['shelf', 'changes', 'riddles'], SHELF_WITH_CHANGES)).toBe(false);
  });
  it('a funny word problem solved: its page on every row, before the map of the year; none solved: no such page', () => {
    expect(shelfRows(SHELF_SILHOUETTES, false)).toEqual(SHELF_SILHOUETTES);
    expect(shelfRows(SHELF_SILHOUETTES, true)).toEqual(['shelf riddles', 'shelf riddles year']);
    expect(shelfRows(SHELF_WITH_CHANGES, true)).toEqual(['shelf changes riddles', 'shelf changes riddles year']);
    // a solved tale with no page of its own is a failure too
    expect(shelfRowOk(['shelf', 'year'], shelfRows(SHELF_SILHOUETTES, true))).toBe(false);
  });
  it('tools/shot.mjs checks the block changes by these rows', () => {
    const shot = readFileSync(new URL('./shot.mjs', import.meta.url), 'utf8');
    expect(shot).toContain("import { SHELF_SILHOUETTES, SHELF_WITH_CHANGES, shelfRowOk, shelfRows } from './shelf-pages.mjs';");
    expect(shot).toMatch(/if \(!shelfRowOk\(pages0, shelfRows\(SHELF_SILHOUETTES, await solved\(\)\)\)\) fail\(/);
    expect(shot).toMatch(/ok\.includes\(\[\.\.\.document\.querySelectorAll\('#shelfPages button'\)\][^\n]*\), shelfRows\(SHELF_WITH_CHANGES, await solved\(\)\),/);
  });
});
