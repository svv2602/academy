import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { canvasFont, labelTexture } from '../../core/canvas-text';
import { damp } from '../../core/util';
import type { Game } from '../../game/context';
import type { WorldScope } from '../../game/scope';
import type { WorldTask } from '../../game/world';
import type { WorldTaskPlayer } from '../../game/worldtasks/play';
import { generateWeigh, showWeighInWorld, weighAngle, type WeighBody, type WeighSpec, type WeighView } from '../../game/worldtasks/weigh';
import type { SpokenKey } from '../../ui/strings';
import { ownHints } from './words';
import { SCALES_AT } from './layout';

/**
 * Leleka's scales with the feed on the shore (WORLD-32, src/game/worldtasks/weigh.ts), the deed of her chain: she asks,
 * and the task opens at the scales - a task in the foreground, so the conversation records its result in `measure`
 * exactly as it records a panel task's (src/game/dialogue.ts).
 *
 * Grey-build shapes: a post on a round foot, a beam, a pan hanging from each end. Opened, a bowl of feed with its mass
 * stands on the left pan as the child sees it; the weights - little kettlebells with their mass - stand in a row before
 * the scales, toward the child; at level 4 one already stands on the right pan. A tap on a weight in the row puts it on
 * the right pan, a tap on one on the pan takes it back; the beam swings by the two sides (`weighAngle`). A weight that
 * leaves no way to balance makes the scales rock and stays where it is. Balanced, the bowl and the weights stay on the
 * level scales until the next time.
 *
 * The lines (docs/worlds/world-6-lines.md), as the Sweet Land's scales (../sweet/scales.ts): Leleka asks as they open,
 * says the weights rock in place of the shared "try again" (the soft sound kept) and is pleased with the balance before
 * the conversation goes on (`leleka_scales_*`); the cat gives the scales' own hints (`reserve_scales_hint_*`).
 */
/** The cat's hints at the scales, a rung each. */
export const SCALES_HINTS = ['reserve_scales_hint_1', 'reserve_scales_hint_2', 'reserve_scales_hint_3'] as const;

/** The id of the step (not `measure`: that is the panel's measures, which stood in for it in step 1). */
export const SCALES_STEP = 'weigh';

const FACING = SCALES_AT.facing;
const FX = Math.sin(FACING), FZ = Math.cos(FACING);            // away from the child, across the scales
const RX = -Math.cos(FACING), RZ = Math.sin(FACING);           // to the child's right
const PIVOT_Y = 1.2;        // m: the beam's pivot over the ground
const HALF_BEAM = 1.15;     // m: from the pivot to the end of the beam where a pan hangs
const HANG = 0.55;          // m: a pan under the end of the beam
const PAN_R = 0.45;         // m: the radius of a pan
const POST_BACK = 0.25;     // m: the post stands this far beyond the middle, away from the child
const ROW = 1.35;           // m: the row of the weights before the post, toward the child
const ROW_GAP = 0.62;       // m between two weights of the row
const ON_PAN = 0.7;         // a weight on the pan is smaller than in the row: four fit across it
const PAN_GAP = 0.26;       // m between two weights on the pan
const TAP_R = 0.31;         // m: how big a weight is round where a tap is measured from (0.28 gave 46.7 px on a phone, src/game/worldtasks/frames.test.ts)
const FLY_S = 0.5;          // s of game time a weight takes between the row and the pan
const ROCK_S = 1.1;         // s the scales rock after a mistake
const TURN = 5;             // the beam's approach to its angle, per second
const FRAME_DEPTH = 2.6;    // m the frame takes in along the view (./core.ts taskFrame)
const LABEL_Y = 0.55;       // m: a weight's label over its foot
const LABEL_H = 0.3;        // m: the height of a weight's label (the bowl's a little bigger)

/** A point of the scales: `u` to the child's right, `v` away from the child, `y` over the ground at the post. */
function local(u: number, v: number, y: number, floor: number) {
  return new THREE.Vector3(SCALES_AT.x + RX * u + FX * v, floor + y, SCALES_AT.z + RZ * u + FZ * v);
}

