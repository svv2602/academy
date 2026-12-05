// The wand of the fireflies (./firefly.ts, PLAY-57): its places, the gift on a calm screen, the signs lit by the action button.
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { defaultSave, defaultWorld } from '../../core/save';
import type { Game } from '../../game/context';
import type { Gear, GearSlot } from '../../game/gear';
import { BUILT, WAND_FIREFLY_GLOW, WAND_FIREFLY_LIGHT } from '../../game/gear-shapes';
import { markOf, setMark } from '../../game/marks';
import { createWorldScope } from '../../game/scope';
import { itemState } from '../../game/shop';
import { treeTrunks } from './drawing-place';
import { DRAWING_MARK } from './drawing';
import { FIREFLY_MARK, GIVE_R, GIVE_WAIT, LIT_S, SHINE_R, SIGNS, createFirefly, fireflyHold, fireflyPlaces } from './firefly';
import { gladeRocks } from './hiding';
import { nichePlaces } from './niche';

vi.mock('../../core/audio', async (orig) => ({ ...(await orig<typeof import('../../core/audio')>()), sfx: () => {}, willSay: () => true }));
const calm = { now: true };
vi.mock('../../game/say-later', () => ({ calmScreen: () => calm.now }));

const far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('the places of the signs', () => {
  it('the bark sign on the trunk to the right, the door sign at the niche, the crack sign under the drawing; each with a place to stand off the trunks and the rocks', () => {
    const P = fireflyPlaces();
    const trunk = treeTrunks()[1];
    expect(far(P.signs.bark, trunk)).toBeCloseTo(0.32, 6);
    expect(far(P.signs.door, nichePlaces().door)).toBeLessThan(0.1);
    expect(P.stands.door).toEqual(nichePlaces().stand);
    for (const s of SIGNS) expect(far(P.stands[s], P.signs[s]), s).toBeLessThan(2.6);
    for (const t of treeTrunks()) expect(far(P.stands.bark, t), 'off a trunk').toBeGreaterThan(0.6);
    for (const r of gladeRocks()) expect(far(P.stands.crack, r), 'off the rocks').toBeGreaterThan(r.r + 0.3);
  });
});

