import * as THREE from 'three';
// @vitest-environment happy-dom
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import { createWorldScope } from './scope';
import { describe, expect, it, vi } from 'vitest';
import { FAIRY_STORIES } from '../worlds/fairy/story';
import { strings } from '../worlds/fairy/strings';
import type { Game } from './context';
import {
  AFTER_LINE, NEAR_HOLD, holdNear, GLOW_PULSE, GLOW_TINTS, GLOWS_MAX, LINE_DELAY, PAN_MAX, PARALLAX_MAX, SAFE, ZOOM, fitOf, glowPulse, moveKind, passSeconds, playStory, poseAt, seenStories,
  setStories, storyOf, storyProblems, type Shot, type StoryDef,
} from './story';

// The overlay and the controls the scene hides, in the page before src/ui/ui.ts looks them up at import.
vi.hoisted(() => {
  for (const id of ['joy', 'btnJump', 'btnDown', 'btnAct']) document.body.appendChild(document.createElement('div')).id = id;
  const root = document.body.appendChild(document.createElement('div'));
  root.id = 'story'; root.className = 'hidden';
  root.appendChild(document.createElement('p')).id = 'storySub';
  root.appendChild(document.createElement('button')).id = 'storySkip';
});

const ROOT = join(__dirname, '..', '..');
const PUBLIC = join(ROOT, 'public');
/** WORLD-13: a frame with its depth map at most 100 KB, all the frames of a world at most 1 MB. */
const FRAME_MAX = 100 * 1000, WORLD_MAX = 1000 * 1000;
const files = (s: Shot) => [`${s.image}.webp`, `${s.image}_depth.webp`];
const size = (f: string) => statSync(join(PUBLIC, f)).size;
const intro = FAIRY_STORIES.find((s) => s.id === 'story_intro')!, crystal = FAIRY_STORIES.find((s) => s.id === 'story_crystal')!;
const shots = FAIRY_STORIES.flatMap((s) => s.shots);
/** WORLD-13, the script of a frame: its line at most 12 words, recorded no faster than 2.2 words a second of its clip. */
const LINE_WORDS = 12, LINE_PACE = 2.2;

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

