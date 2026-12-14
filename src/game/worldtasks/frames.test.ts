// @vitest-environment happy-dom
/**
 * Every task in the world in its frame (./core.ts taskFrame), in the four sizes of the walkthrough: each thing to tap is in
 * the picture and big enough for a finger (tools/world-pass.mjs MIN_TAP_PX), the camera's field of view as the game sets
 * it for the screen (src/core/renderer.ts fovFor). The walkthrough of a world plays it in one size only (the parts of
 * tools/worlds.mjs: mobile), so a frame too small upright was seen by nobody: Mertsal's gears, 24 px on a phone held
 * upright (2026-12-03). A new kind of task in the world (an exported show…InWorld) without its row here fails.
 * Closest to the norm (2026-12-05): the stones across the stream (showStonesInWorld) 48.6 px lying (832x384), Mertsal's
 * hands (showHandsInWorld) 48.8 px upright, Tyanuchka's scales 49.1 px and Kakao's house 49.3 px lying - a change of their
 * frame or size is to be measured here first. The mushrooms of the steps and the shells of Pantsyr's lock were exactly 48 and
 * were made bigger then (TAP_ROOM).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createRng } from '../../core/rng';
import { fovFor } from '../../core/renderer';
import type { SpokenKey } from '../../ui/strings';
import { drawBridge } from '../../worlds/sweet/bridge';
import { drawHouse } from '../../worlds/sweet/house';
import { drawWeigh } from '../../worlds/reserve/scales';
import { showLanternsInWorld } from '../../worlds/sea/lanterns';
import { fryThings, generateFry } from '../../worlds/sea/fry';
import { showNumberBubblesInWorld } from '../../worlds/sea/number-bubbles';
import { drawScales } from '../../worlds/sweet/scales';
import { ACORNS_LOOK } from '../../worlds/forest/autumn-request';
import { BERRY_LOOK } from '../../worlds/forest/summer-request';
import { createWorldScope } from '../scope';
import { generate as compare } from '../tasks/compare';
import { generate as order } from '../tasks/order';
import { generate as sortTask, generateTwo } from '../tasks/sort';
import type { TaskHooks } from '../taskviews/panel';
import { generateBridge, showBridgeInWorld } from './bridge';
import { generateGears, generateHands, showGearsInWorld, showHandsInWorld } from './clock';
import { generateFeeding, showFeedingInWorld } from './feeding';
import { generateClouds, showCloudsInWorld } from './clouds';
import { generateRink, showRinkInWorld } from './rink';
import { generateWhose, showWhoseInWorld } from './whose';
import { generateWeigh, showWeighInWorld } from './weigh';
import { taskFrame } from './core';
import { showGladesInWorld } from './glades';
import { generateHalf, showHalfInWorld } from './half-show';
import { generateWreath, showWreathInWorld } from './wreath';
import { generateHouse, showHouseInWorld } from './house';
import { generateLock, showLockInWorld } from './lock';
import { generateScales, showScalesInWorld } from './scales';
import { showSortInWorld } from './sort';
import { generateHarvest, showHarvestInWorld } from './harvest';
import { generateSteps, showStepsInWorld } from './steps';
import { PLAIN_LOOK, generateCompose, showComposeInWorld } from './compose';
import { PLAIN_FLOCK, generateFlock, showFlockInWorld } from './flock';
import { generateKite, showKiteInWorld } from './kite';
import { showStonesInWorld } from './stones';
import { showSnowmanInWorld } from './snowman';
import { generateWinds, showWindsInWorld } from './winds';

/** The four sizes of the walkthrough (tools/shot.mjs). */
const SIZES = { mobile: [832, 384], 'mobile-portrait': [390, 844], desktop: [1280, 720], 'desktop-tall': [1280, 800] } as const;
const MIN_TAP_PX = 48;
/**
 * The room a frame keeps over MIN_TAP_PX. The walkthrough does not measure the frame itself: it measures two seconds of
 * game time into the camera's glide (src/game/camera.ts, damp(3, dt) leaves e^-6, about 0.25 %, of each difference),
 * so a frame of exactly 48 px reads under it. Pantsyr's lock was 48.02 px on 832x384 here and read 47.x in the
 * walkthrough of the gate (2026-12-05). One per cent is about three times what the glide leaves.
 */
const TAP_ROOM = 1.01;
const LEVELS = [1, 2, 3, 4, 5];
/** The kinds whose things keep growing over level 5. */
const MORE_LEVELS: Record<string, readonly number[]> = { showHarvestInWorld: [6, 7, 8] };

