import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SEASONS } from '../../game/season';
import { DARK_STONE, STONES, STONE_COLOUR, buildAmuletStones, stoneAt } from './amulet-stones';
import { ARCH } from './arch-look';
import { PORTALS, PORTAL_R } from './layout';

describe('the stones of the amulet at the arches (WORLD-31 step 3)', () => {
  it('are set in the posts on the glade\'s side of every arch, at her eye\'s height, apart from each other', () => {
    for (const p of PORTALS) {
      const at = SEASONS.map((_, i) => stoneAt(p.shelf, i));
      for (const s of at) {
        expect(Math.hypot(s.x, s.z)).toBeLessThan(PORTAL_R);                 // nearer the Tree than the arch
        expect(s.y).toBeGreaterThan(1); expect(s.y).toBeLessThan(ARCH.spring);   // seen from behind her, under the bubble's line
        const across = Math.abs((s.x - p.x) * Math.cos(p.facing) - (s.z - p.z) * Math.sin(p.facing));
        expect(across).toBeLessThan(ARCH.post + ARCH.postR + 0.5);           // within the arch's width
      }
      for (let i = 1; i < at.length; i++) expect(at[i].distanceTo(at[i - 1])).toBeGreaterThan(STONES.r * STONES.big * 2.2);
    }
  });
  it('are one draw call; lit ones in their season\'s colour, the rest dark; the chosen one big; none before the gift', () => {
    const scene = new THREE.Scene();
    const st = buildAmuletStones(scene, [{ shelf: 0, world: 'fairy' }, { shelf: 1, world: 'forest' }],
      (w, s) => s === 'summer' || (w === 'fairy' && s === 'winter'), (w) => (w === 'fairy' ? 'winter' : 'summer'));
    expect(scene.children.filter((o) => (o as THREE.Mesh).isMesh)).toHaveLength(1);
    st.show(0);
    expect(st.mesh.visible).toBe(false);
    expect(st.tapped(() => 0, 40)).toBe(null);
    st.show(1);
    const col = new THREE.Color(), m = new THREE.Matrix4(), sc = new THREE.Vector3();
    const of = (n: number) => { st.mesh.getColorAt(n, col); st.mesh.getMatrixAt(n, m); m.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); return { hex: `#${col.getHexString()}`, k: sc.x }; };
    st.stones.forEach((x, n) => {
      const lit = x.season === 'summer' || (x.world === 'fairy' && x.season === 'winter');
      expect(of(n).hex).toBe(new THREE.Color(lit ? STONE_COLOUR[x.season] : DARK_STONE).getHexString().replace(/^/, '#'));
      const big = (x.world === 'fairy' && x.season === 'winter') || (x.world === 'forest' && x.season === 'summer');
      if (big) expect(Math.abs(of(n).k / STONES.big - 1)).toBeLessThan(0.07); else expect(of(n).k).toBeCloseTo(1, 5);   // the chosen one breathes
    });
    expect(st.mesh.userData.noSnow).toBe(true);
    st.dispose();
    expect(scene.children).toHaveLength(0);
  });
  it('a tap finds the nearest stone on the screen within reach', () => {
    const st = buildAmuletStones(new THREE.Scene(), [{ shelf: 0, world: 'fairy' }], () => true, () => 'summer');
    st.show(1);
    const target = st.stones[2].pos;
    expect(st.tapped((p) => p.distanceTo(target) * 100, 30)).toBe(2);
    expect(st.tapped(() => 99, 30)).toBe(null);
  });
});
