/**
 * The feast of the lanterns at the first world's pond (src/game/lanterns.ts; the customer's word of 2026-12-13 «Праздник
 * фонарей … - делаем», «Первый вечер + раз в неделю», «Без праздника» in «Завжди день», the counting question «Один раз
 * за праздник»; the lotuses on the water with the lanterns in the sky - the lead's word the same day).
 *
 * On a feast evening a basket of lanterns stands on the pond's north bank. Near it the action button «🏮 Запустити»
 * lets a lantern go from her hands: it rises and the wind carries it off over the valley. A tap on the pond sets a lotus
 * light on the water where the ring runs out (in the winter a candle on the ice). The cat calls her to the pond once a
 * feast, says a word at the first lantern, asks once a feast how many lanterns are in the sky (the panel's counting task,
 * after the ASK_AFTER-th; closed - nothing lost), and at the FEAST_LANTERNS-th the feast is whole: the flag
 * `lanterns_all` gives the book's row «Свято ліхтариків» (src/game/achievements.ts). She may send as many as she likes.
 * No stars, no timer, nothing wrong.
 *
 * Kept in the world's part of the save as `lanterns` (WorldState: the evening of the last feast, the lanterns sent then,
 * the question asked then; an optional field, mended where read).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx, willSay } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { WorldState } from '../../core/save';
import { facets, mat } from '../../core/style';
import type { Game } from '../../game/context';
import { LANTERNS_ALL } from '../../game/achievements';
import { hourNow, lamp } from '../../game/daytime';
import {
  ASK_AFTER, FEAST_LANTERNS, createFloatLights, createSkyLanterns, eveningKey, feastNow, feastRecord, type FeastRecord,
} from '../../game/lanterns';
import type { Spot } from '../../game/player';
import { calmScreen } from '../../game/say-later';
import type { WorldScope } from '../../game/scope';
import { recordTask, worldLevel } from '../../game/skills';
import { OPTIONS, type CountSpec } from '../../game/tasks/count';
import { ladder, tilts } from '../../game/tasks/types';
import { answerOf, showTask } from '../../game/taskviews/panel';
import { wordsFirst } from '../../game/task-words';
import { POND } from './layout';
import { WATER_Y, height } from './terrain';

/** The basket on the pond's north bank: off the paths, the vines and the easel's spot (the test keeps it so). */
export const BASKET = (() => {
  const a = (100 * Math.PI) / 180, r = POND.r + 1.3;
  return { x: POND.x + Math.cos(a) * r, z: POND.z + Math.sin(a) * r };
})();
/** m: how near the basket the action button shows. */
export const SEND_R = 1.8;
/** m of the camera from the basket within which the basket is drawn. */
export const BASKET_SHOWN = 40;
/** s of a calm screen in the world before the cat calls her to the feast. */
export const CALL_WAIT = 2;
/** The world's flag of a feast whole (the book's row). */
export const LANTERNS_FLAG = LANTERNS_ALL;
/** The thing counted on the panel. */
export const LANTERN = '🏮';

/**
 * The walkthrough's lever (?debug only): held, no feast comes, so that the blocks that play an evening (the time of day)
 * meet none; the block «lanterns» lets it go (`__game.lanterns.release()`). Never held in the game.
 */
