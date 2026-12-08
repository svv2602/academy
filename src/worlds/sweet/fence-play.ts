/**
 * Imbir and the case of the bitten fence in the world (the rule and the places: ./fence.ts). His gingerbread fence before
 * his house is one mesh of vertex colours (no shadow): its planks, the bites while the case is open, the round windows
 * she set after it. Once his chain is done the action button «🔍 Роздивитися планки» before it: Imbir, icing on his
 * cheek, sets out to find who bit it (`imbir_fence_ask`); the three bitten planks float out before her, the cat
 * (`sweet_fence_try`); a tap on one and on another puts them together - the pair makes a round window and Zheleyka's nose
 * peeps through it (`imbir_fence_nose`), a pair that does not fit sways back. Imbir owns up (`imbir_fence_own`), the icing
 * is gone; the cat (`sweet_fence_windows`): a tap on a plank of the fence puts a window in it or takes it away, «✅ Готово»
 * keeps them (the world's mark `fence`); Imbir behind the fence hands a cookie out through one (`imbir_fence_cookie`).
 * Walked off before «✅ Готово» - it starts over.
 */
import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { propMaterial } from '../../core/materials';
import type { WorldState } from '../../core/save';
import type { Game } from '../../game/context';
import { markOf, setMark } from '../../game/marks';
import { dayKey } from '../../game/playtime';
import type { Spot } from '../../game/player';
import type { WorldScope } from '../../game/scope';
import type { Npc } from '../../game/world';
import { t, type SpokenKey } from '../../ui/strings';
import {
  BEAUTY, BITTEN, BITTEN_PAIR, FENCE, FENCE_MARK, LOOK_AT, LOOK_R, PLANKS, PLANK_H, PLANK_W, fenceDue, fits, givenUp, plankAt, windowsOf, windowsValue,
  type Phase,
} from './fence';
import { perform } from '../../game/hero-acts';

export const FENCE_LINES = {
  ask: 'imbir_fence_ask', try: 'sweet_fence_try', nose: 'imbir_fence_nose', own: 'imbir_fence_own', windows: 'sweet_fence_windows', cookie: 'imbir_fence_cookie', again: 'imbir_fence_again',
} as const satisfies Record<string, SpokenKey>;
const IMBIR = '🍪';
/** px: how near a tap takes a plank. */
const REACH = { touch: 70, mouse: 50 } as const;
/** m: the planks of the case float this high, this far before the fence. */
const FLOAT_Y = 1.25, FLOAT_OUT = 1.1;
const GINGER = '#c8834a', DARK = '#7a4a26', ICING = '#ffffff', HOLE = '#3a2416';

