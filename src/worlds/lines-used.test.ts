/**
 * Every recorded line of a world is said by the game's code (the lead's word of 2026-11-26): the Sweet Land went to the
 * site with 73 of its 87 recorded lines never said - its characters spoke the shared lines, the world's own were only
 * listed in `spoken` of its strings.ts. A line is said by code when its key stands in the code as a literal ('key'), or
 * when a template of the code builds it (`${q.id}_trade_thanks`, `${q.id}_hi`: a template with a word of its own; one of
 * bare parts, `${w}_${which}`, could build anything and proves nothing).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(__dirname, '..');
/** The code: every .ts file of src/ but the tests and the strings themselves. */
function codeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return codeFiles(p);
    return /\.ts$/.test(f) && !/\.test\.ts$/.test(f) && f !== 'strings.ts' ? [p] : [];
  });
}
/** Comments name keys without saying them (that is how `t_stars_back` stayed recorded after its speaker was gone). */
const uncommented = (ts: string) => ts.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const code = codeFiles(SRC).map((f) => uncommented(readFileSync(f, 'utf8'))).join('\n');
/** Every quoted word of the code, gathered once: a search of the whole code for each key ran out of the test's time on a busy machine. */
const quoted = new Set([...code.matchAll(/['"`](?=(\w+)['"`])/g)].map((m) => m[1]));
const literal = (key: string) => quoted.has(key);
/** The templates of the code that build a key: each ${...} any word, the rest as written; only those with a word of their own. */
const templates = [...code.matchAll(/`([^`]*\$\{[^`]*)`/g)].map((m) => m[1].split(/\$\{[^}]*\}/))
  .filter((parts) => parts.some((p) => /[a-z]{3,}|_[a-z]{2,}/.test(p)))
  .map((parts) => new RegExp(`^${parts.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\w*')}$`));
const said = (key: string) => literal(key) || templates.some((t) => t.test(key));

/** Each world's lines to record (its strings.ts `spoken`). */
const worlds = import.meta.glob<{ strings: { id: string; spoken?: Record<string, string> } }>('./*/strings.ts', { eager: true });

describe('every recorded line of a world is said by the code', () => {
  for (const [path, mod] of Object.entries(worlds)) {
    const { id, spoken = {} } = mod.strings;
    it(`${id} (${path})`, () => {
      const unsaid = Object.keys(spoken).filter((k) => !said(k));
      expect(unsaid, `recorded, never said: ${unsaid.join(', ')}`).toEqual([]);
    });
  }

  it('finds what it should: a literal, a template with a word of its own; not a template of bare parts', () => {
    expect(said('sweet_magic_1')).toBe(true);        // MAGIC_LINES, src/worlds/sweet/index.ts
    expect(said('bulk_trade_thanks')).toBe(true);    // `${q.id}_trade_thanks`, src/game/dialogue.ts
    expect(said('unicorn_hi')).toBe(true);           // `${q.id}_hi`, src/worlds/fairy/characters.ts
    // the hub's word of a world (worldWord, `hub_${w}_${which}`): a world to come is said with no line of code of its own
    expect(said('hub_sky_home')).toBe(true);
    expect(said('hub_sweet_after')).toBe(true);
    expect(said('no_such_line_at_all')).toBe(false);
  });
});

/** Every key of the list to record (core and worlds; `key@Voice` is the same line in another voice). */
const recorded = [...new Set(Object.keys(JSON.parse(readFileSync(join(SRC, '..', 'voice', 'phrases.json'), 'utf8')) as object)
  .map((k) => k.split('@')[0]))];

/**
 * The keys no literal and no template shows: the family, the file that says it and the words of that file that do
 * (checked too, so an entry does not outlive its speaker). The praise, "try again" and the numbers are tables of
 * src/ui/strings.ts, a file the search above leaves out; `h3_` is no word of a template's own; the lines the cat says
 * in place of a text to read are a pack's table (`read`, src/game/pack.ts).
 */
const BUILT: readonly [RegExp, string, string][] = [
  [/^praise_\d$/, 'game/context.ts', 'pick(PRAISE)'],
  [/^try_\d$/, 'game/context.ts', 'TRY[randInt('],
  [/^tap_\d+$/, 'game/context.ts', 'tapKey(n)'],
  [/^h3_note_\d$/, 'game/tasks/note.ts', '`h3_${id}`'],
  [/^(lq_read|lh_read|lh_watch)$/, 'logic/index.ts', 'read: READ'],
];

describe('every recorded key has a speaker', () => {
  it('core and worlds', () => {
    const unsaid = recorded.filter((k) => !said(k) && !BUILT.some(([family]) => family.test(k)));
    expect(unsaid, `recorded, never said: ${unsaid.join(', ')}`).toEqual([]);
  });

  it('each family of the table is recorded, and its file still says it', () => {
    for (const [family, file, words] of BUILT) {
      expect(recorded.some((k) => family.test(k)), `${family}: no such key is recorded`).toBe(true);
      expect(uncommented(readFileSync(join(SRC, file), 'utf8')), `${file} no longer says ${family}`).toContain(words);
    }
  });
});