/** A mass as the child reads it: «6 кг», «300 г». */
export const massText = (n: number, unit: WeighBody['unit']) => `${n} ${unit === 'kg' ? 'кг' : 'г'}`;

/**
 * A label of a mass on a small rounded card in the game's font; null with no canvas (a unit test). The card is light
 * blue, not near-white: a near-white card blurs under the bloom and its number goes pale (the first picture, 2026-12-11).
 */
function cardTexture(text: string): THREE.Texture | null {
  return labelTexture(192, 96, canvasFont(800, 58), text, (x) => {
    x.fillStyle = '#bfe0f5';
    x.beginPath(); x.roundRect(6, 6, 180, 84, 26); x.fill();
    x.fillStyle = '#123247'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 96, 52);
  });
}

/** A number as dots in rows of five (the second rung of the hint: the masses laid out as things); null with no canvas. */
function dotsTexture(n: number): { tex: THREE.Texture; aspect: number } | null {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const x = c?.getContext?.('2d');
  if (!c || !x) return null;
  const rows = Math.max(1, Math.ceil(n / 5));
  c.width = 5 * 28 + 12; c.height = rows * 28 + 12;
  x.fillStyle = 'rgba(255,250,242,0.92)'; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 12); x.fill();
  x.fillStyle = '#2e86c1';
  for (let i = 0; i < n; i++) { x.beginPath(); x.arc(20 + (i % 5) * 28, 20 + Math.floor(i / 5) * 28, 10, 0, Math.PI * 2); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, aspect: c.width / c.height };
}

export interface WeighDrawing extends WeighView {
  readonly group: THREE.Group;
  /** The beam's angle now (positive: the bowl's pan down). */
  readonly angle: number;
  /** The weights of the task now lying in the world, and the bowl. */
  readonly things: { bowl: THREE.Object3D | null; weights: THREE.Object3D[] };
  /** The task of `spec` is put on the scales (the things of an earlier one go). */
  load(spec: WeighSpec): void;
  update(dt: number, time: number): void;
  dispose(): void;
}

