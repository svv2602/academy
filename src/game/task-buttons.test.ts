// @vitest-environment happy-dom
/**
 * A task open in its frame in the world (src/game/worldtasks/play.ts): the round buttons of walking are not shown - they
 * lay over the row of gears of Mertsal's clock (the audit of 2026-12-23) and nothing they do belongs to a task.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Actor } from './actor';
import type { Game } from './context';
import { createPlayer, type Spot } from './player';
import type { WorldScope } from './scope';
import type { TaskResult } from './taskviews/panel';
import type { WorldTaskShow } from './worldtasks/core';
import { worldTaskPlayer } from './worldtasks/play';

vi.mock('../ui/ui', () => ({ el: ui.el, setAct: (l: string | null) => ui.act.push(l), showClose: () => {}, hideAnswers: () => {} }));
const ui = vi.hoisted(() => {
  const button = () => { const hidden = { on: false }; return { hidden, classList: { toggle: (c: string, on: boolean) => { if (c === 'hidden') hidden.on = on; } } }; };
  return { el: { btnJump: button(), btnBoost: button(), btnDown: button() }, act: [] as (string | null)[] };
});
vi.mock('../core/audio', () => ({ sfx: () => {} }));
vi.mock('./ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));
vi.mock('../ui/welcome', () => ({ catTap: () => {} }));

describe('the buttons while a task stands open', () => {
  it('jump, boost and the action button are gone with it, and back after it: solved or closed by the cross', async () => {
    const model = new THREE.Object3D(), root = new THREE.Group(); root.add(model);
    const hero = new Actor({ root, model, clips: new Map() }), cat = { root: new THREE.Object3D() };
    cat.root.position.set(40, 0, -40);
    const g = { hero, cat, save: { stars: 3 }, groundY: () => 0, ground: {}, camera: new THREE.PerspectiveCamera(), camTask: null, touch: true, cam: { focus: null }, scene: new THREE.Scene(), world: { id: 'w' } } as unknown as Game;
    const player = createPlayer(g), tasks = worldTaskPlayer(g, { own: () => {} } as unknown as WorldScope);
    const spot = { pos: new THREE.Vector3(), r: 9, label: 'talk', on: () => true, run: () => {} } as unknown as Spot;
    const shown = () => { player.prompt(true, [spot]); return [ui.act.at(-1), !ui.el.btnJump.hidden.on, !ui.el.btnBoost.hidden.on]; };
    expect(shown()).toEqual(['talk', true, true]);
    for (const solved of [true, false]) {
      let end: (r: TaskResult) => void = () => {};
      const show = { done: new Promise<TaskResult>((r) => { end = r; }), center: new THREE.Vector3(), facing: 0, extent: { side: 1, depth: 1 } } as unknown as WorldTaskShow;
      const played = tasks.play(show);
      expect(shown()).toEqual([null, false, false]);
      end({ solved, wrong: 0 });
      await played;
      expect(shown()).toEqual(['talk', true, true]);
    }
  });
});