const hooks = { prompt() {}, number() {}, good() {}, wrong: () => Promise.resolve(), hint: () => Promise.resolve() } as unknown as TaskHooks;
const scope = () => createWorldScope(new THREE.Scene());
const flat = () => 0;
const HALF_LINES = { prompt: 'x', way: 'x', together: 'x' } as unknown as { prompt: SpokenKey; way: SpokenKey; together: SpokenKey };

/** What the frame reads of a show, and its things to tap. */
interface Framed {
  center: THREE.Vector3; facing: number; extent: { side: number; depth: number };
  targets(): { pos: THREE.Vector3; r?: number | null; lit?: boolean }[];
  /** What is shown and not tapped (the gears' row on the axle): seen, MIN_SHOWN_PX at least. */
  shown?: () => { pos: THREE.Vector3; r: number }[];
}
/** px: a thing shown and not tapped is still seen - its colour and shape told apart (the lead's word of 2026-12-03). */
const MIN_SHOWN_PX = 20;

/** Each kind of task in the world by the name of its show, built at `level` as its world builds it. */
const KINDS: Record<string, (level: number, upright: boolean) => Framed> = {
  showStonesInWorld: (l) => showStonesInWorld(new THREE.Scene(), order(l, createRng(`f-stones-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showHarvestInWorld: (l, upright) => showHarvestInWorld(new THREE.Scene(), generateHarvest(l, createRng(`f-harvest-${l}`), { ask: 'kakao_harvest_ask' as never, tens: 'sweet_harvest_hint_1' as never, together: 'sweet_harvest_hint_2' as never }), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), upright }),
  showSnowmanInWorld: (l) => showSnowmanInWorld(new THREE.Scene(), order(l, createRng(`f-snowman-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showSortInWorld: (l) => showSortInWorld(new THREE.Scene(), sortTask(l, createRng(`f-sort-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showGladesInWorld: (l) => showGladesInWorld(new THREE.Scene(), compare(l, createRng(`f-glades-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showComposeInWorld: (l) => showComposeInWorld(new THREE.Scene(), generateCompose(l, createRng(`f-compose-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), look: PLAIN_LOOK }),
  // the flock: both ways (the spring adds, the autumn takes away), the birds come to their places first
  showFlockInWorld: (l) => { const w = showFlockInWorld(new THREE.Scene(), generateFlock(l % 2 ? 'add' : 'sub', l, createRng(`f-flock-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), look: PLAIN_FLOCK }); for (let t = 0; t <= 20; t += 0.1) w.update(t); return w; },
  showStepsInWorld: (l) => showStepsInWorld(new THREE.Scene(), generateSteps(l, createRng(`f-steps-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showLockInWorld: (l) => showLockInWorld(new THREE.Scene(), generateLock(l, createRng(`f-lock-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showHalfInWorld: (l, upright) => showHalfInWorld(new THREE.Scene(), generateHalf(l, createRng(`f-half-${l}`), HALF_LINES), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), upright }),
  // the wreath of Kupala (./wreath.ts)
  showWreathInWorld: (l, upright) => showWreathInWorld(new THREE.Scene(), generateWreath(l, createRng(`f-wreath-${l}`), HALF_LINES), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), upright }),
  showCloudsInWorld: (l) => showCloudsInWorld(new THREE.Scene(), generateClouds('add', l, createRng(`f-clouds-${l}`)), { x: 0, z: 0, y: 1.5, facing: 0, length: 12 }, hooks,
    { reach: 60, scope: scope(), hero: { root: new THREE.Object3D(), heading: 0 } }),
  showWindsInWorld: (l) => showWindsInWorld(new THREE.Scene(), generateWinds(l, createRng(`f-winds-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope() }),
  showWhoseInWorld: (l) => showWhoseInWorld(new THREE.Scene(), generateWhose(l, 'lis', createRng(`f-whose-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope() }),
  showRinkInWorld: (l, upright) => showRinkInWorld(new THREE.Scene(), generateRink(l, createRng(`f-rink-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope(), upright }),
  // the kite's tail: every level of the pattern (4 - knots of bows, 5 - figures)
  showKiteInWorld: (l, upright) => showKiteInWorld(new THREE.Scene(), generateKite(l, createRng(`f-kite-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope(), upright }),
  showGearsInWorld: (l, upright) => showGearsInWorld(new THREE.Scene(), generateGears(l, createRng(`f-gears-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope(), upright }),
  // the reserve's feeding clock: its three steps by the level's place among them (1-3; levels 4 and 5 as step 3)
  showFeedingInWorld: (l) => showFeedingInWorld(new THREE.Scene(), generateFeeding(Math.min(3, l), createRng(`f-feed-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope() }),
  showHandsInWorld: (l) => showHandsInWorld(new THREE.Scene(), generateHands(l, createRng(`f-hands-${l}`)), { x: 0, z: 0, y: 0, facing: 0 }, hooks, { reach: 60, scope: scope() }),
  showScalesInWorld: (l) => {
    // the scales come to rest first, their weights set out in a row (src/worlds/sweet/scales.test.ts `run`)
    // the drawing is loaded before the show takes its frame, as the Sweet Land does (src/worlds/sweet/scales.ts)
    const spec = generateScales(l, createRng(`f-scales-${l}`)), d = drawScales(new THREE.Scene(), flat);
    d.load(spec);
    const show = showScalesInWorld(spec, d, hooks, { reach: 60, scope: scope() });
    for (let t = 0; t <= 2; t += 1 / 30) d.update(1 / 30, t);
    return show;
  },
  showWeighInWorld: (l) => {
    // Leleka's scales (src/worlds/reserve/scales.ts): loaded before the show takes its frame, come to rest
    const spec = generateWeigh(l, createRng(`f-weigh-${l}`)), d = drawWeigh(new THREE.Scene(), flat);
    d.load(spec);
    const show = showWeighInWorld(spec, d, hooks, { reach: 60, scope: scope() });
    for (let t = 0; t <= 2; t += 1 / 30) d.update(1 / 30, t);
    return show;
  },
  showBridgeInWorld: (l) => { const s = generateBridge(l, createRng(`f-bridge-${l}`)); return showBridgeInWorld(s, drawBridge(new THREE.Scene(), s, [], flat), hooks, { reach: 60, scope: scope(), keep: () => {} }); },
  showLanternsInWorld: (l) => showLanternsInWorld(new THREE.Scene(), order(l, createRng(`f-lanterns-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() }),
  showNumberBubblesInWorld: (l) => {
    const s = generateFry(l, createRng(`f-fry-${l}`));
    return showNumberBubblesInWorld(new THREE.Scene(), s, fryThings(s.schools), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope() });
  },
  showHouseInWorld: (l) => { const s = generateHouse(l, createRng(`f-house-${l}`)); return showHouseInWorld(s, drawHouse(new THREE.Scene(), s, [], flat), hooks, { reach: 60, scope: scope(), keep: () => {} }); },
};
/** The same shows with another look of a world (kind/look): framed at the same levels as their kind. */
const LOOKS: Record<string, (level: number, upright: boolean) => Framed> = {
  // the forest's boxes of acorns (src/worlds/forest/autumn-request.ts): lower than the sheaves, the frame nearer
  'showHarvestInWorld/acorns': (l, upright) => showHarvestInWorld(new THREE.Scene(), generateHarvest(l, createRng(`f-acorns-${l}`), { ask: 'shustrik_acorns_ask' as never, tens: 'forest_acorns_hint_1' as never, together: 'h2_tens' }, ACORNS_LOOK), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), upright, look: ACORNS_LOOK }),
  // the forest's baskets of berries (src/worlds/forest/summer-request.ts)
  // the first world's pysanka (WORLD-31 spring): halves of an egg, wider across the cut than a shell
  'showHalfInWorld/egg': (l, upright) => showHalfInWorld(new THREE.Scene(), generateHalf(l, createRng(`f-egg-${l}`), HALF_LINES), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), upright, look: 'egg' }),
  // the first world's heaps of leaves (WORLD-31 autumn): two features from level 4, as the deer asks
  'showSortInWorld/leaves': (l) => showSortInWorld(new THREE.Scene(), (l >= 4 ? generateTwo : sortTask)(l, createRng(`f-leaves-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), look: 'leaves' }),
  'showComposeInWorld/berries': (l) => showComposeInWorld(new THREE.Scene(), generateCompose(l, createRng(`f-berries-${l}`)), { x: 0, z: 0, facing: 0 }, hooks, { groundY: flat, reach: 60, scope: scope(), look: BERRY_LOOK }),
};
/** Shows of a test world, not played by a child: the probe world's tally (src/worlds/probe). */
const NOT_A_CHILDS = ['showTallyInWorld'];

/** The size on the screen of each thing to tap of `show`, px across, and whether it is in the picture. */
function measure(show: Framed, w: number, h: number) {
  const cam = new THREE.PerspectiveCamera(fovFor(w / h), w / h, 0.3, 600);
  const { cam: c } = taskFrame(show, cam);
  cam.position.set(c.target.x + Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist);
  cam.lookAt(c.target); cam.updateMatrixWorld();
  const px = (p: THREE.Vector3) => { const q = p.clone().project(cam); return new THREE.Vector2(q.x * w / 2, q.y * h / 2); };
  const inside = (p: THREE.Vector3) => { const q = p.clone().project(cam); return Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1 && q.z < 1; };
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  // a thing whose kind gives no size (`r`) is not measured, as the walkthrough does (tools/world-pass.mjs MIN_TAP_PX)
  const across = (p: THREE.Vector3, r: number) => 2 * px(p).distanceTo(px(p.clone().addScaledVector(right, r)));
  return {
    taps: show.targets().map((t) => ({ px: t.r === undefined || t.r === null ? null : across(t.pos, t.r), inside: inside(t.pos) })),
    shown: (show.shown?.() ?? []).map((t) => ({ px: across(t.pos, t.r), inside: inside(t.pos), top: (1 - t.pos.clone().project(cam).y) / 2 * h })),
  };
}

/** Every exported show…InWorld of the sources (src/game/worldtasks, src/worlds), by name. */
function showsInSources(): string[] {
  const root = join(__dirname, '../..'), out: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.ts$/.test(f) && !/\.test\.ts$/.test(f)) for (const m of readFileSync(p, 'utf8').matchAll(/^export function (show\w*InWorld)\(/gm)) out.push(m[1]);
    }
  };
  walk(join(root, 'game/worldtasks')); walk(join(root, 'worlds'));
  return [...new Set(out)].sort();
}

describe('every task in the world in its frame, in the four sizes', () => {
  it('every kind of the sources has its row here', () => {
    expect(showsInSources().filter((n) => !NOT_A_CHILDS.includes(n))).toEqual(Object.keys(KINDS).sort());
  });

  // the kite of «Хвіст змія» (./kite.ts) beside its tail, lying: its top clear of the bar under the stars (the lead's word
  // of 2026-12-13: a gap, not a touch - the bar ends at about a fifth of the height on a phone held sideways)
  it('the kite of the tail under the bar of the stars, lying: its top a quarter of the height under the top at least', () => {
    const bad: string[] = [];
    for (const level of LEVELS) {
      for (const [size, [w, h]] of Object.entries(SIZES)) {
        if (w < h) continue;
        const { shown } = measure(KINDS.showKiteInWorld(level, false), w, h);
        const top = shown[shown.length - 2].top;
        if (top < h / 4) bad.push(`level ${level} ${size}: the kite's top ${Math.round(top)} px of ${h}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it(`each thing to tap in the picture and at least ${MIN_TAP_PX} px across with ${Math.round((TAP_ROOM - 1) * 100)} % of room, at every level, in every size`, () => {
    const bad: string[] = [];
    for (const [kind, build] of [...Object.entries(KINDS), ...Object.entries(LOOKS)]) {
      for (const level of [...LEVELS, ...(MORE_LEVELS[kind.split('/')[0]] ?? [])]) {
        for (const [size, [w, h]] of Object.entries(SIZES)) {
          const { taps, shown } = measure(build(level, w < h), w, h);
          const small = taps.filter((t) => t.px !== null && t.px < MIN_TAP_PX * TAP_ROOM), out = [...taps, ...shown].filter((t) => !t.inside);
          if (small.length || out.length) bad.push(`${kind} level ${level} ${size}: ${taps.map((t) => `${t.px === null ? 'no size' : t.px.toFixed(1)}${t.inside ? '' : ' (out)'}`).join(', ')} px`);
          const unseen = shown.filter((t) => t.px < MIN_SHOWN_PX);
          if (unseen.length) bad.push(`${kind} level ${level} ${size}: shown ${shown.map((t) => Math.round(t.px)).join(', ')} px, under ${MIN_SHOWN_PX}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('each thing to tap says whether the hint lights it (lit, LEARN-10): the walkthrough checks the rungs by it', () => {
    const none: string[] = [];
    for (const [kind, build] of Object.entries(KINDS)) for (const t of build(3, false).targets()) if (typeof t.lit !== 'boolean') { none.push(kind); break; }
    expect(none).toEqual([]);
  });
});
