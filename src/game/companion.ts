import * as THREE from 'three';
import type { Game } from './context';
import { CAT_RUN_MAX, CAT_WALK_BACK, CAT_WALK_MAX, GROUND, followSpeed, pace, paceFollower, speedometer } from './stride';
import { catLift } from './water';
import { CAT_RACE, catRaceOf } from './cat-race';

/** The cat's height, m (the model is scaled to it; the customer chose 0.75 for the Meshy cat on 2026-11-19). */
export const CAT_HEIGHT = 0.75;
/** Where a tap on the cat aims, m over its feet: the middle of its body (src/game/player.ts, tools/shot.mjs). */
export const CAT_TAP_Y = 0.35;

/** The cat in the frame (ARCH-05; the cat itself is made by createGame): it keeps to the heroine's side. */
export function createCompanion(g: Game): { update(dt: number): void } {
  const { hero, cat, groundY } = g;
  const v = new THREE.Vector3();
  const real = speedometer();   // the cat's speed over the ground as it is
  const steps = paceFollower();  // its pace, smoothed in time
  let running = false, moving = '';   // the walking clip it plays now
  // the walking clip the follow last gave it, kept through a scene: a scene that began while the cat walked and gave it
  // no clip of its own would leave it running on the spot once it is there (a talk to the crab, 2026-11-22)
  let mine = '';
  return {
    update: (dt) => {
      const hp = hero.root.position, cp = cat.root.position;
      // beside the heroine; during a task in the world, at the place its frame gives (off the task, src/game/worldtasks/core.ts)
      const at = g.camTask?.catAt;
      // the catch-up with the cat (./cat-race.ts): after her at its own speed, sitting where it touched her, glad at the end
      const mood = at ? null : catRaceOf(g)?.cat() ?? null;
      // glad: round in front of her, where the camera looks, and dancing there
      const front = mood === 'glad' ? v.set(hp.x + Math.sin(hero.heading) * 1.3, 0, hp.z + Math.cos(hero.heading) * 1.3) : null;
      if (mood === 'sit' || (front && Math.hypot(front.x - cp.x, front.z - cp.z) <= 0.45)) {
        real(cp.x, cp.z, dt); running = false; mine = ''; moving = '';
        if (!g.busy) cat.play(mood === 'glad' ? 'Dance' : 'Idle', 0.3);
        cat.face(Math.atan2(hp.x - cp.x, hp.z - cp.z), dt, 6);
        cp.y = groundY(cp.x, cp.z) + catLift(g);
        return;
      }
      if (mood === 'glad') { /* v is the place in front of her, set above */ }
      else if (mood === 'chase') v.set(hp.x, 0, hp.z);
      else if (at) v.set(at.x, 0, at.z);
      else v.set(hp.x + Math.cos(hero.heading) * 0.9 - Math.sin(hero.heading) * 0.6, 0, hp.z - Math.sin(hero.heading) * 0.9 - Math.cos(hero.heading) * 0.6);
      const cd = Math.hypot(v.x - cp.x, v.z - cp.z);
      // g.busy is read live: a scene started earlier in this frame already holds the cat's clips.
      if (cd > 0.45) {
        const follow = mood === 'chase' ? CAT_RACE.speed : mood === 'glad' ? CAT_RACE.gladSpeed : followSpeed(cd);
        const cs = follow * dt;
        cp.x += ((v.x - cp.x) / cd) * Math.min(cs, cd); cp.z += ((v.z - cp.z) / cd) * Math.min(cs, cd);
        const speed = real(cp.x, cp.z, dt);
        cat.face(Math.atan2(v.x - cp.x, v.z - cp.z), dt, 8);
        // as the pet (src/game/pets.ts): the clip by the speed it is going to, running above a walking pace of
        // CAT_WALK_MAX and walking again only below CAT_WALK_BACK; the pace by the speed it goes at, smoothed in time
        running = Math.max(speed, follow) / GROUND.catWalk > (running ? CAT_WALK_BACK : CAT_WALK_MAX);
        const [clip, target] = running ? ['Run', pace(speed, GROUND.catRun, CAT_RUN_MAX)] : ['Walk', pace(speed, GROUND.catWalk, CAT_WALK_MAX)];
        if (!g.busy) { cat.play(clip, 0.3, moving !== clip ? steps.reset(target) : steps.next(target, dt)); moving = clip; mine = clip; }
      } else {
        real(cp.x, cp.z, dt); running = false;
        if (!g.busy || (mine && cat.playing === mine)) { cat.play('Idle', 0.3); moving = ''; }
        mine = '';
        cat.face(hero.heading, dt, 4);
      }
      if (g.busy) moving = '';
      cp.y = groundY(cp.x, cp.z) + catLift(g);   // under water in its bubble, carried at her height (src/game/water.ts)
    },
  };
}
