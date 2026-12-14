import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf } from '../../game/marks';
import { giveCard } from '../../game/reserve-cards';
import type { Spot } from '../../game/player';
import { dayKey } from '../../game/playtime';
import { recordTask, worldLevel } from '../../game/skills';
import type { TaskResult } from '../../game/taskviews/panel';
import { cameraView, showShots } from '../../ui/camera-shots';
import { chooseOne } from '../../ui/choice-card';
import { t, tf, type Key } from '../../ui/strings';
import { LANDS, type Place } from './layout';
import { ANIMALS, CAMERA_LANDS, CAMERA_MARK, cameraValue, developed, readCamera, shotsOf, type CameraLand, type CameraPhase, type Shots } from './camera-rules';
import { dayBefore } from './sapling';

/**
 * The trail camera of «Заповідник» (WORLD-34; docs/worlds/world-6.md «Задания, разыгранные в мире» item 4, the rules -
 * ./camera-rules.ts): a deed of no chain, there from the first entry and holding neither a chain nor the finale. At its
 * table in the yard she picks a land on a card of the five, and the camera stands there (a figure on a post by the
 * land's middle). The first time its pictures are ready at once; after that on a later day: back at the table she lays
 * them out in rows by kind and answers «Кого було найбільше?» (src/ui/camera-shots.ts) - written to «Порівняння».
 * Then the table offers a land again. Waiting for a day takes nothing away; closed, the pictures wait.
 *
 * Burmylo's words (docs/worlds/world-6-lines.md): he asks for a land as the card opens, says the pictures are ready and
 * asks the question as the rows are done, and is glad of the chart (`burmylo_cam_*`); the cat's hints of the deed
 * (`reserve_cam_hint_*`): the rows at a picture put to another one's row, the longest row at a wrong answer.
 *
 * Kept in the world's mark `camera` (`<land>:<set|ready|seen>`) and its flag `camera_shot` (pictures seen once: no
 * longer the first time). Each laying out gives the next card of nature of its land to the book (src/game/reserve-cards.ts,
 * the field `cards`), told in the bubble, unspoken. ?debug: `__game.trailCamera` - `open()` the fullest window (ten pictures; the measurements of
 * tools/reserve-grey.mjs), `nextDay()` the day of the camera moved back one, `state()`.
 */

/** The table in the yard (./scenery.ts, south-west of the house). */
export const TABLE: Place = { x: -5, z: 5 };
/** m: the table's action spot. */
export const TABLE_R = 2.2;
/** Where the camera stands in a land: a little off its middle, toward the yard. */
export const camAt = (land: CameraLand): Place => {
  const l = LANDS[land], d = Math.hypot(l.x, l.z);
  return { x: l.x - (l.x / d) * 5, z: l.z - (l.z / d) * 5 };
};
/** The flag: the pictures were seen once - from then on they come on a later day. */
export const FIRST_FLAG = 'camera_shot';
const WAY = 'task_go_2';
/** ms: how long the word of a new card stays in the bubble. */
const CARD_HOLD_MS = 4000;

export interface CameraDeed {
  spot: Spot;
  update(time: number): void;
  /** ?debug: see the header; `table` - where its action spot stands (the world's own pass of piece 10). */
  readonly debug: { open(): Promise<TaskResult>; step(): boolean; stage(): string | null; answer(): string | null; nextDay(): void; state(): ReturnType<typeof readCamera>; table: Place };
  dispose(): void;
}

/** The pictures of the fullest window: ten of them, eight of one kind - the longest row (the measurements of the layout). */
export function fullest(land: CameraLand = 'polar'): Shots {
  for (let i = 0; ; i++) { const s = shotsOf(land, 3, createRng(`camera-full:${i}`)); if (s.row.length === 10 && Math.max(...s.counts) === 8) return s; }
}

