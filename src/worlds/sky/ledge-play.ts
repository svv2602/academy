/**
 * The wonder of the Sky Islands in the world (PLAY-62; the places and the course of the cloud: ./ledge.ts). Once
 * Veterok's chain is done, the cloud over the ledge by the pier's west edge thins as she comes to the edge (game time)
 * and shows a ledge with a flag; the action button «👉 Покажи Вітерцю» there - Veterok turns to the flag and says his
 * word (`veterok_ledge_show`, once a visit), and a sail spreads on his airship, turned to it. The world's mark `ledge:
 * shown` (src/game/marks.ts) keeps it: the sail stands spread on later visits; the book's page of what changed reads it.
 * No timer, no score, no stars, no skill, nothing to get wrong.
 *
 * Drawn only near the pier (./ledge.ts SHOW_R): the ledge and its pole, one mesh; the flag's cloth in the wind, one; its
 * cloud, one; the sail, one - the
 * views from the castle and the other islands never draw them (tools/sky-grey.mjs --budget).
 */
import * as THREE from 'three';
import { sfx, willSay } from '../../core/audio';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { t } from '../../ui/strings';
import { uTier } from '../../core/materials';
import { createCloth } from './cloth';
import { DECK, paint, paintMaterial } from './landmarks';
import { ISLANDS, SHIP } from './layout';
import { BUTTON_R, LEDGE, SHOW_R, VIEW, cloudStep, isOpen, type CloudPhase } from './ledge';

/** The world's mark (src/game/marks.ts) and its value. */
export const LEDGE_MARK = 'ledge';
export const LEDGE_SHOWN = 'shown';
/** s of game time Veterok looks at the flag; the sail takes this long to spread. */
const LOOK_S = 4, SPREAD_S = 1.2;
/** m: the flag's pole over the ledge, the flag's height (its middle is the point the walkthrough looks at). */
export const POLE_H = 3.4, FLAG_H = 0.75;
const STONE = '#b9a7d6', POLE = '#6a4a2a', FLAG = '#ff6a3c', SAIL = '#ffe6a8';
/** m: the flag's length from the pole; the points of its cloth along it and down it. */
export const FLAG_W = 1.1, CLOTH_GRID = [10, 7] as const;

export interface LedgePlayHost {
  readonly g: Game;
  readonly ws: WorldState;
  /** Veterok's chain is done (the airship is his to sail). */
  readonly chainDone: () => boolean;
  /** The airship (./landmarks.ts `ship`): the sail spreads on it, flies with it. */
  readonly ship: THREE.Object3D;
}

