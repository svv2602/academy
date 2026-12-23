/**
 * The Queen gives the amulet «Колесо року» (WORLD-31 step 3, docs/worlds/seasons.md part 1; the customer's «а)» of
 * 2026-12-11: after the fifth world, at the Tree, right after the final chapter). Once the Tree has bloomed and she has no
 * amulet (../../game/amulet.ts amuletDue) - right after the chapter, or at the next entry of the hub for a game that
 * played it before the amulet was made - as soon as she is free:
 *   1. the Queen comes out of the fairies' arch and walks up to her;
 *   2. she says that the Star of time gives her a ray of its own (the Queen's voice); sparks from the Tree's crown down
 *      to her; the medallion is on her (src/game/hero.ts wearAmulet, the stones of the seasons made lit);
 *   3. the stones grow in at the arches (./amulet-stones.ts); what a tap on one does the cat tells once she comes up to
 *      them (./amulet-word.ts);
 *   4. the save keeps it (`save.amulet`); the Queen walks home into her arch.
 * The save is written at step 2 (the medallion is hers from that moment): a reload before it plays the gift again, after
 * it the stones simply stand at the arches. Nothing else is given or taken.
 */
import * as THREE from 'three';
import { speaking } from '../../core/audio';
import { sceneHold } from '../../core/quality';
import { Actor } from '../../game/actor';
import { medallionLit } from '../../game/amulet';
import { seasonsHere } from '../../game/season-pack';
import type { Game } from '../../game/context';
import { playScene } from '../../game/stage';
import type { WorldScope } from '../../game/scope';
import type { SpokenKey } from '../../ui/strings';
import { RESIDENTS, archOf } from './final';
import type { Loaded } from './final-play';
import { TREE } from './layout';

/** The Queen of the final chapter's residents (her look and voice). */
export const QUEEN = RESIDENTS.find((r) => r.world === 'fairy' && r.id === 'queen')!;
/** m in front of her where the Queen stops; s of the walks; m/s. */
export const GIFT = { before: 1.7, speed: 1.3, grow: 1.5 } as const;

export interface GiftHost {
  readonly g: Game;
  /** She is free and nothing of the hub's own is due first (the chapter done). */
  readonly free: () => boolean;
  /** The stones at the arches: 0..1 grown in. */
  readonly stones: (k: number) => void;
  /** The amulet is hers: the word of the stones is owed (./amulet-word.ts). */
  readonly given: () => void;
}