describe('the cut-scenes of the first world (WORLD-13)', () => {
  it('an introduction of 4-6 frames and a return of the crystal of 2-3, their ids the flags of the save', () => {
    expect(FAIRY_STORIES.map((s) => s.id)).toEqual(['story_intro', 'story_crystal']);
    expect(intro.shots.length).toBeGreaterThanOrEqual(4);
    expect(intro.shots.length).toBeLessThanOrEqual(6);
    expect(crystal.shots.length).toBeGreaterThanOrEqual(2);
    expect(crystal.shots.length).toBeLessThanOrEqual(3);
  });

  it('every frame moves within the rules: its aim in the middle 80 %, no move repeated, each scene ends pulling out', () => {
    expect(storyProblems(FAIRY_STORIES)).toEqual([]);
  });

  it('every frame has one line of the cat, spoken, with no digit, name or placeholder', () => {
    const { uk } = strings.table as Record<'uk', Record<string, string>>;
    const spoken = strings.spoken as Record<string, string>;
    expect(new Set(shots.map((s) => s.line)).size).toBe(shots.length);
    for (const s of shots) {
      for (const text of [uk[s.line]]) {
        expect(text, s.line).toBeTruthy();
        expect(text, s.line).not.toMatch(/[0-9{}]/);
      }
      expect(spoken[s.line], `${s.line} is not listed for recording`).toBeTruthy();
    }
    for (const s of FAIRY_STORIES) { expect(uk[s.title]).toBeTruthy(); expect(spoken[s.title]).toBeUndefined(); }
  });

  it('a frame with its depth map weighs at most 100 KB, all the frames of the world at most 1 MB', () => {
    let total = 0;
    for (const s of shots) {
      const w = files(s).reduce((n, f) => n + size(f), 0);
      expect(w, `${s.image}: ${w} bytes with its depth map`).toBeLessThanOrEqual(FRAME_MAX);
      total += w;
    }
    // every file of public/story/ is the world's (the first world's frames are its whole folder)
    const all = readdirSync(join(PUBLIC, 'story')).filter((f) => statSync(join(PUBLIC, 'story', f)).isFile());
    expect(all.sort()).toEqual(shots.flatMap(files).map((f) => f.slice('story/'.length)).sort());
    expect(total, `${total} bytes`).toBeLessThanOrEqual(WORLD_MAX);
  });

  it('the frames are 960x536 and their depth maps grey, half as big', async () => {
    for (const s of shots) {
      const f = await sharp(join(PUBLIC, `${s.image}.webp`)).metadata(), d = await sharp(join(PUBLIC, `${s.image}_depth.webp`)).metadata();
      expect([f.format, f.width, f.height], s.image).toEqual(['webp', 960, 536]);
      expect([d.format, d.width, d.height], `${s.image}_depth`).toEqual(['webp', 480, 268]);
    }
  });

  it('the line of a frame: at most 12 words, recorded no faster than 2.2 words a second of its clip', () => {
    const { uk } = strings.table as Record<'uk', Record<string, string>>;
    const left: string[] = [];
    for (const s of shots) {
      const words = uk[s.line].split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      const seconds = mp3Seconds(readFileSync(join(PUBLIC, 'voice', `${s.line}.mp3`)));
      if (words > LINE_WORDS) left.push(`${s.line}: ${words} words`);
      if (words / seconds > LINE_PACE) left.push(`${s.line}: ${(words / seconds).toFixed(2)} words a second (${words} in ${seconds.toFixed(2)} s)`);
    }
    expect(left).toEqual([]);
  });

  it('the length of a clip is read from its frames', () => {
    // frames of MPEG-1 Layer III at 32 kbit/s and 44.1 kHz: 1152 samples, 104 bytes each; an ID3v2 tag before them is skipped
    const header = Buffer.from([0xff, 0xfb, 0x10, 0x00]);   // MPEG-1 L3, 32 kbit/s, 44.1 kHz, no padding
    const frame = Buffer.concat([header, Buffer.alloc(104 - 4)]);
    const n = Math.round(44100 / 1152);
    expect(mp3Seconds(Buffer.concat(Array.from({ length: n }, () => frame)))).toBeCloseTo((n * 1152) / 44100, 6);
    const tagged = Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 10]), Buffer.alloc(10), frame]);
    expect(mp3Seconds(tagged)).toBeCloseTo(1152 / 44100, 6);
  });

  it('every file of a frame and of its depth map has its entry in CREDITS.md', () => {
    const credits = readFileSync(join(ROOT, 'CREDITS.md'), 'utf8');
    const missing = shots.flatMap(files).map((f) => f.split('/').pop()!).filter((f) => !credits.includes(`\`${f}\``));
    expect(missing).toEqual([]);
    // the terms of a generated picture (CLAUDE.md, decision Q13): the model, the service, the date, CC0, accepted
    for (const words of ['google/gemini-3-pro-image', 'OpenRouter', '2026-11-15', 'CC0', 'accepted by the customer']) expect(credits).toContain(words);
  });
});

