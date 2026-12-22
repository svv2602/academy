// @vitest-environment happy-dom
/**
 * The trail camera in the world (./camera.ts, WORLD-34) with its window (src/ui/camera-shots.ts): a land picked at the
 * table; the first time its pictures at once, laid out in rows and answered - written to «Порівняння»; after that a
 * later day; closed - nothing written, the pictures wait; a picture does not go into another kind's row; wrong answers
 * are rungs of help (the counts by the rows from the second). The camera stands in its land, out of the yard.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, worldState } from '../../core/save';
import { createRng } from '../../core/rng';
import type { TaskResult } from '../../game/taskviews/panel';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));

const { addStrings } = await import('../../ui/strings');
addStrings((await import('./strings')).strings, false);
const { createCamera, camAt, fullest } = await import('./camera');
const { CAMERA_LANDS } = await import('./camera-rules');
const { cameraView, showShots } = await import('../../ui/camera-shots');
const { LANDS, YARD_R, RADIUS, landOf } = await import('./layout');

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
const click = (sel: string) => { const e = document.querySelector<HTMLElement>(sel); if (!e) throw new Error(`no ${sel}`); e.click(); };

function host() {
  const save = defaultSave();
  save.skills.compare = { level: 3, streak: 0, tasks: 0, first: 0, errors: 0 };
  const ws = worldState(save, 'reserve');
  const g = {
    scene: new THREE.Scene(), save, ws, groundY: () => 0, rng: createRng('camera'), busy: false,
    sparks: { burst: vi.fn() }, praise: vi.fn(() => Promise.resolve()),
    speech: { caption: vi.fn(), line: vi.fn(() => Promise.resolve()), shown: null },
    task: (open: () => Promise<TaskResult>) => open(), persist: vi.fn(),
  };
  return { g, ws };
}
const solveAll = async () => { for (let i = 0; i < 20 && cameraView.open; i++) { cameraView.step(); await flush(); } };

/** One game with the camera on the day of the clock: every word said, two pictures put to rows of another kind, two wrong answers. */
const words = async () => {
  const { g, ws } = host(), c = createCamera(g as never, ws);
  const said = () => g.speech.line.mock.calls.map((a: unknown[]) => a[0]);
  c.spot.run(); await flush();
  expect(said()).toEqual(['burmylo_cam_set']);
  click('#camLand_forest'); await flush();
  expect(said()).toContain('burmylo_cam_ready');
  // a picture to another kind's row, twice: the cat's word of the rows once
  const rows = [...document.querySelectorAll<HTMLElement>('[id^="camRow"]')];
  const shot = document.querySelector<HTMLElement>('#camShots .cs-shot')!, others = rows.filter((r) => r.dataset.kind !== shot.dataset.kind);
  expect(others).toHaveLength(2);
  shot.click();
  for (const r of others) { r.click(); expect(shot.isConnected, 'the picture stays: the row is another kind\'s').toBe(true); }
  expect(said().filter((x) => x === 'reserve_cam_hint_1')).toHaveLength(1);
  while (cameraView.stage === 'sort') cameraView.step();
  await flush();
  expect(said()).toContain('burmylo_cam_most');
  // wrong answers: the longest row first, then the shared rung
  const counts = rows.map((r) => r.querySelectorAll('.cs-in').length), most = counts.indexOf(Math.max(...counts));
  const wrongs = [...document.querySelectorAll<HTMLElement>('[id^="camPick"]')].filter((b) => b.id !== `camPick${most}`);
  wrongs[0].click(); wrongs[1].click();
  expect(said()).toContain('reserve_cam_hint_2');
  expect(said()).toContain('h2_compare');
  await solveAll();
  expect(said()).toContain('burmylo_cam_done');
  c.dispose();
};