describe('the wand and its signs', () => {
  function world(drawing: string | null = 'tree') {
    calm.now = true;
    const scene = new THREE.Scene(), ws = defaultWorld(), save = defaultSave();
    if (drawing) setMark(ws, DRAWING_MARK, drawing, '2026-12-04');
    const lines: string[] = [], persist = vi.fn(), burst = vi.fn();
    const hero = { root: new THREE.Object3D() };
    const g = { scene, ws, save, hero, groundY: () => 0, sparks: { burst }, persist, speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } } } as unknown as Game;
    // the heroine's items as a world has them: the wand hung, the slots as the save says
    const wand = BUILT.wand_firefly();
    scene.add(wand);
    const worn: Partial<Record<GearSlot, string | null>> = { wand: save.gear.wand, head: save.gear.head };
    const gear = { get: (k: GearSlot) => worn[k] ?? null, set: vi.fn((k: GearSlot, id: string | null) => { worn[k] = id; }), parts: { wand_firefly: { object: wand } } } as unknown as Gear;
    const scope = createWorldScope(scene);
    const f = createFirefly({ g, ws, gear }, scope);
    const P = fireflyPlaces();
    const go = (p: { x: number; z: number }) => hero.root.position.set(p.x, 0, p.z);
    const run = (s: number, canMove = true) => { for (let x = 0; x < s; x += 1 / 30) f.update(1 / 30, canMove); };
    const tip = () => ((wand.getObjectByName(WAND_FIREFLY_LIGHT) as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity;
    return { f, ws, save, lines, worn, gear, scene, scope, P, go, run, tip, burst };
  }

  it('given near the tree once it is found, on a calm screen only: hers for good and in her hand, the cat says it, the old wand still hers', async () => {
    const t = world();
    t.save.owned.push('wand_star'); t.save.gear.wand = 'wand_star'; t.worn.wand = 'wand_star';
    expect(itemState(t.save, 'wand_firefly')).toEqual({ kind: 'reward', reward: 'fireflies' });
    // far from the tree: nothing
    t.go({ x: t.P.tree.x + GIVE_R + 2, z: t.P.tree.z });
    t.run(GIVE_WAIT + 1);
    expect(t.f.debug.state().owned).toBe(false);
    // near, the screen not calm: nothing
    t.go(t.P.stands.bark);
    calm.now = false;
    t.run(GIVE_WAIT + 1);
    expect(t.f.debug.state().owned).toBe(false);
    calm.now = true;
    t.run(GIVE_WAIT + 0.1);
    expect(t.f.debug.state()).toMatchObject({ owned: true, worn: true, mark: 'got' });
    expect(t.save.gear.wand).toBe('wand_firefly');
    expect(itemState(t.save, 'wand_firefly')).toEqual({ kind: 'owned', worn: true });
    expect(itemState(t.save, 'wand_star')).toEqual({ kind: 'owned', worn: false });
    await Promise.resolve(); await Promise.resolve();
    expect(t.lines).toEqual(['firefly_gift', 'firefly_hint']);
    // once only
    t.run(3);
    expect(t.save.owned.filter((x) => x === 'wand_firefly')).toHaveLength(1);
    expect(t.lines).toHaveLength(2);
  });

  it('held by the walkthrough\'s lever (?debug only), nothing is given until it is let go', () => {
    expect(fireflyHold.held, 'not held in a test, as in the game').toBe(false);
    const t = world();
    t.f.debug.hold();
    t.go(t.P.stands.bark);
    t.run(GIVE_WAIT + 1);
    expect(t.f.debug.state()).toMatchObject({ owned: false, held: true });
    t.f.debug.release();
    t.run(GIVE_WAIT + 0.1);
    expect(t.f.debug.state()).toMatchObject({ owned: true, held: false });
  });

  it('not before the tree is found', () => {
    for (const d of [null, 'found']) {
      const t = world(d);
      t.go(t.P.stands.bark);
      t.run(GIVE_WAIT + 1);
      expect(t.f.debug.state().owned, String(d)).toBe(false);
    }
  });

  it('a sign shows only lit by the action button with the wand in hand, for its seconds of game time; all three - the mark «all»', () => {
    const t = world();
    // the signs are not drawn at all until lit
    for (const s of SIGNS) expect(t.scene.getObjectByName(`firefly-${s}`)!.visible, s).toBe(false);
    for (const sp of t.f.spots) expect(sp.on()).toBe(false);
    t.go(t.P.stands.bark); t.run(GIVE_WAIT + 0.1);
    // another wand in hand: no button
    t.worn.wand = 'wand_star';
    expect(t.f.spots.some((sp) => sp.on())).toBe(false);
    t.worn.wand = 'wand_firefly';
    expect(t.f.spots.every((sp) => sp.on())).toBe(true);
    expect(t.f.spots.every((sp) => sp.label === 'firefly_shine' && sp.r === SHINE_R)).toBe(true);
    t.f.spots[0].run();
    t.run(0.5);
    expect(t.f.debug.state().shown).toEqual({ bark: true, door: false, crack: false });
    expect(t.f.spots[0].on()).toBe(false);
    t.run(LIT_S);
    expect(t.f.debug.state().shown.bark).toBe(false);
    expect(t.f.spots[0].on()).toBe(true);
    expect(markOf(t.ws, FIREFLY_MARK)?.v).toBe('got');
    t.f.spots[1].run(); t.f.spots[2].run();
    expect(markOf(t.ws, FIREFLY_MARK)?.v).toBe('all');
    expect(t.f.debug.state().ever).toEqual({ bark: true, door: true, crack: true });
  });

  it('the wand\'s firefly pulses near a sign not lit, and is as it was away or once the world goes', () => {
    const t = world();
    t.go(t.P.stands.bark); t.run(GIVE_WAIT + 0.1);
    const seen: number[] = [];
    for (let i = 0; i < 30; i++) { t.run(1 / 30); seen.push(t.tip()); }
    expect(Math.max(...seen)).toBeGreaterThan(1.2);
    t.go({ x: t.P.tree.x + 20, z: t.P.tree.z });
    t.run(0.1);
    expect(t.tip()).toBe(WAND_FIREFLY_GLOW);
    t.go(t.P.stands.bark); t.run(0.2);
    t.scope.dispose();
    expect(t.tip()).toBe(WAND_FIREFLY_GLOW);
    expect(t.scene.children.filter((o) => o.name.startsWith('firefly-'))).toEqual([]);
  });
});