describe('the pass of a frame', () => {
  const shot: Shot = { image: 'x', line: 'story_intro_1', aim: [0.3, 0.6], zoom: 'in', pan: [0.03, 0], depth: 0.1, seconds: 7 };

  it('zooms from 1.04 to 1.10 (a pull out the other way), speeding up and slowing down, the aim at rest', () => {
    expect(poseAt(shot, 0, false).zoom).toBeCloseTo(ZOOM.from);
    expect(poseAt(shot, 1, false).zoom).toBeCloseTo(ZOOM.to);
    expect(poseAt({ ...shot, zoom: 'out' }, 0, false).zoom).toBeCloseTo(ZOOM.to);
    expect(poseAt({ ...shot, zoom: 'out' }, 1, false).zoom).toBeCloseTo(ZOOM.from);
    // one smooth move: slow at both ends, never back
    const z = (u: number) => poseAt(shot, u, false).zoom;
    expect(z(0.01) - z(0)).toBeLessThan((z(0.51) - z(0.5)) / 10);
    expect(z(1) - z(0.99)).toBeLessThan((z(0.51) - z(0.5)) / 10);
    for (let u = 0; u < 1; u += 0.05) expect(z(u + 0.05)).toBeGreaterThanOrEqual(z(u));
    for (let u = 0; u <= 1; u += 0.1) {
      expect(poseAt(shot, u, false).aim).toEqual([0.3, 0.4]);
      expect(poseAt(shot, u, false).zoom).toBeLessThanOrEqual(ZOOM.to + 1e-9);
    }
    // before and after the pass it stands still
    expect(poseAt(shot, 2, false)).toEqual(poseAt(shot, 1, false));
  });

  it('moves sideways by at most its pan over the whole pass, with a parallax up to its depth', () => {
    const a = poseAt(shot, 0, false), b = poseAt(shot, 1, false);
    expect(Math.abs(b.pan[0] - a.pan[0])).toBeCloseTo(0.03);
    expect(Math.abs(b.pan[0] - a.pan[0])).toBeLessThanOrEqual(PAN_MAX + 1e-9);
    expect(a.k).toBe(0);
    expect(b.k).toBeCloseTo(0.1);
    // a pull out starts near and ends flat
    expect(poseAt({ ...shot, zoom: 'out' }, 0, false).k).toBeCloseTo(0.1);
    expect(poseAt({ ...shot, zoom: 'out' }, 1, false).k).toBe(0);
  });

  it('flat (its 2.5D broken): the same zoom round the same aim, without depth or sideways move', () => {
    for (const u of [0, 0.3, 0.7, 1]) {
      const d = poseAt(shot, u, false), f = poseAt(shot, u, true);
      expect(f.zoom).toBe(d.zoom);
      expect(f.aim).toEqual(d.aim);
      expect(f.k).toBe(0);
      expect(f.pan).toEqual([0, 0]);
    }
  });

  it('lasts its seconds, and at least the line (from 0.3 s on) and one second more', () => {
    expect(LINE_DELAY).toBeCloseTo(0.3);
    expect(AFTER_LINE).toBe(1);
    expect(passSeconds(shot, null)).toBe(7);
    expect(passSeconds(shot, 4)).toBe(7);
    expect(passSeconds(shot, 6.2)).toBeCloseTo(6.2 + 0.3 + 1);
  });

  it('covers a window held sideways and shows the whole frame in an upright one', () => {
    // a phone sideways (832x384) is wider than the frame: its top and bottom are cut
    const [x, y] = fitOf(832, 384);
    expect(x).toBe(1);
    expect(y).toBeLessThan(1);
    expect(1 - y).toBeLessThan(2 * SAFE.top + 0.05);
    // a computer (1280x720) is about as wide: it shows nearly all of it
    expect(fitOf(1280, 720)[1]).toBeGreaterThan(0.99);
    // upright: the whole width, bands above and below (a share over 1)
    expect(fitOf(390, 844)).toEqual([1, (960 / 536) / (390 / 844)]);
  });
});

