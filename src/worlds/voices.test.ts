// @vitest-environment happy-dom
/**
 * The characters of every world say their own lines in their own voice (src/worlds/<id>/voices.ts, the keys `<id>_*`
 * of its strings.ts `spoken`). Each world hands its table of voices in as it loads and takes it back as it is left
 * (src/core/voice.ts setCast): without it the game finds no clip of a character and quietly hands the line to the
 * device's synthesizer - the Sky Islands did so (2026-11-26), no unit test saw it, only the walkthrough at Veterok's
 * route. And each such line has its clip in that voice: in the world's folder (its clips.json, `<world>/<key>@<voice>`),
 * or for the fairies, whose voice is the core's, among the core's clips (`<key>@<voice>`). The hub's table names the
 * speakers of the final chapter (src/worlds/hub/voices.ts, its characters.ts): each world's first says its thanks there.
 * And a line of a character said by its key names its speaker: a line with none is the cat's, and where the characters'
 * lines are theirs only (`only: ['own']` of the table) the cat has no clip of it - "imbir_room" went to the synthesizer
 * so (2026-12-03, fixed by naming Imbir); `later` and `hintLine` name none at all, so they never say such a line.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clipFor, setCast, worldClips } from '../core/voice';

// a world's module draws the glow of the sparks on a canvas as it loads (src/game/fx.ts): not needed for its lines
vi.mock('../game/fx', () => ({ glowTex: null, Sparks: class {} }));

type Cast = { narrator: string; cast: Record<string, { emoji: string; voice: string }>; only?: readonly string[] };
type Friend = { id: string; emoji: string };
const voices = import.meta.glob<{ voices: Cast & { id: string } }>('./*/voices.ts', { eager: true });
const strings = import.meta.glob<{ strings: { spoken?: Record<string, string> } }>('./*/strings.ts', { eager: true });
const sources = import.meta.glob<string>('./*/index.ts', { eager: true, query: '?raw', import: 'default' });
const clips = import.meta.glob<string[]>('./*/clips.json', { eager: true, import: 'default' });
// the characters of a world: FRIENDS of its index.ts, or of characters.ts (the fairies)
const friends = import.meta.glob<{ FRIENDS?: readonly Friend[] }>(['./*/index.ts', './*/characters.ts'], { eager: true });
// every file of a world but its tests, as text: the lines it says by a key written in it
const files = import.meta.glob<string>(['./*/*.ts', '!./*/*.test.ts'], { eager: true, query: '?raw', import: 'default' });

/** The arguments of the call whose "(" is at `open` in `src`, as written: split at its own commas, strings skipped. */
function argsAt(src: string, open: number): string[] {
  const out: string[] = [];
  let depth = 0, cur = '', quote = '';
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) { cur += c; if (c === '\\') cur += src[++i]; else if (c === quote) quote = ''; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; cur += c; continue; }
    if ('([{'.includes(c) && ++depth === 1) continue;
    if (')]}'.includes(c) && --depth === 0) { out.push(cur.trim()); return out; }
    if (c === ',' && depth === 1) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  return out;
}

