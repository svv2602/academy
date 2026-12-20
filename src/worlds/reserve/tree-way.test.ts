// @vitest-environment happy-dom
/**
 * The reserve's wicket «До Дерева» (./layout.ts TREE_WICKET, the customer 2026-12-20: the way from the hub too): on the
 * yard's south edge beside the wicket home, off the paths; she comes in from the hub in front of it, facing the yard,
 * on a free place; from the glade still at the spawn.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../game/fx', () => ({ glowTex: null, Sparks: class {} }));
import { FROM_TREE, HOME_WICKET, SPAWN, TREE_WICKET, YARD_R } from './layout';
import { onPath } from './look/ground';
import { reserve } from './index';

describe('the wicket «До Дерева»', () => {
  it('stands on the yard\'s edge, apart from the wicket home and off the paths', () => {
    expect(Math.hypot(TREE_WICKET.x, TREE_WICKET.z)).toBeCloseTo(YARD_R - 1, 6);
    expect(Math.hypot(TREE_WICKET.x - HOME_WICKET.x, TREE_WICKET.z - HOME_WICKET.z)).toBeGreaterThan(3.5);
    expect(onPath(TREE_WICKET.x, TREE_WICKET.z, 1)).toBe(false);
    expect(Math.hypot(FROM_TREE.x - SPAWN.x, FROM_TREE.z - SPAWN.z)).toBeGreaterThan(2);
  });

  it('takes her in from the hub in front of it, facing the yard\'s middle; from the glade at the spawn', () => {
    const a = reserve.arrive!('hub')!;
    expect(a).toEqual(FROM_TREE);
    expect(Math.hypot(a.x, a.z)).toBeLessThan(Math.hypot(TREE_WICKET.x, TREE_WICKET.z));
    const f = a.facing ?? NaN;
    expect(Math.sin(f) * -a.x + Math.cos(f) * -a.z).toBeGreaterThan(0);
    expect(reserve.arrive!('glade')).toMatchObject({ x: SPAWN.x, z: SPAWN.z });
    expect(TREE_WICKET.to).toBe('hub');
  });
});
