// @vitest-environment happy-dom
/** The cut-scenes of the Sky Islands (WORLD-13, ./story.ts), held to the rules of the first world's (src/game/story.test.ts). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { storyProblems, type Shot } from '../../game/story';
import { SKY_STORIES } from './story';
import { strings } from './strings';

const ROOT = join(__dirname, '..', '..', '..');
/** The world's own files, at their paths in the build under it (tools/vite-worlds.mjs greyWorldFiles). */
const DATA = join(ROOT, 'worlds-data', 'sky');
/** WORLD-13: a frame with its depth map at most 100 KB, all the frames of a world at most 1 MB. */
const FRAME_MAX = 100 * 1000, WORLD_MAX = 1000 * 1000;
const files = (s: Shot) => [`${s.image}.webp`, `${s.image}_depth.webp`];
const size = (f: string) => statSync(join(DATA, f)).size;
const intro = SKY_STORIES.find((s) => s.id === 'story_intro')!, star = SKY_STORIES.find((s) => s.id === 'story_star')!;
const shots = SKY_STORIES.flatMap((s) => s.shots);
/** The new heroine's frames (StoryDef.hers), and every frame of both. */
const hers = SKY_STORIES.flatMap((s) => s.hers ?? []), every = [...shots, ...hers];
/** WORLD-13, the script of a frame: its line at most 12 words. */
const LINE_WORDS = 12;

describe('the cut-scenes of the Sky Islands (WORLD-13)', () => {
  it('the way in and the Star restored, three frames each; their ids the flags of the save', () => {
    expect(SKY_STORIES.map((s) => s.id)).toEqual(['story_intro', 'story_star']);
    expect(intro.shots).toHaveLength(3);
    expect(star.shots).toHaveLength(3);
  });

  it('every frame moves within the rules: its aim in the middle 80 %, no move repeated, each scene ends pulling out', () => {
    expect(storyProblems(SKY_STORIES)).toEqual([]);
  });

  it('the five rays are the player\'s golden lights on two frames, never painted; no other frame has any', () => {
    // the storyboard of 2026-11-26: the rays scattered over the observatory (w5_intro_3), their trails meeting (w5_back_1)
    const lit = Object.fromEntries(shots.map((s) => [s.image.slice('story/sky/'.length), s.glows?.length ?? 0]));
    expect(lit).toEqual({ w5_intro_1: 0, w5_intro_2: 0, w5_intro_3: 5, w5_back_1: 5, w5_back_2: 0, w5_back_3: 0 });
    // the new heroine's frames paint the five rays where the story shows them, but for the rays scattered over the observatory
    expect(Object.fromEntries(hers.map((s) => [s.image.slice('story/sky/'.length), s.glows?.length ?? 0])))
      .toEqual({ w5_intro_1_new: 0, w5_intro_2_new: 0, w5_intro_3_new: 5, w5_back_1_new: 0, w5_back_2_new: 0, w5_back_3_new: 0 });
    for (const s of every) if (s.glows) expect(s.glowTint, s.image).toBe('gold');
    // no two lights so close that they read as one (a share of the frame's height, its width made the same unit)
    for (const s of every) for (const [i, a] of (s.glows ?? []).entries()) for (const b of (s.glows ?? []).slice(i + 1)) {
      expect(Math.hypot((a[0] - b[0]) * 960 / 536, a[1] - b[1]), `${s.image}: ${a} and ${b}`).toBeGreaterThan(0.08);
    }
  });

  it('every frame has one line of the cat, spoken, at most 12 words; the titles are not spoken', () => {
    const { uk } = strings.table as Record<'uk', Record<string, string>>;
    const spoken = strings.spoken as Record<string, string>;
    expect(new Set(shots.map((s) => s.line)).size).toBe(shots.length);
    for (const s of shots) {
      for (const text of [uk[s.line]]) {
        expect(text, s.line).toBeTruthy();
        expect(text, s.line).not.toMatch(/[0-9{}]/);
        expect(text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length, s.line).toBeLessThanOrEqual(LINE_WORDS);
      }
      expect(spoken[s.line], `${s.line} is not listed for recording`).toBeTruthy();
    }
    for (const s of SKY_STORIES) { expect(uk[s.title]).toBeTruthy(); expect(spoken[s.title]).toBeUndefined(); }
  });

  it('the frames are the world\'s own files: story/sky/, each with its depth map at most 100 KB, all at most 1 MB', () => {
    let total = 0;
    for (const s of every) {
      expect(s.image.startsWith('story/sky/'), s.image).toBe(true);
      const w = files(s).reduce((n, f) => n + size(f), 0);
      expect(w, `${s.image}: ${w} bytes with its depth map`).toBeLessThanOrEqual(FRAME_MAX);
      total += w;
    }
    // every file of the world's story folder is a frame of these scenes or its map
    const dir = join(DATA, 'story', 'sky');
    expect(readdirSync(dir).sort()).toEqual(every.flatMap(files).map((f) => f.slice('story/sky/'.length)).sort());
    expect(total, `${total} bytes`).toBeLessThanOrEqual(WORLD_MAX);
  });

  it('the frames are 960x536 and their depth maps grey, half as big', async () => {
    for (const s of every) {
      const f = await sharp(join(DATA, `${s.image}.webp`)).metadata(), d = await sharp(join(DATA, `${s.image}_depth.webp`)).metadata();
      expect([f.format, f.width, f.height], s.image).toEqual(['webp', 960, 536]);
      expect([d.format, d.width, d.height], `${s.image}_depth`).toEqual(['webp', 480, 268]);
    }
  });

  it('every file of a frame and of its depth map has its entry in CREDITS.md, with the terms of a generated picture', () => {
    const credits = readFileSync(join(ROOT, 'CREDITS.md'), 'utf8');
    const missing = every.flatMap(files).map((f) => f.split('/').pop()!).filter((f) => !credits.includes(`\`${f}\``));
    expect(missing).toEqual([]);
    for (const words of ['google/gemini-3-pro-image', 'OpenRouter', '2026-11-26', 'CC0', 'accepted by']) expect(credits).toContain(words);
    for (const words of ['Seedream 5.5', 'Magnific', '2026-12-12']) expect(credits).toContain(words);
  });

  it('the new heroine has her own frame for every frame, `_new` beside it, with the same line', () => {
    for (const s of SKY_STORIES) {
      expect(s.hers?.map((f) => f.image), s.id).toEqual(s.shots.map((f) => `${f.image}_new`));
      expect(s.hers?.map((f) => f.line), s.id).toEqual(s.shots.map((f) => f.line));
    }
  });
});