export function createGift(host: GiftHost, loaded: Loaded, scope: WorldScope) {
  const { g } = host;
  const queen = new Actor(loaded.rig);
  queen.root.visible = false;
  queen.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = false; o.userData.noSnow = true; } });
  queen.play('Idle');
  scope.own(() => queen.root.removeFromParent());

  type Phase = 'due' | 'come' | 'give' | 'stones' | 'home' | 'done';
  let phase: Phase = 'due', clock = 0, quick = false, freeFor = 0, started = false, refused = 0;
  const said: string[] = [];
  const waits: { at: number; done: () => void }[] = [];
  const wait = (s: number) => new Promise<void>((done) => { waits.push({ at: clock + (quick ? 0 : s), done }); });
  const line = async (key: string, speaker?: string) => { said.push(key); await g.speech.line(key as SpokenKey, 'story', 0, speaker); };
  // the walk of the Queen: from `a` to `b` over [from, to] of the clock; she grows out of the arch and shrinks into it
  let walk: { a: THREE.Vector3; b: THREE.Vector3; from: number; to: number; home: boolean } | null = null;
  const arch = (() => { const p = archOf(QUEEN.shelf); return new THREE.Vector3(p.x, 0, p.z); })();
  let stonesFrom = -1;

  const play = async () => {
    sceneHold.on = true;
    phase = 'come';
    const her = g.hero.root.position, toward = new THREE.Vector3(arch.x - her.x, 0, arch.z - her.z).normalize();
    const stop = her.clone().addScaledVector(toward, GIFT.before).setY(0);
    g.sparks.burst(arch.clone().setY(2.4), '#b58cff', 26, 2.2);
    g.scene.add(queen.root);
    const t = arch.distanceTo(stop) / GIFT.speed;
    walk = { a: arch.clone(), b: stop, from: clock, to: clock + (quick ? 0 : t), home: false };
    g.cam.focus = stop.clone().setY(1.3);
    await wait(t + 0.3);
    phase = 'give';
    const words = line('queen_amulet', QUEEN.emoji);
    await wait(1.2);
    for (let k = 0; k <= 4; k++) g.sparks.burst(new THREE.Vector3(TREE.x + (her.x - TREE.x) * k / 4, 11 - 9.8 * k / 4, TREE.z + (her.z - TREE.z) * k / 4), '#fff2b0', 14, 1.2);
    g.save.amulet = true; host.given(); g.persist();
    void g.heroRig.wearAmulet?.(medallionLit());
    await words;
    phase = 'stones';
    g.cam.focus = null;
    stonesFrom = clock;
    await wait(GIFT.grow + 0.3);
    phase = 'home';
    walk = { a: queen.root.position.clone(), b: arch.clone(), from: clock, to: clock + (quick ? 0 : arch.distanceTo(queen.root.position) / GIFT.speed), home: true };
    await wait(walk.to - walk.from + 0.2);
    phase = 'done';
  };

  return {
    update(dt: number) {
      clock += dt;
      for (let i = waits.length - 1; i >= 0; i--) if (clock >= waits[i].at) waits.splice(i, 1)[0].done();
      if (!started) {
        freeFor = host.free() && !speaking() ? freeFor + dt : 0;
        // its line is the pack's (src/seasons/strings-seasons.ts): not here yet (brought apart, later on a slow
        // machine), a line has no text to show - the gift waits for the pack as the carols do (./carols.ts)
        if (freeFor >= (quick ? 0 : 1.5) && seasonsHere()) {
          started = true;
          // the stage is taken once the import is here, frames later on a slow machine: busy by then (a word, a tap), it
          // refuses - the gift waits for her to be free again instead of never coming
          void import('../../game/context')
            .then(({ createStage }) => playScene(createStage(g, () => { g.camTask = null; g.cam.focus = null; sceneHold.on = false; }), 'amulet gift', play))
            .then((end) => { if (end === 'refused') { refused++; started = false; freeFor = 0; } });
        }
      }
      if (stonesFrom >= 0) { const k = quick ? 1 : Math.min(1, (clock - stonesFrom) / GIFT.grow); host.stones(k); if (k >= 1) stonesFrom = -1; }
      if (!walk) return;
      const w = walk, t = w.to > w.from ? Math.min(1, Math.max(0, (clock - w.from) / (w.to - w.from))) : 1, e = t * t * (3 - 2 * t);
      const px = w.a.x + (w.b.x - w.a.x) * e, pz = w.a.z + (w.b.z - w.a.z) * e;
      const d = Math.hypot(px - arch.x, pz - arch.z);
      queen.root.visible = true;
      queen.root.scale.setScalar(Math.max(0.05, Math.min(1, d / 1.2)));
      queen.root.position.set(px, 0, pz);
      const her = g.hero.root.position;
      queen.face(t < 1 ? Math.atan2(w.b.x - w.a.x, w.b.z - w.a.z) : Math.atan2(her.x - px, her.z - pz), dt, 6);
      if (t > 0 && t < 1 && queen.has('Walk')) queen.play('Walk'); else if (queen.playing === 'Walk') queen.play('Idle');
      queen.update(dt);
      if (w.home && t >= 1) { queen.root.removeFromParent(); walk = null; }
    },
    /** Whether the gift holds the hub now. */
    on: () => started && phase !== 'done',
    /** For the walkthrough (?debug, `__game.hub.amulet`). */
    debug: {
      // why it has not begun (a walkthrough that waited in vain): the host's free, a line sounding, the seconds free so far,
      // how many times the stage refused it
      state: () => ({ phase, said: [...said], queen: !!queen.root.parent, figure: loaded.figure, started, free: host.free(), speaking: speaking(), pack: seasonsHere(), freeFor: +freeFor.toFixed(2), refused, clock: +clock.toFixed(1) }),
      quick: (on: boolean) => { quick = on; },
    },
  };
}
export type Gift = ReturnType<typeof createGift>;
