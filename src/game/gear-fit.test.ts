import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FIT, FIT_ITEM, GEAR, HAIR_FIT_MAX, HAIR_SHOWN, RING_THINGS, bandFits, hairFits, isHairPart, MODEL_IDS, OLD_REST, OWN_HAIR_PART, UPRIGHT } from './gear';

describe('the items fitted to the new heroine (./gear.ts loadGear)', () => {
  it('knows the old place and her size of every bone an item hangs on', () => {
    const bones = [...new Set(MODEL_IDS.map((id) => GEAR[id].bone as string))].sort();
    expect(Object.keys(OLD_REST).sort()).toEqual(bones);
    expect(Object.keys(FIT).sort()).toEqual(bones);
    for (const b of bones) expect(FIT[b]).toBeGreaterThan(0.5);
  });

  it('keeps upright only what stands on her head, and corrects only items that have a model', () => {
    for (const id of UPRIGHT) expect(GEAR[id].slot).toBe('head');
    for (const id of Object.keys(FIT_ITEM)) expect(MODEL_IDS).toContain(id);
    // a correction is a few centimetres and a size near hers, not a new place
    for (const f of Object.values(FIT_ITEM)) {
      for (const c of f.at ?? []) expect(Math.abs(c)).toBeLessThanOrEqual(0.1);
      expect(f.size ?? 1).toBeGreaterThan(0.6);
      expect(f.size ?? 1).toBeLessThanOrEqual(1.2);
    }
  });
});

describe('an item on her head sits on the hairdo she wears (./gear.ts hairFits)', () => {
  // hair as a ball of points about (0, 0.9, 0); the item a ring round it at y 0.9
  const ball = (r: number, part: number, pos: number[], parts: number[]) => {
    for (let i = 0; i < 400; i++) {
      const y = -1 + (2 * (i + 0.5)) / 400, a = i * 2.399963, s = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * s * r, 0.9 + y * r, Math.sin(a) * s * r);
      parts.push(part);
    }
  };
  const ring = (r: number) => Array.from({ length: 64 }, (_, i) => [Math.cos(i / 10) * r, 0.9 + (i % 4) * 0.005, Math.sin(i / 10) * r]).flat();
  const base = new THREE.Vector3(0, 0.9, 0);

  it('keeps it as fitted on her own hair and on a hairdo no fuller than hers', () => {
    const pos: number[] = [], parts: number[] = [];
    ball(0.08, OWN_HAIR_PART, pos, parts);
    ball(0.07, 31, pos, parts);
    const by = hairFits(pos, parts, base, ring(0.1));
    expect(by.get(OWN_HAIR_PART)).toEqual({ dy: 0, s: 1 });
    expect(by.get(31)).toEqual({ dy: 0, s: 1 });
  });

  it('grows or lifts it out of a fuller hairdo, no more than HAIR_FIT_MAX', () => {
    const pos: number[] = [], parts: number[] = [];
    ball(0.08, OWN_HAIR_PART, pos, parts);
    ball(0.12, 33, pos, parts);
    const by = hairFits(pos, parts, base, ring(0.1));
    const f = by.get(33)!;
    expect(f.dy > 0 || f.s > 1).toBe(true);
    expect(0.1 * f.s).toBeGreaterThan(0.11);   // the ring round the fuller ball, not in it
    expect(f.dy).toBeLessThanOrEqual(HAIR_FIT_MAX.dy);
    expect(f.s).toBeLessThanOrEqual(HAIR_FIT_MAX.s);
    for (const p of [0, 2, 3, 10, 50, 70]) expect(by.has(p)).toBe(false);
  });

  it('asks more of the crowns, whose bands sit low in her hair', () => {
    expect(FIT_ITEM.crown?.shown).toBeGreaterThan(HAIR_SHOWN);
    expect(FIT_ITEM.feather_crown?.shown).toBeGreaterThan(HAIR_SHOWN);
    for (const p of [1, 30, 49]) expect(isHairPart(p)).toBe(true);
    for (const p of [0, 3, 50, 70]) expect(isHairPart(p)).toBe(false);
  });
});

describe('the open things on her head sit by their band (the fitting room, 2026-12-15)', () => {
  // a dome of hair r 0.08 about (0, 0.9, 0); a hairdo of the same with a bun 6 cm over its top, off to one side
  const dome = (part: number, pos: number[], parts: number[], bun = false) => {
    for (let i = 0; i < 600; i++) {
      const y = (i + 0.5) / 600, a = i * 2.399963, s = Math.sqrt(1 - y * y);
      pos.push(Math.cos(a) * s * 0.08, 0.9 + y * 0.08, Math.sin(a) * s * 0.08); parts.push(part);
    }
    if (bun) for (let i = 0; i < 200; i++) { const a = i * 2.399963, h = (i % 10) / 10; pos.push(0.05 + Math.cos(a) * 0.03, 0.96 + h * 0.06, Math.sin(a) * 0.03); parts.push(part); }
  };
  // the band: a ring of r 0.075 at y 0.92
  const band = Array.from({ length: 64 }, (_, i) => [Math.cos(i / 10.2) * 0.075, 0.92, Math.sin(i / 10.2) * 0.075]).flat();

  it('is for the crowns, tiaras and wreaths, each of a kind', () => {
    expect([...RING_THINGS.keys()].sort()).toEqual(['crown', 'feather_crown', 'shell_tiara', 'sugar_wreath', 'tiara', 'wreath']);
    for (const id of RING_THINGS.keys()) expect(GEAR[id as keyof typeof GEAR].slot).toBe('head');
  });
  it('a bun or a tail beside the band does not throw it up: it sits as on the hair without them, within a few centimetres', () => {
    const pos: number[] = [], parts: number[] = [];
    dome(OWN_HAIR_PART, pos, parts); dome(31, pos, parts); dome(32, pos, parts, true);
    const by = bandFits(pos, parts, band);
    expect(by.get(OWN_HAIR_PART)).toEqual({ dy: 0, s: 1 });
    expect(Math.abs(by.get(31)!.dy - by.get(32)!.dy)).toBeLessThan(0.02);
    for (const f of by.values()) { expect(f.dy).toBeLessThan(0.05); expect(f.s).toBe(1); }
  });
  it('a fuller hairdo lifts the band, the least that clears it; none is sunk past three centimetres', () => {
    const pos: number[] = [], parts: number[] = [];
    dome(OWN_HAIR_PART, pos, parts);
    for (let i = 0; i < 600; i++) { const y = (i + 0.5) / 600, a = i * 2.399963, s = Math.sqrt(1 - y * y); pos.push(Math.cos(a) * s * 0.08, 0.93 + y * 0.08, Math.sin(a) * s * 0.08); parts.push(33); }
    const by = bandFits(pos, parts, band);
    expect(by.get(33)!.dy).toBeGreaterThan(0.01);
    for (const f of by.values()) expect(f.dy).toBeGreaterThanOrEqual(-0.03);
  });
});