type Said = { file: string; call: string; key: string; speaker?: string };
/** The calls `line`, `later`, `hintLine` with a key written in them (src/game/speech.ts; `line`'s 4th argument names its speaker). */
function linesSaid(file: string, src: string): Said[] {
  return [...src.matchAll(/\b(line|later|hintLine)\(\s*'(\w+)'/g)].map((m) => {
    const a = argsAt(src, m.index! + m[1].length);
    return { file, call: m[1], key: m[2], speaker: m[1] === 'line' ? a[3] : undefined };
  });
}

/** What is wrong with the calls of a character's own lines (`emojiOf(key)` - its speaker, undefined - not a character's). */
function speakerProblems(said: readonly Said[], emojiOf: (key: string) => string | undefined): string[] {
  return said.flatMap(({ file, call, key, speaker }) => {
    const emoji = emojiOf(key);
    if (emoji === undefined) return [];
    if (call !== 'line') return [`${file}: ${call}('${key}') names no speaker - the line would be the cat's`];
    if (speaker === undefined || speaker === 'undefined') return [`${file}: line('${key}') names no speaker - the line would be the cat's`];
    if (/^['"`]/.test(speaker) && speaker.slice(1, -1) !== emoji) return [`${file}: line('${key}') is said by ${speaker}, not by ${emoji}`];
    return [];
  });
}

const worlds = Object.entries(voices).map(([path, mod]) => {
  const dir = path.split('/')[1];
  const table = mod.voices;
  const owner = (k: string) => Object.keys(table.cast).find((id) => id !== table.narrator && k.startsWith(`${id}_`));
  const spoken = Object.keys(strings[`./${dir}/strings.ts`]?.strings.spoken ?? {});
  const own = spoken.flatMap((key) => { const who = owner(key); return who ? [{ key, ...table.cast[who] }] : []; });
  const cast = [`./${dir}/index.ts`, `./${dir}/characters.ts`].flatMap((p) => friends[p]?.FRIENDS ?? []);
  const said = Object.entries(files).filter(([p]) => p.startsWith(`./${dir}/`)).flatMap(([p, src]) => linesSaid(p.slice(2), src));
  const emojiOf = (k: string) => { const who = owner(k); return who ? table.cast[who].emoji : undefined; };
  return { dir, table, own, cast, said, emojiOf, source: sources[`./${dir}/index.ts`], clips: clips[`./${dir}/clips.json`] };
});

describe('the characters of every world speak in their own voice', () => {
  afterEach(() => { setCast({ narrator: '', cast: {} }); });

  it('finds the worlds with a table of voices, the fairies and the next worlds among them', () => {
    const ids = worlds.map((w) => w.dir);
    for (const id of ['fairy', 'forest', 'sea', 'sweet']) expect(ids).toContain(id);
  });

  it('catches a line of a character said with no speaker, by later or by hintLine, or by another character', () => {
    const emojiOf = (k: string) => (k.startsWith('imbir_') ? '🍪' : undefined);
    // the line of 2026-12-03, before Imbir was named, and the same line named
    const before = linesSaid('sweet/index.ts', "{ ws.flags[INVITED] = true; g.persist(); void g.speech.line('imbir_room', 'hint', 5000); }");
    expect(speakerProblems(before, emojiOf)).toEqual(["sweet/index.ts: line('imbir_room') names no speaker - the line would be the cat's"]);
    expect(speakerProblems(linesSaid('sweet/index.ts', "void g.speech.line('imbir_room', 'hint', 5000, imbir.emoji);"), emojiOf)).toEqual([]);
    expect(speakerProblems(linesSaid('a.ts', "g.speech.line('imbir_x', 'hint', 0, undefined, f(a, [b, c]));"), emojiOf)).toHaveLength(1);
    expect(speakerProblems(linesSaid('a.ts', "g.speech.line('imbir_x', 'hint', 0, '🍫');"), emojiOf)).toEqual(["a.ts: line('imbir_x') is said by '🍫', not by 🍪"]);
    expect(speakerProblems(linesSaid('a.ts', "g.speech.later('imbir_x', 0, { still: () => near(a, b) }); g.speech.hintLine('imbir_y');"), emojiOf)).toHaveLength(2);
    // the cat's own lines and a call with a key that is not written are not a character's
    expect(speakerProblems(linesSaid('a.ts', "g.speech.later('sweet_wake', 0); g.speech.line(key, 'hint');"), emojiOf)).toEqual([]);
    // and the files of the worlds are read: the line itself, as it is now
    expect(worlds.find((w) => w.dir === 'sweet')?.said).toContainEqual({ file: 'sweet/index.ts', call: 'line', key: 'imbir_room', speaker: 'imbir.emoji' });
  });

  for (const w of worlds) {
    describe(w.dir, () => {
      it('its table is its own, and every character of it is in the table with its emoji and has lines of its own', () => {
        expect(w.table.id).toBe(w.dir);
        expect(w.cast.length, 'no FRIENDS found').toBeGreaterThan(0);
        for (const f of w.cast) {
          const id = f.id;
          expect(w.table.cast[id]?.emoji, id).toBe(f.emoji);
          expect(w.own.some((l) => l.emoji === f.emoji), `${id}: no line of its own`).toBe(true);
        }
      });

      it('hands its table of voices in as it loads and takes it back as it is left', () => {
        expect(w.source).toMatch(/\n\s*setCast\(voices\);/);
        expect(w.source).toMatch(/scope\.own\(\(\) => setCast\(\{ narrator: '', cast: \{\} \}\)\)/);
      });

      // where the characters' lines are theirs only, the cat has no clip of them (src/core/voice.ts `clipFor`)
      it.runIf(w.table.only?.includes('own'))('names the speaker of every line of a character it says by its key', () => {
        expect(speakerProblems(w.said, w.emojiOf)).toEqual([]);
      });

      it('each character\'s line has its clip in its voice: none goes to the synthesizer', () => {
        setCast(w.table);
        const back = w.clips ? worldClips(w.dir, w.clips) : () => {};
        try {
          const folder = w.clips ? `${w.dir}/` : '';
          for (const { key, emoji, voice } of w.own) expect(clipFor(key, emoji), key).toBe(`${folder}${key}@${voice}`);
        } finally { back(); }
      });
    });
  }
});
