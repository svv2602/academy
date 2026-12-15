/**
 * The star flower in the world (./star-flower.ts has the arc, the rings and the rules of the day): a big flower by the
 * spawn meadow, its button «🌸 Летіти» (the first flight of the day) or «🌸 Летіти · 5 ⭐», «Треба 5 ⭐» without them.
 * Pressed, she is lifted to the flower's head and flies along the arc; the stick or the arrow keys (A, D) move her across
 * it, a ring she passes through is a star, a ring she misses is nothing at all. A cross (or Esc) lands her at once and
 * what she caught stays. At the end she lands softly by the flower and a «+N ⭐» shows for a moment.
 *
 * She is held (`g.busy`) the whole time, as in the tour of the world (src/game/flyover.ts), so the game's own stick is
 * dropped every frame; the flight reads her fingers and keys itself. Our own figures (src/core/style.ts colours baked in
 * the vertices), no shadow: the flower is one mesh, the nine rings one instanced mesh drawn only in the air.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { sfx } from '../../core/audio';
import { angleDiff, damp } from '../../core/util';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { dayKey } from '../../game/playtime';
import { CAPS, DRAW_R, placed as mush } from './mushrooms';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import { el, setAct } from '../../ui/ui';
import {
  BUTTON_R, FLIGHT_S, FLOWER, HEAD_H, LAND_S, LIFT_S, PRICE, RING_OFF, RING_R, STEER, arcAt, canFly, caught, follow, landed, moodOf, payFlight, placeOf, rings,
} from './star-flower';

const C = { stem: '#4f9b4a', leaf: '#62b85a', petal: '#ff8fc7', petal2: '#ffb7dd', heart: '#ffd24a', ring: '#ffd84a' };
const PETALS = 10;
/** m: the flower is drawn from this near. */
const SEEN_R = 70;

function paint(geo: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(colour), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  return g;
}

/** The flower, its foot at the origin: a stem, two leaves, a head of PETALS petals facing the spawn and a golden heart. */
export function flowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    paint(new THREE.CylinderGeometry(0.2, 0.3, HEAD_H, 7).translate(0, HEAD_H / 2, 0), C.stem),
    paint(new THREE.SphereGeometry(0.7, 6, 4).scale(1.5, 0.28, 0.6).rotateZ(0.5).translate(0.85, 1.0, 0), C.leaf),
    paint(new THREE.SphereGeometry(0.6, 6, 4).scale(1.4, 0.26, 0.55).rotateZ(-0.45).rotateY(2.6).translate(-0.7, 1.7, 0.45), C.leaf),
  ];
  // the head leans a little to the south-west (to the spawn), its petals in a ring round the heart
  const heads: THREE.BufferGeometry[] = [paint(new THREE.SphereGeometry(0.62, 10, 8).scale(1, 1, 0.7).translate(0, 0, 0.18), C.heart)];
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * Math.PI * 2;
    heads.push(paint(new THREE.SphereGeometry(0.62, 7, 5).scale(0.62, 1.15, 0.3).translate(0, 1.15, 0).rotateZ(-a), i % 2 ? C.petal : C.petal2));
  }
  const h = mergeGeometries(heads, false)!;
  h.scale(1.5, 1.5, 1.5);   // a big flower: the landmark of the meadow, its head in the frame from the first steps
  h.rotateX(Math.PI / 2 - 0.5);   // the face up and towards the spawn, not straight up
  h.rotateY(0.55);
  h.translate(0, HEAD_H + 0.25, 0);
  parts.push(h);
  const m = mergeGeometries(parts, false)!;
  m.computeBoundingSphere();
  return m;
}

/** The ring: a torus across the heading, lying in x-y with its hole along z. */
export const ringGeometry = (): THREE.BufferGeometry => new THREE.TorusGeometry(RING_R, 0.13, 6, 20);

export interface StarFlowerHost {
  readonly g: Game;
  readonly ws: WorldState;
}

