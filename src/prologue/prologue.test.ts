// @vitest-environment happy-dom
/** The prologue «Ліра» (./story.ts, ./strings-prologue.ts): its frames held to the rules of the scenes of the worlds (WORLD-13). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { storyProblems, type Shot } from '../game/story';
import { PROLOGUE_PARTS, framesOf, partStory, type ProloguePart } from '../game/prologue';
import { FAIRY_STORIES } from '../worlds/fairy/story';
import { voices } from '../worlds/fairy/voices';
import { PROLOGUE, TELLER } from './story';
import { strings } from './strings-prologue';
import CLIPS from './clips.json';

const ROOT = join(__dirname, '..', '..');
const DATA = join(ROOT, 'worlds-data', 'prologue');
/** WORLD-13: a frame with its depth map at most 100 KB, all the frames at most 1 MB. */
const FRAME_MAX = 100 * 1000, ALL_MAX = 1000 * 1000;
/** Every frame of the pack: the prologue's, and the first world's frames of the new heroine (src/worlds/fairy/story.ts `hers`). */
const PACK_FRAMES = [...PROLOGUE.shots, ...FAIRY_STORIES.flatMap((s) => s.hers ?? [])];
const files = (s: Shot) => [`${s.image}.webp`, `${s.image}_depth.webp`];
const size = (f: string) => statSync(join(DATA, f)).size;
const { uk } = strings.table as Record<'uk', Record<string, string>>;
const spoken = strings.spoken as Record<string, string>;
const cast = strings.cast as Record<string, { world: string; who: string }>;

describe('the prologue «Ліра»', () => {
  it('ten frames, its id the flag of the save, its title not spoken', () => {
    expect(PROLOGUE.id).toBe('story_prologue');
    expect(PROLOGUE.shots).toHaveLength(10);
    expect(uk[PROLOGUE.title]).toBeTruthy();
    expect(spoken[PROLOGUE.title]).toBeUndefined();
  });

  it('every frame moves within the rules: its aim in the middle 80 %, no move repeated, it ends pulling out', () => {
    expect(storyProblems([PROLOGUE])).toEqual([]);
  });

  it('its parts for a new game that starts at home, and the book\'s frames 3-9, keep the same rules', () => {
    const parts = (Object.keys(PROLOGUE_PARTS) as ProloguePart[]).map((p) => partStory(PROLOGUE, p));
    expect(parts.map((p) => p.shots.length)).toEqual([2, 3, 2]);
    expect(storyProblems([...parts, framesOf(PROLOGUE, 'story_prologue', [2, 3, 4, 5, 6, 7, 8])])).toEqual([]);
  });

  it('every frame has its own spoken line; the storyteller tells in his voice alone, the cat speaks for himself', () => {
    expect(new Set(PROLOGUE.shots.map((s) => s.line)).size).toBe(PROLOGUE.shots.length);
    for (const s of PROLOGUE.shots) {
      expect(uk[s.line], s.line).toBeTruthy();
      expect(uk[s.line], s.line).not.toMatch(/[0-9{}]/);
      expect(spoken[s.line], s.line).toBeTruthy();
      // a line of the storyteller is in the pack's cast, a line of the cat is not
      expect(s.speaker === TELLER, s.line).toBe(cast[s.line]?.who === 'storyteller');
    }
    expect(voices.cast.storyteller).toMatchObject({ emoji: TELLER, tells: true });
    // the cat calls her by her name, Ліра: «Ліро» in the vocative
    expect(uk.prologue_7.startsWith('Ліро')).toBe(true);
  });

  it('every line has its clip: the storyteller\'s in his voice, the cat\'s as the narrator\'s', () => {
    const want = PROLOGUE.shots.map((s) => (s.speaker === TELLER ? `${s.line}@${voices.cast.storyteller.voice}` : s.line)).sort();
    expect([...CLIPS].sort()).toEqual(want);
  });

  it('its frames are the pack\'s own files: story/prologue/, each with its depth map at most 100 KB, all at most 1 MB', () => {
    let total = 0;
    for (const s of PACK_FRAMES) {
      expect(s.image.startsWith('story/prologue/'), s.image).toBe(true);
      const w = files(s).reduce((n, f) => n + size(f), 0);
      expect(w, `${s.image}: ${w} bytes with its depth map`).toBeLessThanOrEqual(FRAME_MAX);
      total += w;
    }
    const dir = join(DATA, 'story', 'prologue');
    expect(readdirSync(dir).sort()).toEqual(PACK_FRAMES.flatMap(files).map((f) => f.slice('story/prologue/'.length)).sort());
    expect(total, `${total} bytes`).toBeLessThanOrEqual(ALL_MAX);
  });

  it('the frames are 960x536 and their depth maps grey, half as big', async () => {
    for (const s of PACK_FRAMES) {
      const f = await sharp(join(DATA, `${s.image}.webp`)).metadata(), d = await sharp(join(DATA, `${s.image}_depth.webp`)).metadata();
      expect([f.format, f.width, f.height], s.image).toEqual(['webp', 960, 536]);
      expect([d.format, d.width, d.height], `${s.image}_depth`).toEqual(['webp', 480, 268]);
    }
  });

  it('every file of a frame and of its depth map has its entry in CREDITS.md, with the terms of a generated picture', () => {
    const credits = readFileSync(join(ROOT, 'CREDITS.md'), 'utf8');
    const missing = PACK_FRAMES.flatMap(files).map((f) => f.split('/').pop()!).filter((f) => !credits.includes(`\`${f}\``));
    expect(missing).toEqual([]);
    for (const words of ['Seedream 5.5', 'Magnific', 'CC0', '«пролог ок»']) expect(credits).toContain(words);
  });
});