describe('what is wrong with a scene', () => {
  const ok: Shot = { image: 'x', line: 'story_intro_1', aim: [0.5, 0.5], zoom: 'in', pan: [0.02, 0], depth: 0.05, seconds: 7 };
  const scene = (...s: Shot[]): StoryDef[] => [{ id: 'story_test', icon: '?', title: 'story_intro', shots: s }];
  const out: Shot = { ...ok, zoom: 'out', pan: [0, 0.01] };

  it('is reported: an aim out of the middle, a move or a parallax too big, a move repeated, no pull out at the end', () => {
    expect(storyProblems(scene(ok, out))).toEqual([]);
    expect(storyProblems(scene({ ...ok, aim: [0.5, 0.05] }, out))[0]).toMatch(/middle 80 %/);
    expect(storyProblems(scene({ ...ok, aim: [0.5, 0.95] }, out))[0]).toMatch(/middle 80 %/);
    expect(storyProblems(scene({ ...ok, pan: [0.031, 0] }, out))[0]).toMatch(/move of/);
    expect(storyProblems(scene({ ...ok, pan: [0, -0.04] }, out))[0]).toMatch(/move of/);
    expect(storyProblems(scene({ ...ok, depth: PARALLAX_MAX + 0.01 }, out))[0]).toMatch(/parallax/);
    expect(storyProblems(scene(ok, { ...ok }, out))[0]).toMatch(/same move/);
    expect(storyProblems(scene(ok, { ...ok, zoom: 'in', pan: [0, 0.01] }))[0]).toMatch(/does not pull out/);
    expect(storyProblems(scene({ ...ok, seconds: 2 }, out))[0]).toMatch(/too short/);
  });

  it('is reported: more lights over a frame than GLOWS_MAX, a light outside the frame or its middle 80 %', () => {
    const five = [[0.2, 0.3], [0.35, 0.3], [0.5, 0.2], [0.65, 0.3], [0.8, 0.3]] as const;
    expect(storyProblems(scene({ ...ok, glows: five }, out))).toEqual([]);
    expect(storyProblems(scene({ ...ok, glows: [...five, [0.5, 0.5]] }, out))[0]).toMatch(/6 lights, more than 5/);
    expect(storyProblems(scene({ ...ok, glows: [[0.5, 0.05]] }, out))[0]).toMatch(/light at 0.5, 0.05/);
    // inside the middle 80 % of the frame, but zoomed by 1.1 away from the aim it is not
    expect(storyProblems(scene({ ...ok, aim: [0.5, 0.45], glows: [[0.5, 0.12]] }, out))[0]).toMatch(/light at 0.5, 0.12 outside .* \(at the zoom 1.1\)/);
    expect(storyProblems(scene({ ...ok, aim: [0.5, 0.45], glows: [[0.5, 0.15]] }, out))).toEqual([]);
    expect(storyProblems(scene({ ...ok, glows: [[1.2, 0.5]] }, out))[0]).toMatch(/light at 1.2, 0.5/);
    // a colour of the lights only with lights (GLOW_TINTS): the Sky Islands' golden rays
    expect(storyProblems(scene({ ...ok, glows: five, glowTint: 'gold' }, out))).toEqual([]);
    expect(storyProblems(scene({ ...ok, glowTint: 'gold' }, out))[0]).toMatch(/a colour of lights \(gold\) with no light/);
    // the rubies of the Sweet Land keep the colours they were accepted in; the gold is warm, its core near white
    expect(GLOW_TINTS.ruby).toMatchObject({ halo: [0.9, 0.15, 0.2], body: [0.85, 0.03, 0.08], core: [1.0, 0.8, 0.75] });
    const [r, g, b] = GLOW_TINTS.gold.body;
    expect(r >= g && g > b).toBe(true);
    expect(Math.min(...GLOW_TINTS.gold.core)).toBeGreaterThan(0.85);
    expect(GLOWS_MAX).toBe(5);
  });

  it('the lights pulse, and stand still when the player asked for less motion (prefers-reduced-motion)', () => {
    const was = window.matchMedia;
    try {
      window.matchMedia = ((q: string) => ({ matches: q === '(prefers-reduced-motion: reduce)' })) as unknown as typeof window.matchMedia;
      expect(glowPulse()).toBe(0);
      window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia;
      expect(glowPulse()).toBe(GLOW_PULSE);
      expect(GLOW_PULSE).toBeGreaterThan(0);
    } finally { window.matchMedia = was; }
  });

  it('tells the moves apart by zoom and direction', () => {
    expect(moveKind(ok)).toBe('in right');
    expect(moveKind({ ...ok, pan: [-0.02, 0] })).toBe('in left');
    expect(moveKind({ ...ok, pan: [0, 0.02] })).toBe('in down');
    expect(moveKind({ ...ok, pan: [0, 0] })).toBe('in');
    expect(moveKind(out)).toBe('out down');
  });
});

