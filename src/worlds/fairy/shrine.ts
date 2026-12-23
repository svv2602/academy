import * as THREE from 'three';
import { mat } from '../../core/style';
import { sfx } from '../../core/audio';
import { damp, lerp } from '../../core/util';
import type { Game } from '../../game/context';
import { finaleWord } from '../../game/explore-lead';
import { withParty } from '../../game/final-party';
import type { WorldScope } from '../../game/scope';
import { playScene, type Stage } from '../../game/stage';
import { stopPoint } from '../../game/stops';
import type { buildSky } from './sky';
import { fanfare } from '../../ui/ui';
import { t } from '../../ui/strings';
import type { Npc } from './characters';
import type { FairyLoads } from './load';
import { QUESTS, SHRINE, chainDone } from './quests';

/** How many shards the friends have given: a quest finished is a shard at the shrine. Reads the world's part of the save. */
export function shardCount(ws: Game['ws']): number {
  return QUESTS.filter((q) => chainDone(ws, q)).length;
}

export interface Shrine {
  /** Where the Crystal of Light stands (and the shards circle). */
  readonly pos: THREE.Vector3;
  /** The shards, the crystal and its light (the glow of the sky and the rainbow are the world's magic, ./magic.ts). */
  update(dt: number, time: number): void;
}

/**
 * The shrine: the Crystal of Light and its five shards (ARCH-05). The glow of the world it once lit after the finale
 * is the magic of the world now (./magic.ts, WORLD-09), which every shard given back raises; `_sky` is no more read.
 */
export function buildShrine(g: Game, L: FairyLoads, _sky: ReturnType<typeof buildSky>): Shrine {
  const { scene, ws, groundY } = g;
  const { crystalGeo } = L;
  // ----- shrine: the Crystal of Light and its five shards -----
  const shrine = new THREE.Vector3(SHRINE.x, groundY(SHRINE.x, SHRINE.z) + 1.7, SHRINE.z);
  const crystal = new THREE.Mesh(crystalGeo, new THREE.MeshStandardMaterial({ color: '#bff4ff', emissive: '#56d8ff', emissiveIntensity: 0.9, roughness: 0.15, flatShading: true, transparent: true }));
  const crystalLight = new THREE.PointLight('#8fe8ff', 0, 14, 1.6);
  crystal.add(crystalLight); crystalLight.position.y = 0.5;
  crystal.position.copy(shrine);
  scene.add(crystal);
  const shards = QUESTS.map((q) => {
    const m = new THREE.Mesh(crystalGeo, mat.glow(q.shard as `#${string}`, 0.7, { roughness: 0.2, flatShading: true }));
    m.scale.setScalar(0.34); m.visible = false;
    scene.add(m);
    return m;
  });

  return {
    pos: shrine,
    // shrine: collected shards circle the place where the crystal will stand
    update: (dt, time) => {
      if (g.finale > 0) g.finale += dt;
      const pull = g.finale > 0 ? Math.max(0, 1 - g.finale / 3.4) : 1;
      QUESTS.forEach((q, i) => {
        const m = shards[i];
        m.visible = chainDone(ws, q) && !ws.final;
        if (!m.visible) return;
        const a = time * (g.finale > 0 ? 1 + g.finale * 2.5 : 0.7) + (i / 5) * 6.28;
        m.position.set(shrine.x + Math.cos(a) * 0.95 * pull, shrine.y + Math.sin(time * 1.5 + i) * 0.12, shrine.z + Math.sin(a) * 0.95 * pull);
        m.rotation.y = time * 1.5 + i;
      });
      const cm = crystal.material as THREE.MeshStandardMaterial;
      cm.opacity = lerp(cm.opacity, ws.final ? 1 : 0.18, damp(2, dt));
      crystal.scale.setScalar(lerp(crystal.scale.x, ws.final ? 1.25 : 0.8, damp(3, dt)));
      crystal.position.y = shrine.y + Math.sin(time * 1.8) * 0.12; crystal.rotation.y = time * 0.9;
      crystalLight.intensity = ws.final ? 5 + Math.sin(time * 3) * 1.2 : g.finale > 0 ? g.finale * 2 : 0;
    },
  };
}

/**
 * The finale (ARCH-05): the five shards merge into the crystal. Returns the scene to start from the shrine's spot;
 * what the cat says after it is said once the scene is over (its end clears the bubble), never inside it.
 * `after` runs once the scene and its last words are over, before "walk around": the cut-scene of the return of the
 * crystal (WORLD-13, ./story.ts). `away`, asked then: the way out of the world she takes right now (the first time,
 * to the Great Tree, ./tree-way.ts) - she goes there instead of "walk around"; null: she stays.
 */
export function createFinale(g: Game, stage: Stage, shrine: Shrine, npcs: readonly Npc[], scope: WorldScope, after: () => Promise<unknown> = async () => {},
  away: () => (() => Promise<unknown>) | null = () => null): () => Promise<void> {
  const { ws, cam, hero, cat, sparks, persist, fault } = g;
  const { line } = g.speech;
  const pos = shrine.pos;
  return async function restoreCrystal() {
    let onward = () => {};      // what the cat says once the scene is over
    await playScene(stage, 'finale', async () => {
      cam.focus = pos.clone();
      hero.play('Talk');
      g.finale = 0.001;
      fault();
      sfx('chime');
      await scope.wait(3600);
      ws.final = true; g.finale = 0; persist();
      sfx('fanfare');
      for (const c of ['#8fe8ff', '#fff2a8', '#ff9ed2', '#c79bff']) sparks.burst(pos, c, 50, 7);
      hero.play('Dance'); cat.play('Dance');
      for (const n of npcs) if (n.actor.has('Dance')) n.actor.play('Dance');
      const words = line('final_text', 'story');
      await fanfare('final_title', t('final_text'));
      cat.play('Idle'); hero.play('Idle'); npcs.forEach((n) => n.actor.play('Idle'));
      // After the scene (its end clears the bubble) and after the final words: a hint does not cut the story off.
      // The last words, then the return of the crystal (its cut-scene, `after`), then a stop point (PLAY-08): the
      // achievement of the artifact restored has its scene right after the finale, not at whatever point comes next. Then the
      // party - the flight of the star flower (../../game/final-party.ts) - and "free", or the picture left undone in its
      // place (../../game/explore-lead.ts `finaleWord`). With the picture set before the finale she goes to the Great Tree
      // the first time (R12, R29): "let's go to the Great Tree", then the way out. The party refused, she is busy with
      // something of her own: nothing is said into it and she is taken nowhere, the word and the sparkles come by themselves.
      onward = () => {
        void withParty(g, async () => { await words; await after(); await stopPoint('finale', g); }).then(async (how) => {
          if (how === 'refused' || how === 'left') return;
          const go = away();
          if (!go) { await finaleWord(g, 'free'); return; }
          await line('go_tree', 'hint', 4000);
          await go();
        });
      };
    });
    onward();
  };
}
