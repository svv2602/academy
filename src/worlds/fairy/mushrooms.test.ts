// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../../core/util';
import { GRAVITY, TUNING_DEFAULTS } from '../../core/tuning';
import { PERCH_MIN } from '../../game/perch';
import { COLLECT, OAKS, STEP_UP, SUPPORTS, support } from './collect';
import { REACH_ROCK, SOFT_R, gladeRocks, occluders, rockTops } from './hiding';
import { GLADE, POND } from './layout';
import { CAPS, LOW, OVER_CAP, UNDER_ROCK, capSupport, mushroomColliders, springAt } from './mushrooms';
import { MYSTERY_SPOTS, WORLD_R } from './layout';
import { placeTrees } from './scenery';
import { colliders, height, nearestOnPath, resolve } from './terrain';

vi.mock('../../ui/ui', () => ({ el: { btnJump: { classList: { toggle: () => {} } } }, setAct: () => {} }));
vi.mock('../../core/audio', () => ({ sfx: () => {} }));
vi.mock('../../game/ripple', () => ({ createRipple: () => ({ play() {}, update() {} }) }));
const { BOUNCE_FROM, jumpStep } = await import('../../game/player');
const SPEED = TUNING_DEFAULTS.speed, JUMP = TUNING_DEFAULTS.jump, HAND = 0.4;
const [STEP, LOWCAP] = CAPS;
const rock = rockTops()[REACH_ROCK];
// the glade's other rocks hold her off at their whole radius (./secrets.ts: block(x, z, r * 0.9))
gladeRocks().forEach((k, i) => { if (i !== REACH_ROCK) colliders.push({ x: k.x, z: k.z, r: k.r * 0.9 }); });
mushroomColliders();

