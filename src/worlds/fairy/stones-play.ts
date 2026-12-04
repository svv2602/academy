/**
 * The singing stones of the glade behind the waterfall in the world (PLAY-62; their places and the course of a visit:
 * ./stones.ts). By a stone the action button «🎵 Постукай»: its note (src/core/audio.ts `note`, as the shells of the sea)
 * and a flash; all three in a visit - they sing together one after another and the moss on them lights up. The world's
 * mark `stones: sung` (src/game/marks.ts) keeps the moss lit on later visits; the book's page of what changed reads it.
 * No line, no timer, no score, nothing wrong.
 *
 * One mesh for the three, painted by its vertices (the flash and the moss: the colours rewritten), no shadow, drawn only
 * on the glade (./stones.ts SHOW_R): one draw call there, none anywhere else (tools/calls.mjs, the point of the glade).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { note } from '../../core/audio';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { GLADE } from './layout';
import { KNOCK_R, SHOW_R, STONES, knock, mossAtStart, newVisit, step, stoneInReach, type StonesVisit } from './stones';

/** The world's mark (src/game/marks.ts) and its value. */
export const STONES_MARK = 'stones';
export const STONES_SUNG = 'sung';
/** s of game time a stone's flash fades in. */
const FLASH_S = 0.7;
const STONE = new THREE.Color('#9d97b5'), FLASH = new THREE.Color('#fff2a8'), MOSS = new THREE.Color('#5f8f4a'), MOSS_LIT = new THREE.Color('#c9ff7a');

export function createStones(g: Game, scope: WorldScope) {
  const ws = g.ws;
  // each stone: a rough stone and a cap of moss on it; where each one's vertices lie in the merged mesh (to repaint them)
  const parts: THREE.BufferGeometry[] = [];
  const ranges: { stone: [number, number]; moss: [number, number] }[] = [];
  let at = 0;
  const add = (geo: THREE.BufferGeometry) => {
    const n = geo.index ? geo.toNonIndexed() : geo;
    n.deleteAttribute('uv');
    n.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n.getAttribute('position').count * 3), 3));
    parts.push(n);
    const r: [number, number] = [at, at + n.getAttribute('position').count];
    at = r[1];
    return r;
  };
  STONES.forEach((s, i) => {
    const y = g.groundY(s.x, s.z);
    const stone = add(new THREE.DodecahedronGeometry(1, 0).scale(s.r, s.h / 1.6, s.r).rotateY(i * 1.3).translate(s.x, y + s.h * 0.4, s.z));
    const moss = add(new THREE.SphereGeometry(s.r * 0.72, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(s.x, y + s.h * 0.4 + s.h / 1.6 * 0.72, s.z));
    ranges.push({ stone, moss });
    g.ground.block(s.x, s.z, s.r * 0.9);
  });
  const geo = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  const colour = geo.getAttribute('color') as THREE.BufferAttribute;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'singing-stones';
  mesh.castShadow = false; mesh.receiveShadow = true;
  g.scene.add(mesh);
  let gone = false;
  scope.own(() => { gone = true; g.scene.remove(mesh); geo.dispose(); material.dispose(); });

  const sung = () => markOf(ws, STONES_MARK)?.v === STONES_SUNG;
  let visit: StonesVisit = newVisit();
  const flash = [0, 0, 0];
  let lit = mossAtStart(markOf(ws, STONES_MARK)?.v), knocks = 0, dirty = true;
  const heard: number[] = [];   // the notes sung this visit, in order (stone i): the walkthrough reads them
  const c = new THREE.Color();
  const paint = () => {
    ranges.forEach((r, i) => {
      c.copy(STONE).lerp(FLASH, flash[i]);
      for (let v = r.stone[0]; v < r.stone[1]; v++) colour.setXYZ(v, c.r, c.g, c.b);
      c.copy(MOSS).lerp(MOSS_LIT, Math.max(lit, flash[i] * 0.6));
      for (let v = r.moss[0]; v < r.moss[1]; v++) colour.setXYZ(v, c.r, c.g, c.b);
    });
    colour.needsUpdate = true;
  };
  const sing = (i: number) => {
    if (gone) return;
    note(STONES[i].note);
    flash[i] = 1; dirty = true; heard.push(i);
    const s = STONES[i];
    g.sparks.burst(new THREE.Vector3(s.x, g.groundY(s.x, s.z) + s.h, s.z), '#fff0a0', 8, 1);
  };
  const onKnock = (i: number) => {
    if (gone || i < 0) return;
    knocks++;
    visit = knock(visit, i);
    sing(i);
  };
  const hero = g.hero.root.position;
  // the button's reach is the nearest stone's (./stones.ts stoneInReach): the spot stands at that stone, its reach KNOCK_R.
  // Moved where she is as the button is weighed (`on` is asked before the reach, src/game/player.ts spotInReach): the
  // frame's button comes before the world's update, and a spot left at the stone she came from would drop a knock at the
  // next one in the first frame there
  const pos = new THREE.Vector3(STONES[0].x, g.groundY(GLADE.x, GLADE.z), STONES[0].z);
  const follow = () => {
    const i = stoneInReach(hero.x, hero.z);
    const s = STONES[i < 0 ? 0 : i];
    pos.set(s.x, pos.y, s.z);
    spot.r = i < 0 ? 0 : KNOCK_R;
    return i;
  };
  const spot: Spot = {
    pos, r: 0, label: 'fairy_stone_knock',
    on: () => follow() >= 0,
    run: () => onKnock(stoneInReach(hero.x, hero.z)),
  };
  follow();

  return {
    spots: [spot] as Spot[],
    update(dt: number) {
      mesh.visible = Math.hypot(hero.x - GLADE.x, hero.z - GLADE.z) < SHOW_R;
      const r = step(visit, dt);
      visit = r.v;
      for (const i of r.sing) sing(i);
      if (r.v.done && lit < 1) {
        lit = Math.min(1, lit + dt / FLASH_S); dirty = true;
        if (!sung() && setMark(ws, STONES_MARK, STONES_SUNG, dayKey(new Date()))) g.persist();
      }
      for (let i = 0; i < 3; i++) if (flash[i] > 0) { flash[i] = Math.max(0, flash[i] - dt / FLASH_S); dirty = true; }
      if (dirty && mesh.visible) { paint(); dirty = false; }
    },
    /** For the walkthrough (?debug, `__game.stones`). */
    debug: {
      state: () => ({ sung: [...visit.sung], chord: visit.chord !== null, done: visit.done, mark: markOf(ws, STONES_MARK)?.v ?? null,
        lit: +lit.toFixed(2), knocks, heard: [...heard], near: stoneInReach(hero.x, hero.z), shown: mesh.visible }),
      /** Where she stands to knock on each stone (x, z): before it, on the side of the glade's middle; the stone's top. */
      stands: STONES.map((s) => {
        const d = Math.hypot(GLADE.x - s.x, GLADE.z - s.z), k = (s.r + 0.6) / d;
        return { x: s.x + (GLADE.x - s.x) * k, z: s.z + (GLADE.z - s.z) * k, top: [s.x, g.groundY(s.x, s.z) + s.h, s.z] as [number, number, number] };
      }),
    },
  };
}
export type FairyStones = ReturnType<typeof createStones>;