type Part = [THREE.BufferGeometry, string];
const coloured = (parts: Part[]) => {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const [g0, c] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0, k = new THREE.Color(c);
    pos.push(...g.getAttribute('position').array); nor.push(...g.getAttribute('normal').array);
    for (let i = 0; i < g.getAttribute('position').count; i++) col.push(k.r, k.g, k.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
};
/** A plank at x 0, its foot at y 0, facing ±z: gingerbread with icing on its pointed top; its bite, its window. */
function plankParts(x: number, o: { bite?: 'left' | 'right' | 'beauty'; window?: boolean }): Part[] {
  const w = PLANK_W - 0.04, parts: Part[] = [
    [new THREE.BoxGeometry(w, PLANK_H, 0.08).translate(x, PLANK_H / 2, 0), GINGER],
    [new THREE.ConeGeometry(w / 2, 0.16, 4).rotateY(Math.PI / 4).translate(x, PLANK_H + 0.08, 0), ICING],
  ];
  // a bite: a dark half-round into the plank from its edge, both faces (the pair's edges face each other)
  // (a face turned to -z is the circle turned round: its half goes the other way, so the other half is taken)
  const half = (cx: number, inwardRight: boolean) => [-0.045, 0.045].map((z): Part => {
    const front = z > 0, start = inwardRight === front ? -Math.PI / 2 : Math.PI / 2;
    return [new THREE.CircleGeometry(0.11, 10, start, Math.PI).rotateY(front ? 0 : Math.PI).translate(cx, 0.55, z), HOLE];
  });
  if (o.bite === 'left') parts.push(...half(x - w / 2 + 0.001, true));
  if (o.bite === 'right') parts.push(...half(x + w / 2 - 0.001, false));
  if (o.bite === 'beauty') parts.push(...[-0.045, 0.045].map((z): Part => [new THREE.CircleGeometry(0.06, 5).rotateY(z < 0 ? Math.PI : 0).translate(x, 0.72, z), HOLE]));
  if (o.window) for (const z of [-0.045, 0.045]) {
    parts.push([new THREE.CircleGeometry(0.12, 12).rotateY(z < 0 ? Math.PI : 0).translate(x, 0.5, z), HOLE]);
    parts.push([new THREE.TorusGeometry(0.13, 0.018, 3, 12).translate(x, 0.5, z), ICING]);
  }
  return parts;
}

export interface FenceHost {
  readonly g: Game;
  readonly ws: WorldState;
  readonly imbir: Npc;
  readonly chainDone: () => boolean;
  /** Another of his scenes goes on (hide-and-seek): the case waits. */
  readonly busy: () => boolean;
  /** The windows are set (the world gives him his new word of a meeting again). */
  readonly done: () => void;
}

export function createFencePlay(host: FenceHost, scope: WorldScope) {
  const { g, ws, imbir } = host;
  const mat = propMaterial(0, { roughness: 0.85, flatShading: true });
  const fence = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  fence.name = 'imbir-fence';
  g.scene.add(fence);
  const floats = BITTEN.map((i) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), mat); m.name = `fence-plank-${i}`; m.visible = false; g.scene.add(m); return m; });
  const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0).scale(1, 0.7, 0.6), new THREE.MeshStandardMaterial({ color: ICING, roughness: 0.4 }));
  drop.name = 'imbir-icing'; drop.position.set(0.12, 1.05, 0.12); drop.visible = false;
  imbir.actor.root.add(drop);
  const nose = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1).scale(1, 0.85, 0.7), new THREE.MeshStandardMaterial({ color: '#7fe3a0', roughness: 0.3, transparent: true, opacity: 0.9 }));
  nose.name = 'zheleyka-nose'; nose.visible = false; g.scene.add(nose);
  const cookie = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e0a060', roughness: 0.8 }));
  cookie.name = 'fence-cookie'; cookie.visible = false; g.scene.add(cookie);
  let gone = false;
  scope.own(() => {
    gone = true;
    for (const m of [fence, ...floats, nose, cookie]) { m.removeFromParent(); m.geometry.dispose(); }
    drop.removeFromParent(); drop.geometry.dispose();
    for (const m of [nose, cookie, drop]) (m.material as THREE.Material).dispose();
    mat.dispose();
  });

  const v = () => markOf(ws, FENCE_MARK)?.v ?? null;
  const due = () => host.chainDone() && fenceDue(true, v());
  let phase: Phase = 'idle', picked: number | null = null, joined = false, k = 0, said: string[] = [], run = 0;
  let windows: number[] = windowsOf(v()) ?? [];
  const home = imbir.actor.root.position.clone(), homeHeading = imbir.actor.heading;
  const say = (key: SpokenKey, who?: string) => { said.push(key); return g.speech.line(key, 'story', 0, who); };

  /** The fence as it is: the bites while the case is open, her windows. */
  const draw = () => {
    const open = due() && phase !== 'windows' && phase !== 'cookie' && phase !== 'done', lifted = ['try', 'nose', 'own'].includes(phase);
    const parts: Part[] = [];
    for (let i = 0; i < PLANKS; i++) {
      if (lifted && BITTEN.includes(i)) continue;
      const bite = open && i === BITTEN_PAIR[0] ? 'right' : open && i === BITTEN_PAIR[1] ? 'left' : open && i === BEAUTY ? 'beauty' : undefined;
      parts.push(...plankParts(i * PLANK_W, { bite, window: windows.includes(i) }));
    }
    // the two rails behind the planks
    parts.push([new THREE.BoxGeometry(PLANKS * PLANK_W, 0.06, 0.05).translate((PLANKS - 1) * PLANK_W / 2, 0.25, -0.07), DARK], [new THREE.BoxGeometry(PLANKS * PLANK_W, 0.06, 0.05).translate((PLANKS - 1) * PLANK_W / 2, 0.75, -0.07), DARK]);
    fence.geometry.dispose();
    fence.geometry = coloured(parts);
    fence.position.set(FENCE.x0, g.groundY(FENCE.x0, FENCE.z), FENCE.z);
  };
  draw();
  // she does not walk through the fence: a circle a plank
  for (let i = 0; i < PLANKS; i++) { const p = plankAt(i); g.ground.block(p.x, p.z, PLANK_W / 2); }

  /** The floating planks before her: in a row, the picked one raised a little; joined - the pair together. */
  const lay = () => {
    const c = new THREE.Vector3(LOOK_AT.x, g.groundY(LOOK_AT.x, LOOK_AT.z) + FLOAT_Y - PLANK_H / 2, FENCE.z - FLOAT_OUT);
    BITTEN.forEach((i, n) => {
      const m = floats[n];
      if (!m.geometry.getAttribute('position')) m.geometry = coloured(plankParts(0, { bite: i === BITTEN_PAIR[0] ? 'right' : i === BITTEN_PAIR[1] ? 'left' : 'beauty' }));
      const x = joined && BITTEN_PAIR.includes(i as 2) ? (i === BITTEN_PAIR[0] ? -PLANK_W / 2 + 0.02 : PLANK_W / 2 - 0.02) * (1 - 0) : (n - 1) * (PLANK_W + 0.35);
      m.position.set(c.x + x, c.y + (picked === i ? 0.12 : 0), c.z);
      m.visible = phase === 'try' || phase === 'nose' || phase === 'own';
    });
  };
  const reset = () => {
    run++; phase = 'idle'; picked = null; joined = false; k = 0; said = [];
    for (const m of floats) m.visible = false;
    nose.visible = false; cookie.visible = false; drop.visible = due();
    windows = windowsOf(v()) ?? [];
    imbir.actor.root.position.copy(home); imbir.actor.heading = homeHeading; imbir.actor.root.rotation.y = homeHeading;
    draw();
  };
  drop.visible = due();

  const ask = async () => {
    if (gone || phase !== 'idle' || !due()) return;
    const me = ++run;
    phase = 'ask'; said = [];
    sfx('chime');
    perform(['Kneel'], { x: LOOK_AT.x, z: FENCE.z }, true);      // she kneels at the planks (the scene keeps her where she is)
    await say(FENCE_LINES.ask, IMBIR);
    if (gone || me !== run) return;
    phase = 'try'; draw(); lay();
    void say(FENCE_LINES.try);
  };
  const tapPlank = (i: number) => {
    if (phase !== 'try') return;
    if (picked === null) { picked = i; sfx('pop'); lay(); return; }
    if (picked === i) { picked = null; lay(); return; }
    const a = picked; picked = null;
    if (!fits(a, i)) {
      // they do not fit: a little sway, back in their places
      k = -0.5; sfx('pop'); lay(); return;
    }
    joined = true; phase = 'nose'; k = 0; sfx('good'); lay();
    const p = floats[0].position.clone().lerp(floats[1].position, 0.5).setY(floats[0].position.y + 0.55 - PLANK_H / 2 + PLANK_H / 2);
    g.sparks.burst(p, '#fff2a8', 18, 1.6);
    nose.position.copy(p).add(new THREE.Vector3(0, 0, 0.15)); nose.visible = true;
    void (async () => {
      const me = run;
      await say(FENCE_LINES.nose, IMBIR);
      if (gone || me !== run) return;
      phase = 'own'; drop.visible = false;
      await say(FENCE_LINES.own, IMBIR);
      if (gone || me !== run) return;
      nose.visible = false; joined = false;
      phase = 'windows'; draw(); lay();
      void say(FENCE_LINES.windows);
    })();
  };
  const toggleWindow = (i: number) => {
    if (phase !== 'windows') return;
    windows = windows.includes(i) ? windows.filter((x) => x !== i) : [...windows, i];
    sfx('pop'); draw();
  };
  const finish = async () => {
    if (phase !== 'windows' || !windows.length) return;
    const me = run;
    phase = 'cookie';
    if (setMark(ws, FENCE_MARK, windowsValue(windows), dayKey(new Date()))) g.persist();
    // Imbir behind the fence at the first window, a cookie handed out through it
    const w = Math.min(...windows), at = plankAt(w);
    imbir.actor.root.position.set(at.x, g.groundY(at.x, at.z + 0.6), at.z + 0.6); imbir.actor.heading = Math.PI; imbir.actor.root.rotation.y = Math.PI;
    cookie.position.set(at.x, g.groundY(at.x, at.z) + 0.5, at.z - 0.12); cookie.visible = true;
    g.sparks.burst(cookie.position.clone(), '#ffd1ec', 22, 2);
    sfx('good');
    await say(FENCE_LINES.cookie, IMBIR);
    if (gone || me !== run) return;
    phase = 'done'; cookie.visible = false;
    imbir.actor.root.position.copy(home); imbir.actor.heading = homeHeading; imbir.actor.root.rotation.y = homeHeading;
    draw();
    host.done();
  };

  const lookSpot: Spot = { pos: new THREE.Vector3(LOOK_AT.x, 0, LOOK_AT.z), r: LOOK_R, label: 'sweet_fence_look', on: () => due() && phase === 'idle' && !g.busy && !host.busy(), run: () => { void ask(); } };
  const doneSpot: Spot = { pos: new THREE.Vector3(LOOK_AT.x, 0, LOOK_AT.z), r: LOOK_R + 4, label: 'sweet_fence_done', on: () => phase === 'windows' && windows.length > 0 && !g.busy, run: () => { void finish(); } };
  const at = new THREE.Vector3();
  /** The planks' points a tap is weighed by: the floating ones, or the fence's (their middles). */
  const floatPoint = (n: number) => at.copy(floats[n].position).setY(floats[n].position.y + PLANK_H / 2);
  const fencePoint = (i: number) => { const p = plankAt(i); return at.set(p.x, g.groundY(p.x, p.z) + 0.55, p.z); };

  return {
    spots: [lookSpot, doneSpot],
    /** He is in the scene: his talk and his other games wait. */
    on: () => phase !== 'idle' && phase !== 'done',
    tap(screenDist: (p: THREE.Vector3) => number): boolean {
      const reach = g.touch ? REACH.touch : REACH.mouse;
      if (phase === 'try') {
        let best = -1, bd: number = reach;
        floats.forEach((_, n) => { const d = screenDist(floatPoint(n)); if (d < bd) { bd = d; best = n; } });
        if (best < 0) return false;
        tapPlank(BITTEN[best]); return true;
      }
      if (phase === 'windows') {
        let best = -1, bd: number = reach;
        for (let i = 0; i < PLANKS; i++) { const d = screenDist(fencePoint(i)); if (d < bd) { bd = d; best = i; } }
        if (best < 0) return false;
        toggleWindow(best); return true;
      }
      return false;
    },
    update(dt: number, time: number) {
      if (gone) return;
      if (givenUp(phase, g.hero.root.position)) { reset(); return; }
      if (phase === 'try' && k < 0) {
        // the sway of a pair that does not fit
        k = Math.min(0, k + dt);
        floats.forEach((m, n) => { m.rotation.z = Math.sin(k * 25) * 0.15 * (n % 2 ? 1 : -1) * (-k * 2); });
      }
      if (nose.visible) nose.position.y += Math.sin(time * 9) * 0.002;
    },
    /** For the walkthrough (?debug): the episode as a contract of tools/world-pass.mjs (`__game.episodes`, kind "fence"). */
    debug: {
      state: () => ({
        due: due(), phase, picked, joined, mark: v(), windows: [...windows], said: [...said], busy: g.busy, icing: drop.visible, nose: nose.visible,
        floats: floats.map((m, n) => { const p = floatPoint(n); return { plank: BITTEN[n], x: p.x, y: p.y, z: p.z, shown: m.visible }; }),
        planks: Array.from({ length: PLANKS }, (_, i) => { const p = fencePoint(i); return { x: p.x, y: p.y, z: p.z }; }),
      }),
    },
    labels: { look: () => t('sweet_fence_look'), done: () => t('sweet_fence_done') },
  };
}
export type FencePlay = ReturnType<typeof createFencePlay>;

/** The case as an episode of the world for the walkthrough (?debug, `__game.episodes`; the kind "fence", tools/world-pass.mjs). */
export function fenceEpisode(play: FencePlay) {
  return {
    id: FENCE_MARK,
    kind: 'fence',
    due: () => play.debug.state().due,
    meet: { ...LOOK_AT },
    values: [] as string[],
    get lookLabel() { return play.labels.look(); },
    get doneLabel() { return play.labels.done(); },
    lines: { ...FENCE_LINES },
    pair: [...BITTEN_PAIR],
    beauty: BEAUTY,
    away: { x: LOOK_AT.x + 20, z: LOOK_AT.z },
    state: () => play.debug.state(),
  };
}
