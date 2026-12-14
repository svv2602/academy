import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave } from '../core/save';
import { SCENTS, createPerfume, dab, scentNow, spray } from './perfume';
import { setFace } from './wardrobe';

const made = () => {
  const save = defaultSave(), burst = vi.fn();
  return { save, burst, fx: createPerfume(save, { burst }, () => 0.5), at: new THREE.Vector3() };
};
const colours = (burst: ReturnType<typeof vi.fn>) => burst.mock.calls.map((c) => c[1] as string);
afterEach(() => spray(null));

describe('the perfumes of the dressing table', () => {
  it('a puff of both colours once, then a trail only while she moves', () => {
    const { burst, fx, at } = made();
    spray('rose');
    expect(scentNow()).toBe('rose');
    fx.update(0.016, at);
    expect(colours(burst)).toEqual([...SCENTS.rose]);
    burst.mockClear();
    for (let i = 0; i < 20; i++) fx.update(0.05, at);
    expect(burst).not.toHaveBeenCalled();
    for (let i = 0; i < 10; i++) { at.x += 0.1; fx.update(0.1, at); }
    expect(burst).toHaveBeenCalledTimes(10);
    expect(new Set(colours(burst))).toEqual(new Set(SCENTS.rose));
  });
  it('no perfume - no sparks; the powder glints standing still, until it is washed off', () => {
    const { save, burst, fx, at } = made();
    for (let i = 0; i < 20; i++) fx.update(0.1, at);
    expect(burst).not.toHaveBeenCalled();
    setFace(save, 'powder', true);
    for (let i = 0; i < 20; i++) fx.update(0.1, at);
    expect(burst.mock.calls.length).toBeGreaterThanOrEqual(3);
    burst.mockClear();
    setFace(save, 'powder', false);
    for (let i = 0; i < 20; i++) fx.update(0.1, at);
    expect(burst).not.toHaveBeenCalled();
  });
  it('powder put on shows a cloud once, in the close shot too', () => {
    const { burst, fx, at } = made();
    dab();
    fx.update(0.016, at, 1, true);
    fx.update(0.016, at, 1, true);
    expect(burst).toHaveBeenCalledTimes(1);
  });
});