/** Draws the scales on the shore; empty and level until a task is loaded on them. */
export function drawWeigh(scene: THREE.Scene, groundY: (x: number, z: number) => number): WeighDrawing {
  const floor = groundY(SCALES_AT.x, SCALES_AT.z);
  const group = new THREE.Group();
  group.name = 'leleka-scales';
  const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
  const disposables: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };

  const pivot = local(0, POST_BACK, PIVOT_Y, floor);
  const wood = own(mat('#a8794f')), brass = own(mat('#d9b44a', { metalness: 0.3 }));
  const foot = new THREE.Mesh(own(new THREE.CylinderGeometry(0.4, 0.45, 0.1, 16)), wood);
  foot.position.copy(local(0, POST_BACK, 0.05, floor));
  const post = new THREE.Mesh(own(new THREE.CylinderGeometry(0.07, 0.09, PIVOT_Y, 10)), wood);
  post.position.copy(local(0, POST_BACK, PIVOT_Y / 2, floor));
  const beam = new THREE.Mesh(own(new THREE.BoxGeometry(HALF_BEAM * 2 + 0.1, 0.08, 0.08)), brass);
  beam.name = 'scales-beam';
  beam.position.copy(pivot);
  const panGeo = own(new THREE.CylinderGeometry(PAN_R, PAN_R * 0.75, 0.07, 20)), stringGeo = own(new THREE.CylinderGeometry(0.012, 0.012, HANG, 4));
  const pans = [0, 1].map((side) => {
    const p = new THREE.Mesh(panGeo, brass);
    p.name = `scales-pan-${side === 0 ? 'left' : 'right'}`;
    p.receiveShadow = true;
    const s = new THREE.Mesh(stringGeo, own(mat('#fffaf2')));
    return { p, s };
  });
  for (const m of [foot, post, beam]) m.castShadow = true;
  group.add(foot, post, beam, ...pans.flatMap((x) => [x.p, x.s]));
  const items = new THREE.Group();
  items.name = 'scales-things';
  group.add(items);
  scene.add(group);

  const across = new THREE.Vector3(RX, 0, RZ);
  let angle = 0, target = 0, time = 0, rockT0 = -Infinity;
  const endOf = (side: 0 | 1) => {
    const k = side === 0 ? -1 : 1;
    return pivot.clone().addScaledVector(across, k * HALF_BEAM * Math.cos(angle)).setY(pivot.y + k * HALF_BEAM * Math.sin(angle));
  };
  const panAt = (side: 0 | 1) => endOf(side).setY(endOf(side).y - HANG);
  const pose = () => {
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), endOf(1).sub(endOf(0)).normalize());
    for (const side of [0, 1] as const) {
      const e = endOf(side);
      pans[side].p.position.copy(e).setY(e.y - HANG);
      pans[side].s.position.copy(e).setY(e.y - HANG / 2);
    }
  };
  pose();

  // ----- the things of a task -----
  let body: WeighBody | null = null;
  let bowl: THREE.Group | null = null, weights: THREE.Group[] = [], fixed: THREE.Group[] = [];
  let lying: THREE.Vector3[] = [], onPan: boolean[] = [], dotSprites: THREE.Sprite[] = [];
  let itemDisposables: { dispose(): void }[] = [];
  let glowing: number | null = null;
  const flights = new Map<number, { from: THREE.Vector3; scale: number; t0: number; angle?: number }>();
  const iown = <T extends { dispose(): void }>(x: T) => { itemDisposables.push(x); return x; };
  const sprite = (tex: THREE.Texture | null, h: number, aspect = 2) => {
    const s = new THREE.Sprite(iown(new THREE.SpriteMaterial({ map: tex, depthTest: false, color: tex ? 0xffffff : 0xfffaf2 })));
    if (tex) iown(tex);
    s.scale.set(h * aspect, h, 1); s.renderOrder = 3;
    return s;
  };
  const clearItems = () => {
    items.clear();
    for (const d of itemDisposables) d.dispose();
    itemDisposables = [];
    bowl = null; weights = []; fixed = []; lying = []; onPan = []; dotSprites = []; glowing = null; flights.clear();
  };

  /** A kettlebell of the row: a body, a handle, its mass on a card over it. */
  const kettle = (n: number, unit: WeighBody['unit'], color: string) => {
    const g = new THREE.Group();
    const m = iown(mat(color, { emissive: '#ffd27a', emissiveIntensity: 0 }));
    const size = unit === 'g' ? 0.13 + 0.05 * Math.log10(n / 100 + 1) * 3 : 0.13 + 0.012 * Math.min(n, 12);
    const bell = new THREE.Mesh(iown(new THREE.SphereGeometry(size, 14, 10).scale(1, 0.85, 1)), m);
    bell.position.y = size * 0.85; bell.castShadow = true;
    const handle = new THREE.Mesh(iown(new THREE.TorusGeometry(size * 0.55, size * 0.14, 6, 14, Math.PI)), m);
    handle.position.y = size * 1.6;
    handle.rotation.y = FACING + Math.PI / 2;
    const label = sprite(cardTexture(massText(n, unit)), LABEL_H);
    label.position.y = LABEL_Y;
    g.add(bell, handle, label);
    g.userData = { n };
    return g;
  };
  /** The places on the right pan: the fixed weights first, then those put, side by side. */
  const onPanAt = (i: number) => {
    const ks = onPan.flatMap((o, k) => (o ? [k] : [])), slots = fixed.length + ks.length, k = fixed.length + ks.indexOf(i), p = panAt(1);
    return p.addScaledVector(across, (k - (slots - 1) / 2) * PAN_GAP).setY(p.y + 0.04);
  };
  const fixedAt = (k: number) => {
    const slots = fixed.length + onPan.filter(Boolean).length, p = panAt(1);
    return p.addScaledVector(across, (k - (slots - 1) / 2) * PAN_GAP).setY(p.y + 0.04);
  };

  function load(s: WeighSpec) {
    clearItems();
    body = s.body;
    const b = s.body;
    // the bowl of feed: a wide bowl, a heap of grain in it, its mass on a card over it
    bowl = new THREE.Group();
    bowl.name = 'scales-bowl';
    const dish = new THREE.Mesh(iown(new THREE.CylinderGeometry(0.3, 0.2, 0.16, 18, 1, true)), iown(mat('#3f7fbf', { side: THREE.DoubleSide })));
    dish.position.y = 0.08;
    const grain = new THREE.Mesh(iown(new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1)), iown(mat('#e0b85a')));
    grain.position.y = 0.12;
    const label = sprite(cardTexture(massText(b.bowl, b.unit)), LABEL_H * 1.2);
    label.position.y = 0.65;
    bowl.add(dish, grain, label);
    items.add(bowl);
    const COLORS = ['#5a6470', '#6b5a70', '#4f6b5a', '#706a4f', '#5a6f78'];
    fixed = b.fixed.map((n) => { const g = kettle(n, b.unit, '#8a8a8a'); g.scale.setScalar(ON_PAN); items.add(g); return g; });
    const n = b.weights.length;
    b.weights.forEach((w, i) => {
      const g = kettle(w, b.unit, COLORS[i % COLORS.length]);
      g.name = `scales-weight-${i}`;
      const p = local((i - (n - 1) / 2) * ROW_GAP, -ROW, 0, floor);
      p.y = groundY(p.x, p.z);
      lying.push(p); onPan.push(false);
      g.position.copy(p);
      weights.push(g); items.add(g);
    });
    // the dots of the second rung: high over the bowl, behind each weight - never on a number, which they would hide
    const away = new THREE.Vector3(FX, 0, FZ);
    const per = b.unit === 'g' ? 100 : 1;
    const dotsOver = (m: number, at: () => THREE.Vector3) => {
      const d = dotsTexture(m / per);
      const sp = sprite(d?.tex ?? null, 0.085 * Math.max(1, Math.ceil(m / per / 5)) + 0.05, d?.aspect ?? 1);
      sp.visible = false; sp.userData.at = at;
      dotSprites.push(sp); items.add(sp);
    };
    dotsOver(b.bowl, () => { const p = panAt(0); return p.setY(p.y + 1.0); });
    b.weights.forEach((w, i) => dotsOver(w, () => (onPan[i] ? onPanAt(i) : lying[i].clone()).addScaledVector(away, 0.5).setY((onPan[i] ? onPanAt(i) : lying[i]).y + 0.85)));
    target = weighAngle(b, []);
    place();
  }

  /** Every weight where it is now: in the row, on the pan, or on its way between them (an arc). */
  function place() {
    if (bowl) bowl.position.copy(panAt(0)).setY(panAt(0).y + 0.04);
    fixed.forEach((g, k) => g.position.copy(fixedAt(k)));
    weights.forEach((g, i) => {
      const to = onPan[i] ? onPanAt(i) : lying[i], f = flights.get(i), size = onPan[i] ? ON_PAN : 1;
      g.rotation.z = 0;
      if (!f) {
        g.position.copy(to); g.scale.setScalar(size);
        // the lit weight of the third rung: it hops and swells a little
        if (i === glowing) { g.position.y += 0.06 + Math.abs(Math.sin(time * 5)) * 0.08; g.scale.setScalar(size * (1.12 + 0.06 * Math.sin(time * 6))); }
        return;
      }
      if (f.t0 < 0) f.t0 = time;
      const k = Math.min(1, (time - f.t0) / FLY_S), e = k * k * (3 - 2 * k);
      g.position.lerpVectors(f.from, to, e);
      g.position.y += Math.sin(e * Math.PI) * 0.4;
      g.scale.setScalar(THREE.MathUtils.lerp(f.scale, size, e));
      // the beam swings once the weight has landed on the pan, or as soon as it has left it
      if (k >= 1) { flights.delete(i); if (f.angle !== undefined) target = f.angle; }
    });
    for (const s of dotSprites) s.position.copy((s.userData.at as () => THREE.Vector3)());
  }

  const drawing: WeighDrawing = {
    group,
    get angle() { return angle; },
    get things() { return { bowl, weights: [...weights] }; },
    get center() { return local(0, -0.45, 1.1, floor); },
    facing: FACING,
    get extent() { return { side: HALF_BEAM + PAN_R + 0.15, depth: FRAME_DEPTH }; },
    weight: (i) => {
      const g = weights[i];
      const k = g ? g.scale.x : 1;
      return { pos: g ? g.position.clone().setY(g.position.y + LABEL_Y * k * 0.6) : new THREE.Vector3(), r: TAP_R * k };
    },
    move(i, on, a) {
      const g = weights[i];
      if (!body || !g || onPan[i] === on) return;
      flights.set(i, { from: g.position.clone(), scale: g.scale.x, t0: -1, angle: on ? a : undefined });
      if (!on) target = a;
      onPan[i] = on;
      // the others on the pan make room (or close up)
      for (const [k, o] of onPan.entries()) if (o && k !== i && !flights.has(k)) flights.set(k, { from: weights[k].position.clone(), scale: weights[k].scale.x, t0: -1 });
    },
    rock: () => { rockT0 = -1; },
    dots: (on) => { for (const s of dotSprites) s.visible = on; },
    glow: (i) => { glowing = i; },
    clear: (solved) => {
      if (!solved) { clearItems(); body = null; target = 0; return; }
      for (const [i, g] of weights.entries()) if (!onPan[i]) g.visible = false;
      for (const s of dotSprites) s.visible = false;
      glowing = null;
    },
    load,
    update(dt, t) {
      time = t;
      if (rockT0 < 0) rockT0 = t;
      angle += (target - angle) * damp(TURN, dt);
      if (Math.abs(target - angle) < 1e-4) angle = target;
      // the gentle rocking of a mistake: a fading sway over the angle the weights give
      const r = t - rockT0;
      const sway = r < ROCK_S ? Math.sin(r * 14) * 0.09 * (1 - r / ROCK_S) : 0;
      const keep = angle;
      angle = keep + sway;
      pose();
      place();
      angle = keep;
      weights.forEach((g, i) => {
        const m = (g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.emissiveIntensity = i === glowing ? 0.6 + 0.35 * Math.sin(t * 6) : 0;
      });
    },
    dispose() {
      clearItems();
      scene.remove(group);
      for (const d of disposables) d.dispose();
    },
  };
  return drawing;
}