describe('a scene is shown once, marked by its flag, and again from the book', () => {
  const game = () => {
    const ws = { quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null };
    const g = { busy: false, auto: null, ws, persist: vi.fn(), speech: { caption: vi.fn() } } as unknown as Game;
    const scope = createWorldScope(new THREE.Scene());
    return { g, ws, scope, player: setStories(g, FAIRY_STORIES, scope) };
  };

  it('a world left in the middle of a scene ends it: the heroine is let go, the overlay hidden, the world has no scenes', async () => {
    const { g, scope, player } = game();
    const shown = playStory(g, 'story_intro');
    expect(player.active).toBe(true);
    scope.dispose();
    expect(await shown).toBe(true);
    expect(player.active).toBe(false);
    expect(g.busy).toBe(false);
    expect(document.getElementById('story')!.classList.contains('hidden')).toBe(true);
    expect(storyOf(g)).toBeNull();
  });

  it('a recorded scene marks its flag as it starts and holds the heroine until it is skipped', async () => {
    const { g, ws, player } = game();
    expect(storyOf(g)).toBe(player);
    expect(seenStories(g)).toEqual([]);
    const shown = playStory(g, 'story_intro');
    expect(ws.flags.story_intro).toBe(true);
    expect(g.persist).toHaveBeenCalled();
    expect(player.active).toBe(true);
    expect(player.id).toBe('story_intro');
    expect(g.busy).toBe(true);
    expect(document.getElementById('story')!.classList.contains('hidden')).toBe(false);
    expect(document.getElementById('joy')!.classList.contains('hidden')).toBe(true);
    // a second scene is refused while one runs
    expect(await playStory(g, 'story_crystal', { record: false })).toBe(false);
    player.skip();
    expect(await shown).toBe(true);
    expect(player.active).toBe(false);
    expect(g.busy).toBe(false);
    expect(document.getElementById('story')!.classList.contains('hidden')).toBe(true);
    expect(document.getElementById('joy')!.classList.contains('hidden')).toBe(false);
    expect(seenStories(g).map((s) => s.id)).toEqual(['story_intro']);
  });

  it('a seen scene is not shown again by itself; from the book it is, and nothing is recorded', async () => {
    const { g, ws, player } = game();
    ws.flags.story_crystal = true;
    expect(await playStory(g, 'story_crystal')).toBe(false);
    expect(player.active).toBe(false);
    const again = playStory(g, 'story_crystal', { record: false });
    expect(player.active).toBe(true);
    player.skip();
    expect(await again).toBe(true);
    expect(ws.flags).toEqual({ story_crystal: true });
    // with record: false a scene not seen is shown and stays unseen
    const once = playStory(g, 'story_intro', { record: false });
    player.skip(); await once;
    expect(ws.flags.story_intro).toBeUndefined();
  });

  it('the new heroine\'s frames are chosen as a scene starts, by the world\'s word; else the frames of before', async () => {
    const s0 = FAIRY_STORIES.find((s) => s.id === 'story_intro')!;
    for (const mine of [true, false]) {
      const ws = { quests: {}, final: false, starsTaken: [], flags: {} as Record<string, boolean>, pos: null };
      const g = { busy: false, auto: null, ws, persist: vi.fn(), speech: { caption: vi.fn() } } as unknown as Game;
      const scope = createWorldScope(new THREE.Scene()), hers = vi.fn(() => mine);
      const player = setStories(g, FAIRY_STORIES, scope, hers);
      expect(hers).not.toHaveBeenCalled();
      // the pictures the player asks for, as it loads every frame of the scene from its start
      const asked: string[] = [];
      vi.stubGlobal('Image', class { onload: (() => void) | null = null; onerror: (() => void) | null = null; set src(v: string) { asked.push(v); } });
      const shown = playStory(g, 'story_intro', { record: false });
      expect(hers).toHaveBeenCalledTimes(1);
      const want = (mine ? s0.hers! : s0.shots).map((f) => f.image);
      expect(asked.filter((u) => u.endsWith('.webp') && !u.endsWith('_depth.webp')).map((u) => u.replace(/^.*?(story\/)/, '$1').replace(/\.webp$/, ''))).toEqual(want);
      player.skip(); await shown; scope.dispose();
      vi.unstubAllGlobals();
    }
  });

  it('the first world\'s frames of the new heroine are the pack\'s files, one for every frame, with its line', () => {
    for (const s of FAIRY_STORIES) {
      expect(s.hers?.map((f) => f.image), s.id).toEqual(s.shots.map((f) => f.image.replace('story/', 'story/prologue/')));
      expect(s.hers?.map((f) => f.line), s.id).toEqual(s.shots.map((f) => f.line));
    }
  });

  it('nothing is shown while the heroine is held by another scene, or for a scene the world has not', async () => {
    const { g, ws, player } = game();
    g.busy = true;
    expect(await playStory(g, 'story_intro')).toBe(false);
    expect(ws.flags.story_intro).toBeUndefined();
    g.busy = false;
    expect(await playStory(g, 'story_none')).toBe(false);
    expect(player.active).toBe(false);
  });
});

