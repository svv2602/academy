import * as THREE from 'three';
import { uTime } from '../core/materials';
import type { Game } from './context';
import { glowTex } from './fx';
import { GUIDE } from '../core/tuning';
import { askedTime, goalIsNew, guideShows, guideState, progressOf } from './guide-rule';

/**
 * The guide (ARCH-05): a beam of light over the next goal and a trail of sparkles from the heroine towards it. The same
 * in every world (the customer's «ок» of 2026-12-07, src/game/guide-rule.ts): a new goal shown for a while and faded
 * out, then nothing while she makes progress, a short flash towards the goal after a long while with none; a tap on the
 * cat shows the whole trail.
 */
export function createGuide(g: Game): { update(time: number, target: THREE.Vector3 | null): void } {
  const { scene, hero, groundY } = g;
  let last = -1, world = '', key = -1, goal: { x: number; z: number } | null = null;
  const uA = { value: 1 };
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.7, 14, 20, 1, true),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { uTime, uA },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; uniform float uA; varying vec2 vUv; void main(){ float a = uA * pow(1.0 - vUv.y, 2.0) * (0.2 + 0.07 * sin(uTime * 3.0 + vUv.y * 20.0)); gl_FragColor = vec4(vec3(1.0, 0.9, 0.55) * a, 1.0); }',
    }));
  beacon.name = 'guide-beacon';
  scene.add(beacon);
  const trailN = 12, trailPos = new Float32Array(trailN * 3);
  const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trailMat = new THREE.PointsMaterial({ map: glowTex, size: 0.55, color: '#ffe89a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const trail = new THREE.Points(trailGeo, trailMat);
  trail.frustumCulled = false; scene.add(trail);

  return {
    // `target` is null while a scene holds the controls or before the start: the guide hides then.
    update: (time, target) => {
      const hp = hero.root.position;
      // the time with no progress: game time while she is free and has a goal; a new world or any progress starts it again
      const now = progressOf(g.save, g.ws), dt = last >= 0 ? Math.max(0, Math.min(0.25, time - last)) : 0;
      if (g.world.id !== world) { goal = null; guideState.fresh = Infinity; }
      if (g.world.id !== world || now !== key) { world = g.world.id; key = now; guideState.quiet = 0; }
      else if (target) guideState.quiet += dt;
      // a new goal (the first of a world, or one more than a step away from the goal of the frame before - a moving goal
      // is the same): its time starts; the time with no goal (a scene, a task) is not counted
      if (target) {
        if (goalIsNew(goal, target)) guideState.fresh = 0; else guideState.fresh += dt;
        goal = { x: target.x, z: target.z };
      }
      last = time;
      const askedAt = askedTime(time), askedFor = askedAt >= 0 && time >= askedAt ? time - askedAt : null;
      guideState.asked = askedFor !== null && askedFor < GUIDE.askedS;
      guideState.choice = g.save.hints ?? 'world';
      const { show, a } = target ? guideShows(guideState.fresh, guideState.quiet, askedFor, guideState.choice) : { show: null, a: 0 };
      guideState.show = show; guideState.a = a;
      // in a room the beam would stand between the camera and her: the trail alone
      beacon.visible = show === 'trail' && !g.world.indoors?.(hp.x, hp.z);
      trail.visible = show !== null;
      uA.value = a; trailMat.opacity = a;
      if (target && show) {
        beacon.position.set(target.x, groundY(target.x, target.z) + 7, target.z);
        const dx = target.x - hp.x, dz = target.z - hp.z, d = Math.hypot(dx, dz) || 1, len = Math.min(d, show === 'flash' ? GUIDE.flashM : 14);
        for (let i = 0; i < trailN; i++) {
          const f = ((i / trailN + time * 0.35) % 1) * len, x = hp.x + (dx / d) * f, z = hp.z + (dz / d) * f;
          trailPos.set([x, groundY(x, z) + 0.6 + Math.sin(time * 4 + i) * 0.2, z], i * 3);
        }
        trailGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