export interface WeighStep extends WorldTask {
  readonly drawing: WeighDrawing;
  readonly spec: WeighSpec | null;
  update(dt: number, time: number): void;
  dispose(): void;
}

/**
 * The step of Leleka's chain: a task in the foreground (`run`) on every level of «Маса» - the conversation records it in
 * `measure` as a panel task (src/game/dialogue.ts). `player`: the shared player of tasks in the world.
 */
export function createWeigh(g: Game, player: WorldTaskPlayer, scope: WorldScope): WeighStep {
  const drawing = drawWeigh(g.scene, g.groundY);
  // the post is solid: she walks round the scales, not through them
  g.ground.block(SCALES_AT.x + FX * POST_BACK, SCALES_AT.z + FZ * POST_BACK, 0.45);
  let spec: WeighSpec | null = null;
  return {
    skill: 'measure',
    inWorld: () => true,
    get drawing() { return drawing; },
    get spec() { return spec; },
    run(n, level) {
      spec = generateWeigh(level, g.rng);
      drawing.load(spec);
      const hooks = ownHints(g.hooksFor(n.def.emoji), SCALES_HINTS);
      const show = showWeighInWorld({ ...spec, prompt: 'leleka_scales_start' }, drawing, {
        ...hooks,
        prompt: (key) => { void g.speech.line(key as SpokenKey, 'task', 0, n.def.emoji); },
        wrong: () => { sfx('soft'); return g.speech.line('leleka_scales_tip', 'task', 0, n.def.emoji); },
      }, { reach: g.touch ? 70 : 46, scope });
      // level: Leleka is pleased before the conversation goes on - a line of the task, which is still open here
      return player.play(show).then(async (res) => {
        if (res.solved) await g.speech.line('leleka_scales_ok', 'task', 0, n.def.emoji);
        return res;
      }).finally(() => { spec = null; });
    },
    update: (dt, time) => drawing.update(dt, time),
    dispose: () => drawing.dispose(),
  };
}

