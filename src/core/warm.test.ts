/**
 * The warm-up of a world (./warm.ts): one draw with everything hidden shown and nothing culled, then all as it was;
 * asked for by the first frame of the session and by the frame behind the closed frame of a change of world.
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { warm, warmScene } from './warm';

const renderer = (seen: (s: THREE.Scene) => void) => {
  const programs: unknown[] = [];
  return {
    info: { programs },
    render: vi.fn((s: THREE.Scene) => { seen(s); programs.push({}); }),
  } as unknown as THREE.WebGLRenderer;
};

describe('the warm-up', () => {
  it('draws the hidden and the culled once, then puts every flag back', () => {
    const scene = new THREE.Scene();
    const shown = new THREE.Mesh(); const hidden = new THREE.Mesh(); hidden.visible = false;
    const group = new THREE.Group(); group.visible = false;
    const inner = new THREE.Mesh(); inner.frustumCulled = false; group.add(inner);
    scene.add(shown, hidden, group);
    let during: boolean[] = [];
    const r = renderer((s) => { during = []; s.traverse((o) => during.push(o.visible && !o.frustumCulled)); });
    const m = warmScene(r, scene, new THREE.PerspectiveCamera(), (() => { let t = 0; return () => (t += 7); })());
    expect(during.every(Boolean)).toBe(true);
    expect([shown.visible, hidden.visible, group.visible, inner.visible]).toEqual([true, false, false, true]);
    expect([shown.frustumCulled, hidden.frustumCulled, inner.frustumCulled]).toEqual([true, true, false]);
    expect(m).toEqual({ ms: 7, shown: 2, unculled: 4, programs: [0, 1] });
    expect(warm.done.at(-1)).toEqual(m);
  });

  it('a draw that throws still puts every flag back', () => {
    const scene = new THREE.Scene();
    const hidden = new THREE.Mesh(); hidden.visible = false; scene.add(hidden);
    const r = { info: { programs: [] }, render: () => { throw new Error('lost'); } } as unknown as THREE.WebGLRenderer;
    expect(() => warmScene(r, scene, new THREE.PerspectiveCamera())).toThrow('lost');
    expect(hidden.visible).toBe(false);
    expect(hidden.frustumCulled).toBe(true);
  });
});

describe('the wiring', () => {
  const src = import.meta.glob(['../main.ts', '../game/travel.ts', '../game/loop.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  it('the first frame and the frame behind a change of world ask for it; the frame draws it right before its own draw', () => {
    expect(src['../main.ts']).toMatch(/warm\.pending = true;[^\n]*\n\s*loop\.run\(\)/);
    expect(src['../game/travel.ts']).toMatch(/warm\.pending = true;[^\n]*\n\s*await host\.drawn\(\)/);
    expect(src['../game/loop.ts']).toMatch(/if \(warm\.on\) warmScene\(g\.renderer, g\.scene, g\.camera\); }\n\s*q\.render\(dt\)/);
  });
  it('off unless the address has &warm=1 (until the measure on the phone)', () => {
    expect(warm.on).toBe(false);
    expect(src['../main.ts']).toContain("warm.on = params.get('warm') === '1';");
  });
});