export function createCamera(g: Game, ws: WorldState): CameraDeed {
  const { scene, groundY, save } = g;
  const today = () => dayKey(new Date());
  const read = () => readCamera(markOf(ws, CAMERA_MARK));
  const write = (land: CameraLand, phase: CameraPhase, day: string) => {
    ws.marks = { ...ws.marks, [CAMERA_MARK]: { v: cameraValue(land, phase), day } };
    g.persist();
  };
  const first = () => !ws.flags[FIRST_FLAG];

  // the camera: a box with a lens on a post, by the middle of the land she picked
  const cam = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#7a5236', roughness: 0.9 }), body = new THREE.MeshStandardMaterial({ color: '#4c6b3c', roughness: 0.7 });
  const lensMat = new THREE.MeshStandardMaterial({ color: '#202830', roughness: 0.2, emissive: '#ff4040', emissiveIntensity: 0 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6).translate(0, 0.55, 0), wood);
  // the case: rounded, a rain hood over it, the flash's window and the lens's ring on its face, a strap round the stake
  const box = new THREE.Mesh(mergeGeometries([
    new THREE.CylinderGeometry(0.19, 0.19, 0.44, 8).scale(1, 1, 0.72).translate(0, 1.25, 0),
    new THREE.BoxGeometry(0.42, 0.05, 0.34).rotateX(0.18).translate(0, 1.5, 0.04),
    new THREE.TorusGeometry(0.11, 0.028, 5, 12).translate(0, 1.2, 0.14),
  ], false)!, body);
  const dark = new THREE.MeshStandardMaterial({ color: '#3a3028', roughness: 0.6 });
  const trim = new THREE.Mesh(mergeGeometries([
    new THREE.BoxGeometry(0.16, 0.08, 0.03).translate(0, 1.39, 0.135),
    new THREE.TorusGeometry(0.1, 0.022, 4, 10).rotateX(Math.PI / 2).translate(0, 1.0, 0),
  ], false)!, dark);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 12).rotateX(Math.PI / 2).translate(0, 1.2, 0.13), lensMat);
  cam.add(post, box, trim, lens); cam.name = 'reserve-camera'; cam.visible = false;
  scene.add(cam);

  function draw() {
    const st = read();
    cam.visible = !!st && st.phase !== 'seen';
    if (!st) return;
    const p = camAt(st.land);
    cam.position.set(p.x, groundY(p.x, p.z), p.z);
    cam.rotation.y = Math.atan2(-p.x, -p.z);     // facing away from the yard, into its land
  }
  /** Its pictures developed: set, and a later day (or the first time). */
  function check() {
    const st = read();
    if (st && developed(st, today(), first())) write(st.land, 'ready', st.day);
    draw();
  }

  let busy = false;
  const say = (key: Key, vars: Record<string, string | number> = {}) => g.speech.caption({ key: WAY, pri: 'story', hold: 0, speaker: '🐱', text: tf(key, vars) });

  /** The pictures of the camera laid out: right - written to «Порівняння», the camera back on the table. */
  async function view(st: { land: CameraLand; day: string }) {
    const spec = shotsOf(st.land, Math.max(1, worldLevel(save, 'compare')), createRng(`camera:${st.land}:${st.day}`));
    const res = await g.task(() => lay(spec));
    if (!res.solved) return;
    recordTask(save, 'compare', res.wrong, res.helped === true, { type: 'camera' });
    ws.flags = { ...ws.flags, [FIRST_FLAG]: true };
    // the next card of nature of the land, to the book (src/game/reserve-cards.ts; «Фотоловушка по дням», 2026-12-14)
    const card = giveCard(ws, st.land);
    write(st.land, 'seen', today());
    draw();
    sfx('fanfare');
    // not awaited, as the praise was: the table is free at once; the card told in the bubble after his word, unspoken
    void g.speech.line('burmylo_cam_done', 'story', 0, '🦡').then(() => {
      if (card) g.speech.caption({ key: WAY, pri: 'story', hold: CARD_HOLD_MS, speaker: '📷', text: tf('reserve_card_new', { name: t(`card_${card.id}` as Key) }) });
    });
  }
  const lay = (spec: Shots) => {
    void g.speech.line('burmylo_cam_ready', 'task', 0, '🦡');
    return showShots(spec, { sort: t('reserve_cam_sort'), ask: t('reserve_cam_most') }, {
      sorted: () => { void g.speech.line('burmylo_cam_most', 'task', 0, '🦡'); },
      misplaced: (n) => { if (n === 1) void g.speech.line('reserve_cam_hint_1', 'hint', 0, '🐱'); },
      wrong: (n) => { void g.speech.line(n === 1 ? 'reserve_cam_hint_2' : 'h2_compare', 'hint', 0, '🐱'); },
    });
  };

  async function pick() {
    void g.speech.line('burmylo_cam_set', 'story', 0, '🦡');
    const i = await chooseOne({ id: 'camLands', who: '📷', cls: 'cam-card', closeId: 'camLandsClose' },
      CAMERA_LANDS.map((l) => ({ id: `camLand_${l}`, icon: ANIMALS[l][0], text: t(`reserve_land_${l}` as Key), data: { land: l } })));
    if (i < 0) return;
    const land = CAMERA_LANDS[i];
    write(land, 'set', today());
    sfx('chime');
    const p = camAt(land);
    g.sparks.burst(new THREE.Vector3(p.x, groundY(p.x, p.z) + 1.2, p.z), '#fff3b0', 20, 3);
    check();
    const st = read();
    if (st?.phase === 'ready') await view(st);
    else say('reserve_cam_wait', { land: t(`reserve_land_${land}` as Key) });
  }

  async function run() {
    if (busy) return;
    busy = true;
    try {
      check();
      const st = read();
      if (st?.phase === 'ready') await view(st);
      else if (st?.phase === 'set') say('reserve_cam_wait', { land: t(`reserve_land_${st.land}` as Key) });
      else await pick();
    } finally { busy = false; }
  }

  let shown: Shots | null = null;     // the fullest window the lever opened
  check();
  const at = new THREE.Vector3(TABLE.x, groundY(TABLE.x, TABLE.z), TABLE.z);

  return {
    spot: { pos: at, r: TABLE_R, label: 'reserve_cam', on: () => !busy, run: () => { void run(); } },
    update(time) { if (cam.visible) lensMat.emissiveIntensity = read()?.phase === 'ready' ? 0.6 + Math.sin(time * 4) * 0.4 : 0; },
    debug: {
      open: () => { shown = fullest(); return g.task(() => lay(shown!)); },
      step: () => cameraView.step(),
      stage: () => cameraView.stage,
      answer: () => (cameraView.open ? shown?.answer ?? null : null),
      nextDay: () => { const m = markOf(ws, CAMERA_MARK), st = read(); if (m && st) write(st.land, st.phase, dayBefore(m.day)); check(); },
      state: () => read(),
      table: TABLE,
    },
    dispose() {
      scene.remove(cam);
      for (const m of [post, box, trim, lens]) m.geometry.dispose();
      for (const m of [wood, body, dark, lensMat]) m.dispose();
      if (cameraView.open) document.getElementById('camShotsClose')?.click();
    },
  };
}