export function createStarFlower({ g, ws }: StarFlowerHost, scope: WorldScope) {
  const ground = g.groundY(FLOWER.x, FLOWER.z);
  const flower = new THREE.Mesh(flowerGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: '#ff6fb1', emissiveIntensity: 0.12 }));
  flower.position.set(FLOWER.x, ground, FLOWER.z);
  flower.castShadow = false; flower.name = 'star-flower';
  g.scene.add(flower);
  g.ground.block(FLOWER.x, FLOWER.z, FLOWER.stem + 0.2);

  const all = rings();
  const ringMesh = new THREE.InstancedMesh(ringGeometry(), new THREE.MeshStandardMaterial({ color: C.ring, emissive: '#ffb300', emissiveIntensity: 0.7, roughness: 0.4 }), all.length);
  ringMesh.frustumCulled = false; ringMesh.castShadow = false; ringMesh.visible = false; ringMesh.name = 'star-rings';
  g.scene.add(ringMesh);

  type Phase = 'idle' | 'lift' | 'fly' | 'land';
  let phase: Phase = 'idle', t = 0, u = 0, o = 0, caughtN = 0, stick = 0, gone = false, lean = 0, clock = 0;
  const judged: (null | 'got' | 'miss')[] = all.map(() => null), shown: number[] = all.map(() => 1), past: number[] = all.map(() => 0);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  const today = () => dayKey(new Date());
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  // ---- the controls of the flight: her fingers and keys, read here (the game's stick is dropped while she is held)
  let x0: number | null = null, keyAxis = 0;
  const keys = new Set<string>();
  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement | null)?.closest?.('#flowerOver')) return;
    e.preventDefault(); e.stopPropagation(); x0 = e.clientX;
  };
  const onMove = (e: PointerEvent) => { if (x0 !== null) stick = Math.max(-1, Math.min(1, (e.clientX - x0) / 70)); };
  const onUp = () => { x0 = null; stick = 0; };
  const onKey = (e: KeyboardEvent) => {
    if (e.code === 'Escape') { if (e.type === 'keydown') { e.preventDefault(); e.stopPropagation(); land(); } return; }
    const k = e.code;
    if (k === 'ArrowLeft' || k === 'KeyA' || k === 'ArrowRight' || k === 'KeyD') {
      if (e.type === 'keydown') keys.add(k); else keys.delete(k);
      keyAxis = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      e.preventDefault(); e.stopPropagation();
    }
  };
  let over: HTMLElement | null = null, gain: HTMLElement | null = null;
  const hide = [el.joy, el.btnJump, el.btnDown], was: boolean[] = [];
  /** The fingers and keys of the flight, through the scope (it takes them off with the world). */
  let stops: (() => void)[] = [];
  const listen = (on: boolean) => {
    for (const stop of stops) stop();
    stops = [];
    if (!on) return;
    stops = [
      scope.on(window, 'pointerdown', onDown, { capture: true }), scope.on(window, 'pointermove', onMove), scope.on(window, 'pointerup', onUp), scope.on(window, 'pointercancel', onUp),
      scope.on(window, 'keydown', onKey, { capture: true }), scope.on(window, 'keyup', onKey, { capture: true }),
    ];
  };
  const overlay = () => {
    over = document.createElement('div'); over.id = 'flowerOver';
    over.style.cssText = 'position:fixed;top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));z-index:30;';
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = '✕'; b.setAttribute('aria-label', '✕');
    b.style.cssText = 'width:52px;height:52px;border-radius:50%;border:3px solid #fff;background:rgba(40,30,70,.55);color:#fff;font-weight:700;font-size:26px;line-height:1;font-family:inherit;touch-action:manipulation;';
    b.onclick = () => land();
    over.appendChild(b); document.body.appendChild(over);
  };
  const showGain = (n: number) => {
    if (n <= 0 || gone) return;
    gain = document.createElement('div');
    gain.textContent = `+${n} ⭐`;
    gain.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,0);z-index:30;font-weight:800;font-size:54px;line-height:1;font-family:inherit;color:#ffe066;text-shadow:0 3px 0 #b8860b,0 0 18px #ffb300;pointer-events:none;transition:opacity .8s,transform 1.6s;opacity:1;';
    document.body.appendChild(gain);
    const gg = gain;
    scope.timeout(() => { gg.style.transform = 'translate(-50%,-40px)'; }, 30);
    scope.timeout(() => { gg.style.opacity = '0'; }, 1400);
    scope.timeout(() => gg.remove(), 2400);
  };

  function start() {
    if (phase !== 'idle' || g.busy || !canFly(g.save, ws, today()) || !payFlight(g.save, ws, today())) return;
    g.persist();
    g.busy = true; g.auto = null; setAct(null);
    hide.forEach((e, i) => { was[i] = e.classList.contains('hidden'); e.classList.add('hidden'); });
    listen(true); overlay();
    g.camOverride = 8; g.camPitchMin = 0.3;
    from.copy(g.hero.root.position);
    phase = 'lift'; t = 0; u = 0; o = 0; caughtN = 0; stick = 0; keyAxis = 0; keys.clear(); lean = 0;
    judged.fill(null); shown.fill(1); past.fill(0);
    ringMesh.visible = true;
    g.hero.play('Jump', 0.15);
    sfx('pop');
  }

  /** Lands where she is - at once, softly, by the flower; what she caught stays. */
  function land() {
    if (phase === 'idle' || phase === 'land') return;
    phase = 'land'; t = 0; from.copy(g.hero.root.position);
    const a = arcAt(1);
    to.set(a.x, g.groundY(a.x, a.z), a.z);
  }

  function finish() {
    phase = 'idle';
    listen(false);
    over?.remove(); over = null;
    hide.forEach((e, i) => e.classList.toggle('hidden', was[i]));
    g.camOverride = null; g.camPitchMin = null;
    ringMesh.visible = false;
    g.hero.model.rotation.z = 0;
    g.hero.root.position.copy(to);
    g.hero.play('Idle', 0.2);
    g.busy = false;
    landed(ws, today());
    g.persist();
    sfx('soft');
    showGain(caughtN);
  }

  scope.own(() => {
    gone = true;
    if (phase !== 'idle') { listen(false); over?.remove(); hide.forEach((e, i) => e.classList.toggle('hidden', was[i])); g.camOverride = null; g.camPitchMin = null; g.hero.model.rotation.z = 0; g.busy = false; }
    gain?.remove();
    g.scene.remove(flower, ringMesh);
    flower.geometry.dispose(); (flower.material as THREE.Material).dispose();
    ringMesh.geometry.dispose(); (ringMesh.material as THREE.Material).dispose(); ringMesh.dispose();
  });

  const here = new THREE.Vector3(FLOWER.x, ground, FLOWER.z);
  const spot = (label: 'flower_go' | 'flower_go_paid' | 'flower_short', on: () => boolean, run: () => void): Spot => ({ pos: here, r: BUTTON_R, label, on: () => phase === 'idle' && !g.busy && on(), run });
  const spots: Spot[] = [
    spot('flower_go', () => moodOf(ws, today()) !== 'paid', start),
    spot('flower_go_paid', () => moodOf(ws, today()) === 'paid' && g.save.stars >= PRICE, start),
    spot('flower_short', () => moodOf(ws, today()) === 'paid' && g.save.stars < PRICE, () => { sfx('soft'); }),
  ];

  function draw(dt: number) {
    clock += dt;
    for (let i = 0; i < all.length; i++) {
      const r = all[i];
      if (judged[i]) past[i] += dt;
      const gone = judged[i] === 'got' ? Math.max(0, 1 - past[i] / 0.25) : judged[i] === 'miss' ? Math.max(0, 1 - Math.max(0, past[i] - 0.8) / 0.6) : 1;
      shown[i] = gone;
      const pulse = 1 + 0.05 * Math.sin(clock * 4 + i);
      q.setFromAxisAngle(up, r.heading);
      pos.set(r.x, r.y, r.z); sc.setScalar(Math.max(0.0001, gone * pulse));
      ringMesh.setMatrixAt(i, mat.compose(pos, q, sc));
    }
    ringMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    spots,
    update(dt: number) {
      if (gone) return;
      // far from them the flower and the mushrooms are not drawn (a call each): the flower is the landmark of the meadow, seen from afar
      const p = g.hero.root.position;
      flower.visible = Math.hypot(p.x - FLOWER.x, p.z - FLOWER.z) < SEEN_R;
      if (mush.mesh) mush.mesh.visible = Math.hypot(p.x - CAPS[0].x, p.z - CAPS[0].z) < DRAW_R;
      if (phase === 'idle') return;
      const hero = g.hero, cam = g.cam;
      t += dt;
      if (phase === 'lift') {
        const k = Math.min(1, t / LIFT_S), e = k * k * (3 - 2 * k), a = placeOf(0, 0);
        to.set(a.x, a.y, a.z);
        hero.root.position.lerpVectors(from, to, e);
        hero.heading = hero.root.rotation.y = a.heading;
        if (k >= 1) { phase = 'fly'; t = 0; }
      } else if (phase === 'fly') {
        u = Math.min(1, t / FLIGHT_S);
        o = follow(o, Math.abs(keyAxis) > 0.01 ? keyAxis : stick, dt);
        const p = placeOf(u, o);
        hero.root.position.set(p.x, p.y, p.z);
        hero.heading = hero.root.rotation.y = p.heading;
        for (let i = 0; i < all.length; i++) {
          if (judged[i] || u < all[i].u) continue;
          if (caught(o, RING_OFF[i])) {
            judged[i] = 'got'; caughtN++;
            g.addStars(1, hero.root.position.clone().setY(hero.root.position.y + 1));
          } else judged[i] = 'miss';   // nothing: no sound, no word
        }
        if (u >= 1) land();
      } else {
        const k = Math.min(1, t / (LAND_S + 0.4)), e = k * k * (3 - 2 * k);
        hero.root.position.lerpVectors(from, to, e);
        if (k >= 1) { finish(); draw(dt); return; }
      }
      // she leans into the way she goes: by how fast the cross offset moves, and levels out again
      const side = phase === 'fly' ? (follow(o, Math.abs(keyAxis) > 0.01 ? keyAxis : stick, 0.05) - o) / 0.05 : 0;
      lean += (Math.max(-0.5, Math.min(0.5, -side * 0.12)) - lean) * damp(10, dt);
      hero.model.rotation.z = lean;
      // the camera behind her, along the arc
      const want = hero.heading + Math.PI;
      cam.yaw += angleDiff(want, cam.yaw) * damp(4, dt);
      draw(dt);
    },
    /** ?debug: the walkthrough's levers. */
    debug: {
      start, land,
      state: () => ({ phase, u, o, caught: caughtN, mood: moodOf(ws, today()) }),
      steer: (v: number) => { stick = Math.max(-1, Math.min(1, v)); },
      /** The rings she has, and where. */
      rings: () => all.map((r) => ({ x: r.x, y: r.y, z: r.z })),
      max: STEER,
      flight: FLIGHT_S,
    },
  };
}