describe('holdNear: the near things of a depth map moved whole', () => {
  /** An RGBA map of w x h from a depth function (0..255). */
  const map = (w: number, h: number, d: (x: number, y: number) => number) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; px[i] = px[i + 1] = px[i + 2] = d(x, y); px[i + 3] = 255; }
    return px;
  };
  const at = (px: Uint8ClampedArray, w: number, x: number, y: number) => px[(y * w + x) * 4];

  it('a small near thing lying on the soft slope of the map comes out flat inside: the pass moves it as one piece', () => {
    // a face 17 pixels across (the prologue's frame 8 on its map): the model made it a cone, 120 at its edge, 200 in the middle
    const w = 80, h = 60, cx = 40, cy = 30, R = 8.5;
    const px = map(w, h, (x, y) => { const r = Math.hypot(x - cx, y - cy); return r > R ? 40 : Math.round(200 - (80 * r) / R); });
    const slope = (p: Uint8ClampedArray) => Math.max(...[-4, -2, 0, 2, 4].map((o) => at(p, w, cx + o, cy))) - Math.min(...[-4, -2, 0, 2, 4].map((o) => at(p, w, cx + o, cy)));
    expect(slope(px)).toBeGreaterThan(30);
    holdNear(px, w, h);
    expect(slope(px)).toBeLessThanOrEqual(12);
    // still nearer than what lies behind it, and the far ground far away from it untouched
    expect(at(px, w, cx, cy)).toBeGreaterThan(150);
    expect(at(px, w, 2, 2)).toBe(40);
  });

  it('an even map stays as it is; every channel carries the held depth, alpha untouched', () => {
    const w = 20, h = 10, px = map(w, h, () => 90);
    holdNear(px, w, h);
    for (let i = 0; i < w * h; i++) expect([px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]]).toEqual([90, 90, 90, 255]);
  });

  it('the near side spreads by at most its reach (and the blur): a step moves no farther than 2 x NEAR_HOLD', () => {
    const w = 60, h = 4, px = map(w, h, (x) => (x < 30 ? 255 : 0));
    holdNear(px, w, h);
    expect(at(px, w, 30 + 2 * NEAR_HOLD + 1, 1)).toBe(0);
    expect(at(px, w, 29, 1)).toBe(255);
  });
});
