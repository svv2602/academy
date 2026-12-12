import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SEASON_MOTES, motes } from './meadow';

const built = (look: Parameters<typeof motes>[3]) => {
  const scene = new THREE.Scene();
  motes(scene, 10, 0, look);
  return (scene.children[0] as THREE.Points).material as THREE.ShaderMaterial;
};

describe('the motes of a season (WORLD-31): snowflakes, petals, leaves - 0 calls more', () => {
  it('the snow falls round; petals and leaves fall swinging, turning ovals, no fireflies; the summer has none', () => {
    expect(SEASON_MOTES.summer).toBeUndefined();
    const snow = built(SEASON_MOTES.winter), petal = built(SEASON_MOTES.spring), leaf = built(SEASON_MOTES.autumn);
    expect(snow.defines).toEqual({ FALL: '0.700', FALL_H: '9.000' });
    expect(petal.defines).toMatchObject({ SWAY: '0.500', SHAPE: '1.5' });
    expect(leaf.defines).toMatchObject({ SWAY: '0.900', SHAPE: '2.4' });
    for (const m of [snow, petal, leaf]) expect([m.blending, m.uniforms.uFlyK.value]).toEqual([THREE.NormalBlending, 0]);
    expect(leaf.fragmentShader).toContain('#ifdef SHAPE');
    expect(built({}).defines).toEqual({});
  });
});