export const lanternsHold = { held: typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug') };

/** The basket: woven sides and three lanterns waiting in it - two meshes (the lanterns glow at night). */
function basketMeshes(): THREE.Mesh[] {
  const sides = new THREE.CylinderGeometry(0.42, 0.32, 0.34, facets(0.84), 1, true).translate(0, 0.17, 0);
  const bottom = new THREE.CircleGeometry(0.32, facets(0.64)).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  const rim = new THREE.TorusGeometry(0.42, 0.035, 4, facets(0.84)).rotateX(Math.PI / 2).translate(0, 0.34, 0);
  const handle = new THREE.TorusGeometry(0.4, 0.03, 4, facets(0.8), Math.PI).translate(0, 0.34, 0);
  const woven = mergeGeometries([sides, bottom, rim, handle].map((g) => { const n = g.toNonIndexed(); g.dispose(); n.deleteAttribute('uv'); return n; }), false)!;
  woven.computeVertexNormals();
  const basket = new THREE.Mesh(woven, mat.wood());
  const ones = [[-0.14, 0.05, 0.2], [0.16, -0.08, -0.25], [0.0, 0.15, 0.6]].map(([x, z, turn]) => {
    const l = new THREE.CylinderGeometry(0.15, 0.11, 0.3, 6, 1).rotateZ(turn * 0.4).translate(x, 0.4, z);
    const n = l.toNonIndexed(); l.dispose(); n.deleteAttribute('uv');
    return n;
  });
  const lit = mergeGeometries(ones, false)!;
  lit.computeVertexNormals();
  const glow = new THREE.Mesh(lit, lamp(mat.own('glow', 'gold', 0.5, { emissive: 'goldGlow' }), 0.6));
  for (const m of [basket, glow]) { m.castShadow = false; m.receiveShadow = false; }
  basket.name = 'lantern-basket'; glow.name = 'lantern-basket-glow';
  return [basket, glow];
}

export interface FairyLanterns {
  readonly spots: readonly Spot[];
  /** A tap the pond took (./pond.ts): a light on the water there, on a feast evening. */
  onWater(x: number, z: number): void;
  update(dt: number, canMove: boolean): void;
  readonly debug: {
    state(): { feast: boolean; held: boolean; record: FeastRecord | null; aloft: number; floating: number; basket: boolean; called: boolean; asking: boolean; all: boolean };
    hold(): void;
    release(): void;
    /** Lets a lantern go as the button does. */
    send(): void;
    /** A tap on the water there, as the pond passes it. */
    water(x: number, z: number): void;
    places(): { basket: { x: number; z: number }; sendR: number };
  };
}

export function createFairyLanterns(g: Game, ws: WorldState, scope: WorldScope): FairyLanterns {
  const sky = createSkyLanterns(g.scene);
  const lights = createFloatLights(g.scene, WATER_Y + 0.01);
  const basket = basketMeshes();
  const by = height(BASKET.x, BASKET.z);
  for (const m of basket) { m.position.set(BASKET.x, by, BASKET.z); m.rotation.y = 0.4; m.visible = false; g.scene.add(m); }
  scope.own(() => {
    sky.dispose(); lights.dispose();
    for (const m of basket) { g.scene.remove(m); m.geometry.dispose(); }
    (basket[1].material as THREE.Material).dispose();
  });

  const record = () => feastRecord((ws as WorldState & { lanterns?: unknown }).lanterns);
  const keep = (r: FeastRecord) => { ws.lanterns = r; g.persist(); };
  const evening = () => { const h = hourNow(); return { key: eveningKey(new Date(), h), hour: h }; };
  const feast = () => {
    if (lanternsHold.held) return false;
    const e = evening();
    return feastNow(record(), e.key, e.hour, g.save.daytime === 'day');
  };
  /** Today's record of the feast, begun if it was not yet (the first lantern or the first frame of it). */
  const today = (): FeastRecord => {
    const e = evening(), r = record();
    if (r && r.day === e.key) return r;
    const fresh = { day: e.key, sent: 0 };
    keep(fresh);
    return fresh;
  };

  let called = false, calm = 0, asking = false, was = false;
  const say = (key: Parameters<Game['speech']['line']>[0]) => { if (willSay('hint')) void g.speech.line(key, 'hint', 6000); };

  /** The question of the feast: how many lanterns are in the sky - counted on the panel; closed, it is not asked again. */
  async function ask(n: number) {
    asking = true;
    const level = 1, rng = createRng(`lanterns:${ws.lanterns?.day ?? ''}`);
    const spec: CountSpec = {
      type: 'count', level, prompt: 't_count',
      hint: ladder('h1_count', { key: 'h_count', steps: [{ do: 'countAloud', which: 'all' }] }),
      body: { thing: LANTERN, n, tilt: tilts(n, rng), options: [...OPTIONS], answer: n },
    };
    try {
      const hooks = wordsFirst(g, g.hooksFor('🐱'), 'lanterns_ask', '🐱', () => asking);
      const res = await g.task(() => showTask(spec, hooks));
      if (res.solved) { recordTask(g.save, 'count', res.wrong, res.helped === true, answerOf(res)); worldLevel(g.save, 'count'); sfx('good'); }
      g.persist();
    } finally { asking = false; }
  }

  function send() {
    if (!feast()) return;
    const r = today();
    const h = g.hero.root.position;
    sky.launch(new THREE.Vector3(h.x, h.y + 1.25, h.z));
    sfx('chime');
    g.sparks.burst(new THREE.Vector3(h.x, h.y + 1.3, h.z), '#ffc46b', 14, 0.8);
    const sent = r.sent + 1;
    const next: FeastRecord = { ...r, sent };
    if (sent === ASK_AFTER && !r.asked) next.asked = true;
    keep(next);
    if (sent === 1) { if (willSay('hint')) void g.speech.line('lanterns_first', 'hint', 6000).then(() => say('lanterns_lotus')); }
    else if (sent === ASK_AFTER && !r.asked) void ask(Math.max(1, Math.min(10, sky.aloft())));
    if (sent >= FEAST_LANTERNS && !ws.flags[LANTERNS_FLAG]) {
      ws.flags[LANTERNS_FLAG] = true;
      g.persist();
      sfx('fanfare');
      say('lanterns_all');
    }
  }

  const spots: Spot[] = [{
    pos: new THREE.Vector3(BASKET.x, by, BASKET.z), r: SEND_R, label: 'lanterns_send',
    on: () => feast() && !asking, run: send,
  }];

  const onWater = (x: number, z: number) => { if (feast()) { today(); lights.place(x, z); } };

  return {
    spots,
    onWater,
    update(dt, canMove) {
      const on = feast();
      if (on && !was) { today(); called = false; }
      was = on;
      const cam = g.camera.position;
      const near = on && Math.hypot(cam.x - BASKET.x, cam.z - BASKET.z) < BASKET_SHOWN;
      for (const m of basket) m.visible = near;
      // the cat calls her to the pond once a feast evening, on a calm screen
      if (on && !called && calmScreen(g, canMove)) {
        if ((calm += dt) >= CALL_WAIT) { called = true; calm = 0; say('lanterns_call'); }
      } else calm = 0;
      sky.update();
      lights.update();
    },
    debug: {
      state: () => ({
        feast: feast(), held: lanternsHold.held, record: record(), aloft: sky.aloft(), floating: lights.lit(),
        basket: basket[0].visible, called, asking, all: ws.flags[LANTERNS_FLAG] === true,
      }),
      hold: () => { lanternsHold.held = true; },
      release: () => { lanternsHold.held = false; },
      send,
      water: (x, z) => onWater(x, z),
      places: () => ({ basket: { ...BASKET }, sendR: SEND_R }),
    },
  };
}
