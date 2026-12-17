// @vitest-environment happy-dom
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Game } from '../../game/context';
import { JELLY, JELLY_AT } from './jelly';

// the page's buttons stand before any module reads them (src/ui/ui.ts takes them as it loads)
vi.hoisted(() => { document.body.innerHTML = '<button id="btnJump" class="round"></button><button id="btnBoost" class="round"></button>'; });
vi.mock('../../core/audio', async (orig) => ({ ...(await orig<object>()), sfx: vi.fn() }));
vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));

let createJelly: typeof import('./jelly-play').createJelly;
beforeAll(async () => {
  ({ createJelly } = await import('./jelly-play'));
});

/** The least of a game the jelly reads: the ground, the heroine, the cat, the camera's asks. */
function stub() {
  const g = {
    debug: true, busy: false, auto: null, camOverride: null, camPitchMin: null, camLook: null,
    scene: new THREE.Scene(), camera: { aspect: 1.8 }, save: { stars: 0 }, ws: { quests: { pastila: 1 } },
    groundY: () => 0.3, above: (p: THREE.Vector3, d: number) => p.clone().setY(p.y + d),
    hero: { root: { position: new THREE.Vector3(JELLY_AT.x, 0.3, JELLY_AT.z + JELLY.r + 6) } },
    cat: { root: { position: new THREE.Vector3(0, 0, 0) }, play: vi.fn() },
    sparks: { burst: vi.fn() }, pets: { follower: { root: { position: new THREE.Vector3(JELLY_AT.x + 1, 0, JELLY_AT.z + 1) } } }, speech: { line: vi.fn(async () => {}) }, addStars: vi.fn(), persist: vi.fn(),
  };
  const cleanups: (() => void)[] = [];
  const jelly = createJelly(g as unknown as Game, { own: (f: () => void) => cleanups.push(f) } as never);
  const at = (x: number, z: number, y = 0.3) => g.hero.root.position.set(x, y, z);
  const frame = (n = 3) => { for (let i = 0; i < n; i++) jelly.update(0.05, i * 0.05, true); };
  return { g, jelly, cleanups, at, frame };
}
const ON = [JELLY_AT.x, JELLY_AT.z] as const;

describe('what the jelly asks of the camera and the boost button, and gives back', () => {
  it('asks while she plays, takes it back when she steps off', () => {
    const { g, at, frame } = stub();
    frame();
    expect(g.camLook).toBeNull();
    at(...ON, 1); frame();
    expect(g.camLook).not.toBeNull();
    expect(g.camOverride).not.toBeNull();
    at(JELLY_AT.x + JELLY.r + 4, JELLY_AT.z, 0.3); frame();
    expect(g.camLook).toBeNull();
    expect(g.camOverride).toBeNull();
  });

  it('takes it back when a task, a talk or a scene takes the game, and does not ask again while it holds her', () => {
    const { g, at, frame } = stub();
    at(...ON, 1); frame();
    expect(g.camLook).not.toBeNull();
    g.busy = true; frame();
    expect(g.camLook).toBeNull();
    expect(g.camOverride).toBeNull();
    frame(5);
    expect(g.camLook).toBeNull();
    // free again and still on the jelly: the play begins anew
    g.busy = false; frame();
    expect(g.camLook).not.toBeNull();
  });

  it('takes it back when the world is left (the scope ends), the jump button too', () => {
    const { g, at, frame, cleanups } = stub();
    at(...ON, 1); frame();
    expect(g.camLook).not.toBeNull();
    document.getElementById('btnJump')!.classList.add('jelly-cue');
    for (const f of cleanups) f();
    expect(g.camLook).toBeNull();
    expect(g.camOverride).toBeNull();
    expect(document.getElementById('btnJump')!.classList.contains('jelly-cue')).toBe(false);
    expect(g.scene.children).toHaveLength(0);
  });

  it('hides the boost button while she plays; nothing of it is kept for the frames after', () => {
    const { at, frame } = stub();
    const btn = document.getElementById('btnBoost')!;
    at(...ON, 1); frame();
    expect(btn.classList.contains('hidden')).toBe(true);
    btn.classList.remove('hidden');   // the player shows it again at its next frame
    at(JELLY_AT.x + JELLY.r + 4, JELLY_AT.z, 0.3); frame();
    expect(btn.classList.contains('hidden')).toBe(false);
  });

  it('the pet that follows her stands on the jelly, not in it', () => {
    const { g, at, frame } = stub();
    at(...ON, 1); frame();
    const pet = g.pets.follower.root.position;
    expect(pet.y).toBeGreaterThan(0.3);   // over the ground under it (0.3 in the stub), on the jelly's skin
    expect(pet.y).toBeGreaterThan(JELLY.rise - 0.1);
    pet.set(JELLY_AT.x + JELLY.r + 3, 0.3, JELLY_AT.z);   // off the jelly it is left to the ground
    frame();
    expect(pet.y).toBe(0.3);
  });
});