describe('the trail camera in the world', () => {
  it('the first time at once: a land picked, its pictures laid out and answered - «Порівняння»; then a later day', async () => {
    const { g, ws } = host(), c = createCamera(g as never, ws);
    c.spot.run(); await flush();
    click('#camLand_forest'); await flush();
    expect(cameraView.open).toBe(true);
    expect(cameraView.stage).toBe('sort');
    const n = document.querySelectorAll('#camShots .cs-shot').length;
    expect(n).toBeGreaterThanOrEqual(6); expect(n).toBeLessThanOrEqual(10);
    await solveAll();
    expect(cameraView.open).toBe(false);
    expect(g.save.skills.compare!.tasks).toBe(1);
    expect(c.debug.state()).toMatchObject({ land: 'forest', phase: 'seen' });
    expect(g.scene.getObjectByName('reserve-camera')!.visible).toBe(false);
    // again: another land - now its pictures wait for a later day
    c.spot.run(); await flush();
    click('#camLand_steppe'); await flush();
    expect(cameraView.open).toBe(false);
    expect(c.debug.state()).toMatchObject({ land: 'steppe', phase: 'set' });
    expect(g.scene.getObjectByName('reserve-camera')!.visible).toBe(true);
    expect(landOf(g.scene.getObjectByName('reserve-camera')!.position.x, g.scene.getObjectByName('reserve-camera')!.position.z)).toBe('steppe');
    c.spot.run(); await flush();
    expect(cameraView.open).toBe(false);          // the same day: still taking pictures
    c.debug.nextDay();
    expect(c.debug.state()).toMatchObject({ land: 'steppe', phase: 'ready' });
    // closed: nothing written, the pictures wait
    c.spot.run(); await flush();
    expect(cameraView.open).toBe(true);
    click('#camShotsClose'); await flush();
    expect(g.save.skills.compare!.tasks).toBe(1);
    expect(c.debug.state()).toMatchObject({ phase: 'ready' });
    c.spot.run(); await flush();
    await solveAll();
    expect(g.save.skills.compare!.tasks).toBe(2);
    c.dispose();
  });

  it('its words: Burmylo asks, says the pictures are ready, asks the question, is glad; the cat hints at a picture to another row and at wrong answers', async () => {
    // the pictures are drawn by the day (`camera:<land>:<day>`), so the words are tried on twelve days in a row (sixty were,
    // by hand): read off the clock of the machine, the deal of 2026-12-23 failed the test on every commit of that day
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      for (let k = 0; k < 12; k++) {
        vi.setSystemTime(new Date(2026, 11, 18 + k, 12));
        await words();
      }
    } finally { vi.useRealTimers(); }
  });

  it('✕ on the card of the lands: nothing set', async () => {
    const { g, ws } = host(), c = createCamera(g as never, ws);
    c.spot.run(); await flush();
    click('#camLandsClose'); await flush();
    expect(c.debug.state()).toBeNull();
    expect(ws.marks?.camera).toBeUndefined();
    c.dispose();
  });

  it('stands inside its land, out of the yard and inside the reserve', () => {
    for (const l of CAMERA_LANDS) {
      const p = camAt(l), d = Math.hypot(p.x, p.z);
      expect(d).toBeGreaterThan(YARD_R + 2);
      expect(d).toBeLessThan(RADIUS);
      expect(Math.hypot(p.x - LANDS[l].x, p.z - LANDS[l].z)).toBeLessThan(LANDS[l].r);
    }
  });
});

describe('the window of the pictures', () => {
  it('a picture goes only into its own row; wrong answers: the counts from the second, the right one pulses from the third', async () => {
    const spec = fullest();
    expect(spec.row).toHaveLength(10);
    expect(Math.max(...spec.counts)).toBe(8);
    const wrong = vi.fn();
    const res = showShots(spec, { sort: 'sort', ask: 'ask' }, { wrong });
    const first = document.querySelector<HTMLElement>('#camShot0')!, k = first.dataset.kind!;
    const other = spec.kinds.findIndex((x) => x !== k), own = spec.kinds.indexOf(k);
    first.click(); click(`#camRow${other}`);
    expect(first.isConnected).toBe(true);
    click(`#camRow${own}`);
    expect(first.isConnected).toBe(false);
    expect(document.querySelectorAll(`#camRow${own} .cs-in`)).toHaveLength(1);
    while (cameraView.stage === 'sort') cameraView.step();
    for (const i of spec.kinds.keys()) expect(document.querySelectorAll(`#camRow${i} .cs-in`)).toHaveLength(spec.counts[i]);
    const wrongs = spec.kinds.filter((x) => x !== spec.answer);
    click(`#camPick${spec.kinds.indexOf(wrongs[0])}`);
    expect(wrong).toHaveBeenCalledWith(1);
    expect(document.querySelector('.cs-card')!.classList.contains('cs-counted')).toBe(false);
    click(`#camPick${spec.kinds.indexOf(wrongs[1])}`);
    expect(document.querySelector('.cs-card')!.classList.contains('cs-counted')).toBe(true);
    click(`#camPick${spec.kinds.indexOf(spec.answer)}`);
    expect(await res).toEqual({ solved: true, wrong: 2, helped: true });
    expect(cameraView.open).toBe(false);
  });
});
