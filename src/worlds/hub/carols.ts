/**
 * The customs of the hub's winter evening (WORLD-31 step 2, docs/worlds/seasons.md «Обычаи и события хаба»):
 *   - «Колядки»: the residents of the worlds done come out of the arch she looks at and walk past the Tree in an arc by
 *     the next arch into the one after, the first carrying a star of eight rays on a pole (a plain star of rays, no other sign, no
 *     word: the lead's of 2026-12-11); the cat tells of them; the card of the carols opens in the book;
 *   - «Святвечір»: the first star shines in the sky over the glade; the cat tells of it; its card opens.
 * Both are of the evening (16:30 to 6:00 by the device); with the parent's «Завжди день» they come in the day: the
 * carollers walk, the star shines (the lead's of 2026-12-11) - else the cards would never open. Each plays once an entry
 * of the hub, the star first, once she is free. Nothing here gives a star of the game or records a task.
 *
 * Draw calls: the carollers' own meshes while they walk (no shadow, a round spot each), the pole and the star one mesh
 * each; the first star in the sky one mesh. They leave the scene as they go into the arch.
 */
import * as THREE from 'three';
import { speaking } from '../../core/audio';
import { Actor } from '../../game/actor';
import type { Game } from '../../game/context';
import { EVENING, NIGHT } from '../../game/daytime';
import { isWinter } from '../../game/season';
import { seasonsHere } from '../../game/season-pack';
import { meetCustom } from '../../game/year-map';
import type { WorldScope } from '../../game/scope';
import type { Save } from '../../core/save';
import type { SpokenKey } from '../../ui/strings';
import { RESIDENTS, type Resident } from './final';
import type { Loaded } from './final-play';
import { PORTALS } from './layout';
import { starGeometry } from './winter-look';

/** The caroller each world done sends, in the order they walk (the first world sends two: the fox carries the star). */
export const CAROLERS: readonly { world: string; id: string }[] = [
  { world: 'fairy', id: 'fox' }, { world: 'fairy', id: 'deer' }, { world: 'forest', id: 'shustrik' },
  { world: 'sea', id: 'kleshnya' }, { world: 'sweet', id: 'imbir' }, { world: 'sky', id: 'chirika' },
];
/** The residents who walk for `save`: those of the worlds done (the artifact back), in CAROLERS' order. */
export function carolersOf(save: Pick<Save, 'worlds'>): Resident[] {
  return CAROLERS.filter((c) => save.worlds[c.world]?.final === true).map((c) => RESIDENTS.find((r) => r.world === c.world && r.id === c.id)!).filter(Boolean);
}

/** The evening of the customs: from the evening's start to the morning's end (hour of the device, 0..24). */
export const customsHour = (hour: number): boolean => hour >= EVENING[0] || hour < NIGHT[3];
/** Whether the customs of the winter evening come in this entry: the hub in its winter, the evening or «Завжди день». */
export const customsDue = (save: Pick<Save, 'daytime'>, hour: number): boolean => isWinter() && (save.daytime === 'day' || customsHour(hour));

/**
 * The walk: out of an arch (the one the camera looks at most: `carolFrom`) onto a circle of CAROL.r round the Tree
 * (between the fir and the arches), along it past the next arch to the one after, into it. `speed` m/s, `gap` m between two.
 */
export const CAROL = { r: 11.4, arches: 2, speed: 1.4, gap: 1.7 } as const;
/** The path's length, m. */
const arcLen = (): number => (CAROL.arches / PORTALS.length) * Math.PI * 2 * CAROL.r;
const inLen = (): number => Math.hypot(PORTALS[0].x, PORTALS[0].z) - CAROL.r;
export const carolLength = (): number => inLen() * 2 + arcLen();
/** The arch they come out of: the one most ahead of the camera at `cam` looking along (`dx`, `dz`), so she sees them. */
export function carolFrom(cam: { x: number; z: number }, dx: number, dz: number): number {
  let best = 0, most = -Infinity;
  PORTALS.forEach((p, i) => { const ax = p.x - cam.x, az = p.z - cam.z, d = Math.hypot(ax, az) || 1, k = (ax * dx + az * dz) / d; if (k > most) { most = k; best = i; } });
  return best;
}
/** Where on the walk from arch `from` `d` m from its start is, and the way it goes. Pure. */
export function carolAt(d: number, from = 0): { x: number; z: number; facing: number } {
  const a0 = PORTALS[from].facing, a1 = a0 + (CAROL.arches / PORTALS.length) * Math.PI * 2, lin = inLen(), arc = arcLen();
  if (d <= lin) { const r = CAROL.r + lin - d; return { x: Math.sin(a0) * r, z: Math.cos(a0) * r, facing: a0 + Math.PI }; }
  if (d <= lin + arc) { const a = a0 + (d - lin) / CAROL.r; return { x: Math.sin(a) * CAROL.r, z: Math.cos(a) * CAROL.r, facing: a + Math.PI / 2 }; }
  const r = CAROL.r + Math.min(lin, d - lin - arc);
  return { x: Math.sin(a1) * r, z: Math.cos(a1) * r, facing: a1 };
}

/** The first star: where it shines (over the glade, beside the crown as she comes in from the fairies), its size, colour. */
export const FIRST_STAR = { at: [-30, 17, -55] as const, r: 2.2, colour: '#fff2b0' } as const;
/** The star the carollers carry: its pole's height and the star's rays and radius (m). */
export const CAROL_STAR = { pole: 1.9, rays: 8, r: 0.32, colour: '#ffd65a', wood: '#8a5a36' } as const;