export function createLedgePlay(host: LedgePlayHost, scope: WorldScope) {
  const { g, ws, ship } = host;
  const top = ISLANDS.pier.top, ly = top - LEDGE.down;
  // the ledge: a slab of the island's stone out of its side under the rim, a pole on it with an orange flag - the flag
  // well over the cloud rail on the rim (1.3 m), seen from the edge (2026-12-04: at 2.1 m only the pole's tip showed)
  const ledge = new THREE.Mesh(paint([
    [new THREE.CylinderGeometry(1.1, 0.6, 0.5, 8).scale(1, 1, 0.8).translate(0, -0.25, 0), STONE],
    [new THREE.CylinderGeometry(0.05, 0.06, POLE_H, 5).translate(0, POLE_H / 2, 0), POLE],
  ]), paintMaterial());
  ledge.name = 'ledge-flag';
  // the flag itself: a cloth in the wind on the pole (./cloth.ts), its own mesh drawn only with the ledge - one call more
  // there and only there; it moves only while it is seen and not on the lowest tier, where it hangs flat as laid out
  const flagMat = new THREE.MeshStandardMaterial({ color: FLAG, roughness: 0.85, side: THREE.DoubleSide });
  const flag = createCloth(FLAG_W, FLAG_H, CLOTH_GRID[0], CLOTH_GRID[1], flagMat);
  flag.mesh.name = 'ledge-cloth';
  // a cloth on the wind takes no snow (src/game/snow.ts): it would whiten what faces up as it flaps
  flag.mesh.userData.noSnow = true;
  flag.mesh.position.set(0, POLE_H - 0.05, 0.06);
  ledge.add(flag.mesh);
  let flagTime = 0, flagStill = true;
  // the flag across the look from the edge (north-south): its face to her, not its edge (2026-12-04, the first pictures)
  ledge.position.set(LEDGE.x, ly, LEDGE.z);
  // its cloud: a few puffs over it, thinning (its own material: the shared one never fades)
  const puffs: THREE.BufferGeometry[] = [];
  // (up over the rail, round the flag: before it thins it hides the flag from the edge)
  for (const [x, y, z, r] of [[0, 1.2, 0.4, 1.3], [0.6, 2.2, 0.9, 1.2], [-0.5, 2.6, 0.2, 1.15], [0.1, 3.4, 0.6, 1.1], [-0.2, 1.8, 1.4, 1], [0.3, 3.0, -0.5, 1]] as const) {
    puffs.push(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z));
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 1, depthWrite: true });
  const cloud = new THREE.Mesh(paint(puffs.map((p) => [p, '#ffffff'] as const)), cloudMat);
  cloud.name = 'ledge-cloud';
  cloud.position.set(LEDGE.x, ly, LEDGE.z);
  // the sail spread on the airship: a triangle at its bow over the deck, turned to the flag (in the airship's own metres)
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 3.8, 0, 0, 0.4, 3.2], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: SAIL, roughness: 0.8, side: THREE.DoubleSide }));
  sail.name = 'ledge-sail';
  sail.position.set(0, DECK + 0.6, SHIP.len * 0.32);
  // the flag's way from the airship, in its own turn (the airship's yaw at its mooring)
  sail.rotation.y = Math.atan2(LEDGE.x - SHIP.x, LEDGE.z - SHIP.z) - SHIP.yaw - Math.PI / 2;
  ship.add(sail);
  g.scene.add(ledge, cloud);
  let gone = false;
  scope.own(() => {
    gone = true;
    g.scene.remove(ledge, cloud); ship.remove(sail);
    for (const m of [ledge, cloud, sail]) m.geometry.dispose();
    cloudMat.dispose(); (sail.material as THREE.Material).dispose();
    flag.dispose(); flagMat.dispose();
  });

  let c: { k: number; phase: CloudPhase } = { k: 0, phase: 'thick' };
  let free = false;   // she was free to walk on the last frame (the cloud thins only then): the walkthrough's line names it
  let told = false, look = 0, spread = markOf(ws, LEDGE_MARK)?.v === LEDGE_SHOWN ? 1 : 0, spreading = false, shownTimes = 0;
  const shown = () => markOf(ws, LEDGE_MARK)?.v === LEDGE_SHOWN;
  const due = () => host.chainDone();
  const show = () => {
    if (gone || told) return;
    told = true; look = LOOK_S; shownTimes++;
    if (!shown()) { spread = 0; spreading = true; }
    if (setMark(ws, LEDGE_MARK, LEDGE_SHOWN, dayKey(new Date()))) g.persist();
    sfx('chime');
    g.sparks.burst(new THREE.Vector3(LEDGE.x, ly + 2.3, LEDGE.z), '#ffb84a', 18, 2);
    if (willSay('story')) void g.speech.line('veterok_ledge_show', 'story', 0, '🧭');
  };
  const spot: Spot = {
    pos: new THREE.Vector3(VIEW.x, g.groundY(VIEW.x, VIEW.z), VIEW.z), r: BUTTON_R, label: 'sky_ledge_show',
    on: () => due() && isOpen(c.k) && !told,
    run: show,
  };
  const shipAt = new THREE.Vector3();
  return {
    spot,
    /** Veterok's heading while he looks at the flag (null: as ever). */
    look: (from: { x: number; z: number }): number | null => (look > 0 ? Math.atan2(LEDGE.x - from.x, LEDGE.z - from.z) : null),
    update(dt: number, canMove: boolean) {
      const hp = g.hero.root.position;
      const near = Math.hypot(hp.x - ISLANDS.pier.x, hp.z - ISLANDS.pier.z) < SHOW_R;
      free = canMove && !g.busy;
      c = cloudStep(c, dt, { x: hp.x, z: hp.z }, due() && free);
      ledge.visible = near && due();
      // the flag in the wind while it is seen, above the lowest tier; else back to flat once
      if (ledge.visible && uTier.value > 0) { flagTime += dt; flag.step(dt, flagTime); flagStill = false; }
      else if (!flagStill) { flag.rest(); flagStill = true; }
      cloud.visible = near && due() && c.k < 0.98;
      cloudMat.opacity = 1 - c.k * 0.97;
      cloudMat.depthWrite = c.k < 0.3;
      if (look > 0) look = Math.max(0, look - dt);
      if (spreading) { spread = Math.min(1, spread + dt / SPREAD_S); if (spread >= 1) spreading = false; }
      ship.getWorldPosition(shipAt);
      sail.visible = shown() && spread > 0 && Math.hypot(hp.x - shipAt.x, hp.z - shipAt.z) < SHOW_R;
      sail.scale.set(1, Math.max(0.05, spread), Math.max(0.05, spread));
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "show"). */
    debug: {
      state: () => ({ due: due(), free, open: isOpen(c.k), k: +c.k.toFixed(3), phase: c.phase, mark: markOf(ws, LEDGE_MARK)?.v ?? null, told, times: shownTimes,
        sail: sail.visible && spread >= 1, ledge: ledge.visible, cloud: cloud.visible }),
      /** Shows it at once, as the action button does (the measure of the draw calls: tools/sky-grey.mjs). */
      show: () => show(),
    },
  };
}
export type LedgePlay = ReturnType<typeof createLedgePlay>;

/**
 * The wonder as an episode of the world for the walkthrough (?debug, `__game.episodes`; the contract of the kind "show"
 * is told in tools/world-pass.mjs, step 4e): where she stands for the ledge to open, the action button's words, the
 * resident's line, the mark it leaves, a point away where the cloud thickens again, where the ledge is (for its picture).
 */
export function ledgeEpisode(play: LedgePlay) {
  return {
    id: LEDGE_MARK,
    kind: 'show',
    due: () => play.debug.state().due,
    meet: { ...VIEW },
    values: [LEDGE_SHOWN],
    get showLabel() { return t('sky_ledge_show'); },
    lines: { show: 'veterok_ledge_show' },
    // the flag's middle, over the ledge
    look: { x: LEDGE.x, y: ISLANDS.pier.top - LEDGE.down + POLE_H - FLAG_H / 2, z: LEDGE.z },
    // what it changed, for the picture after: the airship with its sail, Veterok by it
    after: { x: SHIP.x, y: SHIP.deck + 3, z: SHIP.z },
    away: { x: ISLANDS.pier.x, z: ISLANDS.pier.z - ISLANDS.pier.r - 6 },
    state: () => play.debug.state(),
    // shown at once with no button (the measure of the draw calls, tools/sky-grey.mjs)
    showNow: () => play.debug.show(),
  };
}
