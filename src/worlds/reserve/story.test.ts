// @vitest-environment happy-dom
/** The cut-scenes of «Заповідник» (WORLD-13, ./story.ts), held to the rules of the first world's (src/game/story.test.ts). */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { storyProblems, type Shot } from '../../game/story';
import { RESERVE_STORIES } from './story';
import { strings } from './strings';

const ROOT = join(__dirname, '..', '..', '..');
/** The world's own files, at their paths in the build under it (tools/vite-worlds.mjs greyWorldFiles). */
const DATA = join(ROOT, 'worlds-data', 'reserve');
/** WORLD-13: a frame with its depth map at most 100 KB, all the frames of a world at most 1 MB. */
const FRAME_MAX = 100 * 1000, WORLD_MAX = 1000 * 1000;
/** The easel's picture lies beside the frames (./collect.ts): no frame of a scene. */
const PICTURE = 'w6_picture.webp';
/**
 * The length of an MP3 clip in seconds, by its frames (an ID3v2 tag before them is skipped): MPEG-1/2/2.5 Layer III,
 * what tools/gen_voice.py writes. A frame that does not parse ends the count.
 */
function mp3Seconds(b: Buffer): number {
  const KBPS = { 1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] };
  const RATE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] } as Record<number, number[]>;
  let at = 0, seconds = 0;
  if (b.toString('latin1', 0, 3) === 'ID3') at = 10 + ((b[6] & 0x7f) << 21 | (b[7] & 0x7f) << 14 | (b[8] & 0x7f) << 7 | (b[9] & 0x7f));
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff || (b[at + 1] & 0xe0) !== 0xe0) break;
    const version = (b[at + 1] >> 3) & 3, layer = (b[at + 1] >> 1) & 3;
    const kbps = (version === 3 ? KBPS[1] : KBPS[2])[b[at + 2] >> 4], rate = RATE[version]?.[(b[at + 2] >> 2) & 3];
    if (layer !== 1 || !kbps || !rate) break;
    const samples = version === 3 ? 1152 : 576, padding = (b[at + 2] >> 1) & 1;
    seconds += samples / rate;
    at += Math.floor((samples / 8) * kbps * 1000 / rate) + padding;
  }
  return seconds;
}
const files = (s: Shot) => [`${s.image}.webp`, `${s.image}_depth.webp`];
const size = (f: string) => statSync(join(DATA, f)).size;
const shots = RESERVE_STORIES.flatMap((s) => s.shots);
/** WORLD-13, the script of a frame: its line at most 12 words, recorded no faster than 2.2 words a second of its clip. */
const LINE_WORDS = 12, LINE_PACE = 2.2;

describe('the cut-scenes of the reserve (WORLD-13)', () => {
  it('the way in and the Feather back, three frames each; their ids the flags of the save', () => {
    expect(RESERVE_STORIES.map((s) => s.id)).toEqual(['story_intro', 'story_feather']);
    for (const s of RESERVE_STORIES) expect(s.shots, s.id).toHaveLength(3);
  });

  it('every frame moves within the rules: its aim in the middle 80 %, no move repeated, each scene ends pulling out', () => {
    expect(storyProblems(RESERVE_STORIES)).toEqual([]);
  });

  it('the five feathers are the player\'s golden lights on two frames, never painted; no other frame has any', () => {
    const lit = Object.fromEntries(shots.map((s) => [s.image.slice('story/reserve/'.length), s.glows?.length ?? 0]));
    expect(lit).toEqual({ w6_intro_1: 0, w6_intro_2: 5, w6_intro_3: 0, w6_back_1: 5, w6_back_2: 0, w6_back_3: 0 });
    for (const s of shots) if (s.glows) expect(s.glowTint, s.image).toBe('gold');
    // no two lights so close that they read as one (a share of the frame's height, its width made the same unit)
    for (const s of shots) for (const [i, a] of (s.glows ?? []).entries()) for (const b of (s.glows ?? []).slice(i + 1)) {
      expect(Math.hypot((a[0] - b[0]) * 960 / 536, a[1] - b[1]), `${s.image}: ${a} and ${b}`).toBeGreaterThan(0.08);
    }
  });

  it('every frame has one line of the cat, spoken, at most 12 words; the titles are not spoken', () => {
    const { uk } = strings.table as Record<'uk', Record<string, string>>;
    const spoken = strings.spoken as Record<string, string>;
    expect(new Set(shots.map((s) => s.line)).size).toBe(shots.length);
    for (const s of shots) {
      expect(uk[s.line], s.line).toBeTruthy();
      expect(uk[s.line], s.line).not.toMatch(/[0-9{}]/);
      expect(uk[s.line].split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length, s.line).toBeLessThanOrEqual(LINE_WORDS);
      expect(spoken[s.line], `${s.line} is not listed for recording`).toBeTruthy();
    }
    for (const s of RESERVE_STORIES) { expect(uk[s.title]).toBeTruthy(); expect(spoken[s.title]).toBeUndefined(); }
  });

  it('no clip of a frame is faster than 2.2 words a second', () => {
    const { uk } = strings.table as Record<'uk', Record<string, string>>;
    for (const s of shots) {
      const words = uk[s.line].split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      expect(words / mp3Seconds(readFileSync(join(DATA, 'voice', 'reserve', `${s.line}.mp3`))), s.line).toBeLessThanOrEqual(LINE_PACE);
    }
  });

  it('the frames are the world\'s own files: story/reserve/, each with its depth map at most 100 KB, all at most 1 MB', () => {
    let total = size(`story/reserve/${PICTURE}`);
    for (const s of shots) {
      expect(s.image.startsWith('story/reserve/'), s.image).toBe(true);
      const w = files(s).reduce((n, f) => n + size(f), 0);
      expect(w, `${s.image}: ${w} bytes with its depth map`).toBeLessThanOrEqual(FRAME_MAX);
      total += w;
    }
    // beside them in the folder: the animals of the trail camera's cards (src/game/reserve-cards.ts), their own limits and test
    expect(readdirSync(join(DATA, 'story', 'reserve')).filter((f) => !f.startsWith('card-')).sort()).toEqual([PICTURE, ...shots.flatMap(files).map((f) => f.slice('story/reserve/'.length))].sort());
    expect(total, `${total} bytes`).toBeLessThanOrEqual(WORLD_MAX);
  });

  it('the frames are 960x536 and their depth maps grey, half as big', async () => {
    for (const s of shots) {
      const f = await sharp(join(DATA, `${s.image}.webp`)).metadata(), d = await sharp(join(DATA, `${s.image}_depth.webp`)).metadata();
      expect([f.format, f.width, f.height], s.image).toEqual(['webp', 960, 536]);
      expect([d.format, d.width, d.height], `${s.image}_depth`).toEqual(['webp', 480, 268]);
    }
  });

  it('every file of a frame and of its depth map has its entry in CREDITS.md, with the terms of a generated picture', () => {
    const credits = readFileSync(join(ROOT, 'CREDITS.md'), 'utf8');
    const missing = shots.flatMap(files).map((f) => f.split('/').pop()!).filter((f) => !credits.includes(`\`${f}\``));
    expect(missing).toEqual([]);
    for (const words of ['Seedream 5.5', 'Magnific', '2026-12-14', 'CC0']) expect(credits).toContain(words);
  });
});