/** What the hub hands the customs. */
export interface CustomsHost {
  readonly g: Game;
  /** She is free and nothing of the hub's own is due first. */
  readonly free: () => boolean;
}

export function createCustoms(host: CustomsHost, loaded: readonly Loaded[], scope: WorldScope) {
  const { g } = host;
  // the first star in the sky: a flat star facing the glade's middle, lit by its colour (no light), no fog
  const starMat = new THREE.MeshBasicMaterial({ color: FIRST_STAR.colour, fog: false });
  starMat.userData.noSnow = true;
  const star = new THREE.Mesh(starGeometry(FIRST_STAR.r, 0.3, 4), starMat);
  star.name = 'hub-first-star'; star.userData.noSnow = true;
  star.position.set(...FIRST_STAR.at);
  star.lookAt(0, FIRST_STAR.at[1] * 0.5, 0);
  star.visible = false;
  g.scene.add(star);

  const walkers = loaded.map((l) => {
    const a = new Actor(l.rig);
    a.root.visible = false;
    a.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = false; o.userData.noSnow = true; } });
    a.play('Idle');
    return a;
  });
  // the star on its pole, in the first one's hand side
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, CAROL_STAR.pole, 6).translate(0.32, CAROL_STAR.pole / 2, 0.12),
    new THREE.MeshStandardMaterial({ color: CAROL_STAR.wood, roughness: 0.8 }));
  const carried = new THREE.Mesh(starGeometry(CAROL_STAR.r, 0.06, CAROL_STAR.rays).translate(0.32, CAROL_STAR.pole + 0.2, 0.12),
    new THREE.MeshBasicMaterial({ color: CAROL_STAR.colour }));
  for (const m of [pole, carried]) { m.userData.noSnow = true; (m.material as THREE.Material).userData.noSnow = true; }
  if (walkers[0]) walkers[0].root.add(pole, carried);
  scope.own(() => {
    star.removeFromParent(); star.geometry.dispose(); starMat.dispose();
    for (const w of walkers) w.root.removeFromParent();
    for (const m of [pole, carried]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  });

  type Step = 'wait' | 'star' | 'carols' | 'done';
  let step: Step = 'wait', freeFor = 0, clock = 0, walkFrom = -1, quick = false, from = 0;
  const look = new THREE.Vector3();
  const said: string[] = [];
  const say = (key: string) => { said.push(key); return g.speech.line(key as SpokenKey, 'story'); };
  const open = (id: string) => { if (meetCustom(g.save, id)) g.persist(); };
  /** s of game time she has been free before each custom comes. */
  const PAUSE = 3;

  return {
    update(dt: number) {
      clock += dt;
      if (step !== 'done') {
        freeFor = host.free() && !speaking() ? freeFor + dt : 0;
        // the pack of the seasons brings the cat's words: without it the customs wait (the look is there all the same)
        if (freeFor >= (quick ? 0 : PAUSE) && seasonsHere()) {
          if (step === 'wait') {
            step = 'star'; freeFor = 0; star.visible = true;
            void say('hub_first_star').then(() => open('sviatvechir'));
          } else if (step === 'star') {
            step = loaded.length ? 'carols' : 'done'; freeFor = 0;
            if (loaded.length) {
              walkFrom = clock;
              g.camera.getWorldDirection(look);
              from = carolFrom(g.camera.position, look.x, look.z);
              for (const w of walkers) g.scene.add(w.root);
              g.sparks.burst(new THREE.Vector3(PORTALS[from].x, 2.4, PORTALS[from].z), PORTALS[from].colour, 24, 2.2);
              void say('hub_carols').then(() => open('koliadky'));
            }
          }
        }
      }
      if (walkFrom < 0) return;
      const len = carolLength(), speed = quick ? CAROL.speed * 20 : CAROL.speed;
      let out = 0;
      walkers.forEach((w, i) => {
        const d = (clock - walkFrom) * speed - i * CAROL.gap;
        if (d >= len) { if (w.root.parent) w.root.removeFromParent(); return; }
        out++;
        const p = carolAt(Math.max(0, d), from);
        w.root.visible = d >= 0;
        // they grow out of the arch and shrink into the other, as the residents of the final chapter do
        w.root.scale.setScalar(Math.max(0.05, Math.min(1, Math.max(0, d) / 1.2, (len - d) / 1.2)));
        w.root.position.set(p.x, 0, p.z);
        w.face(p.facing, dt, 6);
        if (d > 0 && w.has('Walk')) w.play('Walk'); else if (w.playing === 'Walk') w.play('Idle');
        w.update(dt);
      });
      if (!out) { walkFrom = -1; step = 'done'; }
    },
    /** For the walkthrough (?debug, `__game.hub.customs`). */
    debug: {
      state: () => ({ step, from, said: [...said], free: host.free(), speaking: speaking(), pack: seasonsHere(), freeFor: +freeFor.toFixed(1), star: star.visible, walking: walkers.filter((w) => !!w.root.parent).length, of: loaded.length,
        at: walkers.map((w) => ({ x: +w.root.position.x.toFixed(2), z: +w.root.position.z.toFixed(2), shown: w.root.visible && !!w.root.parent })) }),
      /** On a slow runner: no pause before each custom and the walk twenty times as fast (the lines still said whole). */
      quick: (on: boolean) => { quick = on; },
    },
  };
}
export type Customs = ReturnType<typeof createCustoms>;