describe('the springy mushrooms to the rock of the glade', () => {
  it('two caps: the tall one holds her, the low one throws her over the tall one\'s top; the tall one\'s top is a hop under the rock\'s', () => {
    expect(CAPS.length).toBe(2);
    expect(STEP.spring).toBeNull();
    expect(LOWCAP.spring).not.toBeNull();
    expect(STEP.r).toBeGreaterThanOrEqual(1.2);             // a cap she can come down on without aiming
    expect(LOWCAP.r).toBeGreaterThanOrEqual(0.9);
    const apex = LOWCAP.top + LOWCAP.spring! ** 2 / (2 * GRAVITY);
    expect(apex).toBeCloseTo(STEP.top + OVER_CAP, 5);
    expect(rock.top - STEP.top).toBeCloseTo(UNDER_ROCK, 5);
    expect(rock.top - STEP.top).toBeLessThan(1.2 - 0.3);    // a hop of the jump (1.2 m) over it with room to spare
    expect(LOWCAP.top - height(LOWCAP.x, LOWCAP.z)).toBeCloseTo(LOW, 5);
    expect(LOWCAP.top).toBeLessThan(height(LOWCAP.x, LOWCAP.z) + 1.2 - 0.3);   // a jump from the grass gets onto it
  });
  it('the rock\'s top is a place to sit, its top wide enough for a landing, and the reach is on the valley\'s side of the glade', () => {
    expect(rock.r).toBeGreaterThanOrEqual(SOFT_R);
    expect(rock.top - height(rock.x, rock.z)).toBeGreaterThanOrEqual(PERCH_MIN);
    expect(support(rock.x, rock.z, rock.top + 0.5)).toBe(rock.top);
    // the glade's entrance faces the valley's middle (hiding.ts GLADE_FACE); the caps stand outside the ring, west of it
    expect(STEP.x).toBeLessThan(GLADE.x - 5);
  });
  it('the caps are supports and the low one throws, as WorldGround says', () => {
    expect(capSupport(STEP.x, STEP.z, STEP.top - STEP_UP + 0.01)).toBe(STEP.top);
    expect(capSupport(STEP.x, STEP.z, STEP.top - STEP_UP - 0.1)).toBeNull();   // under the cap she walks, not stands
    expect(capSupport(LOWCAP.x + LOWCAP.r + 0.1, LOWCAP.z, 5)).toBeNull();
    expect(springAt(LOWCAP.x, LOWCAP.z)).toBe(LOWCAP.spring);
    expect(springAt(STEP.x, STEP.z)).toBeNull();
  });
  for (const [what, density] of [['the phone', 0.75], ['the computer', 1]] as const) {
    it(`stand clear of the trees (${what}), the path, the pond, the finds, the mysterious stars, the rocks of the ring and the rim of the world`, () => {
      const { placed, grove, drawing } = placeTrees(mulberry32(2024), density);
      const bad: string[] = [];
      for (const c of CAPS) {
        for (const t of [...placed, ...grove, ...drawing]) if (Math.hypot(c.x - t.x, c.z - t.z) < c.r + 2.5) bad.push(`tree ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
        const p = nearestOnPath(c.x, c.z);
        if (Math.hypot(c.x - p.x, c.z - p.z) < c.r + 3) bad.push('the path');
        if (Math.hypot(c.x - POND.x, c.z - POND.z) < POND.r + c.r + 2) bad.push('the pond');
        for (const f of [...COLLECT.items, ...OAKS, ...SUPPORTS]) if (Math.hypot(c.x - f.x, c.z - f.z) < c.r + 2) bad.push('a find or a support');
        for (const m of MYSTERY_SPOTS) if (Math.hypot(c.x - m.x, c.z - m.z) < c.r + 2.5) bad.push(`a star at ${m.x}, ${m.z}`);
        if (Math.hypot(c.x, c.z) > WORLD_R - 6) bad.push('the rim');
        for (const o of occluders()) if (Math.hypot(c.x - o.x, c.z - o.z) < o.r + (c === STEP ? 0.9 : c.r) && !(c === STEP && o.x === rock.x && o.z === rock.z)) bad.push(`a rock at ${o.x.toFixed(1)}, ${o.z.toFixed(1)}`);
      }
      expect([...new Set(bad)]).toEqual([]);
    });
  }
});

// ---- the heroine of the game's rules: the speed, the jump, the springy landing, the supports, the colliders ----
interface Body { x: number; z: number; y: number; vy: number; grounded: boolean }
const ground = (x: number, z: number, feet: number) => Math.max(height(x, z), support(x, z, feet) ?? -Infinity, capSupport(x, z, feet) ?? -Infinity);
/** One frame of the game's own movement (src/game/player.ts): a walk towards (tx, tz) that arrives, a jump, gravity, the throw. */
function step(b: Body, tx: number, tz: number, jump: boolean, dt = 1 / 60): void {
  const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz), v = Math.min(SPEED, d * 6);
  if (d > 0.02) { b.x += (dx / d) * v * dt; b.z += (dz / d) * v * dt; }
  const p = { x: b.x, z: b.z, y: b.y }; resolve(p, HAND); b.x = p.x; b.z = p.z;
  const g = ground(b.x, b.z, b.y);
  if (jump && b.grounded) { b.vy = JUMP; b.grounded = false; }
  [b.y, b.vy] = jumpStep(b.y, b.vy, dt);
  const under = ground(b.x, b.z, b.y);
  if (b.y <= under) {
    const spring = b.vy < -BOUNCE_FROM ? springAt(b.x, b.z) : null;
    b.y = under;
    if (spring) { b.vy = spring; b.grounded = false; } else { b.vy = 0; b.grounded = true; }
  } else if (b.grounded && b.y > g + 0.01) b.grounded = false;
}

interface Try { j1: number; e1: number; j2: number; e2: number }
/** A child's way up: run at the low cap, jump, steer to the tall one, walk to the rock, hop. Seconds to the top, or null. */
function wayUp(o: Try, limit = 40): number | null {
  const start = { x: LOWCAP.x + (LOWCAP.x - rock.x) / Math.hypot(LOWCAP.x - rock.x, LOWCAP.z - rock.z) * 3, z: LOWCAP.z + (LOWCAP.z - rock.z) / Math.hypot(LOWCAP.x - rock.x, LOWCAP.z - rock.z) * 3 };
  const b: Body = { x: start.x, z: start.z, y: height(start.x, start.z), vy: 0, grounded: true };
  /** Fell short: she walks back round to where she started (8 s), and tries again. */
  const again = (i: number) => { b.x = start.x; b.z = start.z; b.y = height(start.x, start.z); b.vy = 0; b.grounded = true; phase = 'run'; thrown = false; return i + 8 * 60; };
  let phase: 'run' | 'air' | 'walk' = 'run', thrown = false;
  for (let i = 0; i < limit * 60; i++) {
    let tx: number, tz: number, jump = false;
    if (phase !== 'run' && b.grounded && b.y < STEP.top - 0.5 && !(phase === 'air' && !thrown)) { i = again(i); continue; }
    if (phase === 'run') {
      tx = LOWCAP.x + o.e1; tz = LOWCAP.z;
      jump = b.grounded && Math.hypot(b.x - LOWCAP.x, b.z - LOWCAP.z) < o.j1;
      if (!b.grounded && b.vy > 3) phase = 'air';                  // she has jumped (a slope's fall is not a jump)
    } else {
      if (phase === 'air' && b.vy > 7) thrown = true;     // thrown by the cap: now aim at the tall one
      tx = phase === 'air' ? (thrown ? STEP.x + o.e2 : LOWCAP.x + o.e1) : rock.x; tz = phase === 'air' ? (thrown ? STEP.z : LOWCAP.z) : rock.z;
      if (phase === 'air' && b.grounded) {
        if (Math.abs(b.y - STEP.top) < 0.05) phase = 'walk';
        else { i = again(i); continue; }                              // came down on the grass: the next try
      }
      if (phase === 'walk') jump = b.grounded && Math.hypot(b.x - rock.x, b.z - rock.z) <= Math.hypot(STEP.x - rock.x, STEP.z - rock.z) - STEP.r + o.j2;   // at the cap's edge on the rock's side, `j2` m early
    }
    step(b, tx, tz, jump);
    if (b.grounded && Math.abs(b.y - rock.top) < 0.02 && Math.hypot(b.x - rock.x, b.z - rock.z) <= rock.r) return i / 60;
  }
  return null;
}

describe('the way up, played by the game\'s own rules', () => {
  const grid: Try[] = [];
  for (const j1 of [1.4, 1.9, 2.6]) for (const e1 of [-0.5, 0, 0.5]) for (const j2 of [0.1, 0.5, 0.9]) for (const e2 of [-0.9, 0, 0.9]) grid.push({ j1, e1, j2, e2 });
  it('a jump from the grass onto the low cap throws her onto the tall one', () => {
    const t = wayUp({ j1: 1.4, e1: 0, j2: 0.4, e2: 0 });
    expect(t).not.toBeNull();
    expect(t!).toBeLessThan(20);
  });
  it('she gets to the top within 40 s of trying, whichever way a child would go (late or early jump, off by half a metre)', () => {
    const times = grid.map((o) => wayUp(o));
    const ok = times.filter((x) => x !== null).length;
    expect(ok / grid.length, `${ok} of ${grid.length}`).toBeGreaterThanOrEqual(1);
    // and each mistake of the aim is forgiven: the one that fails stays rare and is told
    const failed = grid.filter((_, i) => times[i] === null).map((o) => JSON.stringify(o));
    expect(failed.length).toBe(0);
  });
  it('down is always possible: from the tall cap in every direction; from the rock\'s top by every way that is not into the ring\'s neighbours (they are walls up there too)', () => {
    const outward = Math.atan2(rock.x - GLADE.x, rock.z - GLADE.z);
    for (const from of [{ x: rock.x, z: rock.z, y: rock.top, rock: true }, { x: STEP.x, z: STEP.z, y: STEP.top, rock: false }]) {
      let stuck = 0;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, b: Body = { x: from.x, z: from.z, y: from.y, vy: 0, grounded: true };
        // she keeps walking the same way (not arriving at a point): off the edge, down, over the springy cap if it is there
        const tx = from.x + Math.sin(a) * 60, tz = from.z + Math.cos(a) * 60;
        let t = 0;
        for (; t < 30 * 60; t++) { step(b, tx, tz, false); if (b.grounded && Math.abs(b.y - height(b.x, b.z)) < 0.05) break; }
        if (t >= 30 * 60) { stuck++; if (!from.rock || Math.abs(Math.atan2(Math.sin(a - outward), Math.cos(a - outward))) < Math.PI / 2) expect.fail(`from ${from.y.toFixed(1)} in direction ${k}: stuck at ${b.x.toFixed(1)}, ${b.z.toFixed(1)}, ${b.y.toFixed(2)}`); }
      }
      expect(stuck, from.rock ? 'into the ring only' : 'none off the cap').toBeLessThanOrEqual(from.rock ? 8 : 0);
    }
  });
  it('the stems hold her off but let her over the low cap once she is up', () => {
    expect(colliders.some((c) => c.x === STEP.x && c.z === STEP.z)).toBe(true);
    const p = { x: LOWCAP.x + 0.2, z: LOWCAP.z, y: LOWCAP.top + 0.05 }; resolve(p, HAND);
    expect(Math.hypot(p.x - LOWCAP.x - 0.2, p.z - LOWCAP.z)).toBeLessThan(1e-9);
  });
});
