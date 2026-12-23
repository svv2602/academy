/**
 * "The maze of paths" (./maze.ts, WORLD-14): the description on every level (one way goes on with the pattern, the looks
 * tell apart by shape alone), the paths (one way through, every wrong way a loop back to its fork, the hedge closed: no
 * way round a fork across the grass) and the judge of her walking (the right way passes a fork, a wrong one is one
 * mistake per walk into it, two at a fork light the right way, a kept middle goes on from its fork).
 */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createRng } from '../../core/rng';
import { coverScene } from '../snow';
import {
  CLEAR, LANES, ROW_SIDE, SEAL, LOOKS, MAZE_BY_LEVEL, TAKE, STONE_STEP, STONE_JUMP, STONE_HOP, STONE_ROCK, generateMaze, layMaze, lineDist, mazeWalk, showMaze,
  type MazeFrame, type MazeGeo, type MazeSpec, type Place,
} from './maze';

const FRAME: MazeFrame = { origin: { x: -41, z: 31 }, along: { x: -1, z: 0 }, across: { x: 0, z: -1 }, lengths: [21, 21, 25.5, 25.5, 27.5, 27.5], gap: 6 };
const specs = (level: number, n = 30): MazeSpec[] => Array.from({ length: n }, (_, i) => generateMaze(level, createRng(`maze-test:${level}:${i}`)));

/** The period of a row: the shortest p that repeats it. */
const period = (row: readonly number[]) => [1, 2, 3, 4].find((p) => row.every((x, i) => i < p || x === row[i - p]))!;

describe('the description by the level of "Patterns"', () => {
  it('has 3-6 forks, two ways from level 1 and three from level 3', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      for (const s of specs(level)) {
        expect(s.forks).toHaveLength(MAZE_BY_LEVEL[level].forks);
        for (const f of s.forks) expect(f.ways).toHaveLength(MAZE_BY_LEVEL[level].ways);
      }
    }
    expect(Object.values(MAZE_BY_LEVEL).map((b) => b.forks)).toEqual([3, 4, 4, 5, 6]);
  });

  it('at every fork exactly one way goes on with the pattern of the row, the ways all different', () => {
    for (const level of [1, 2, 3, 4, 5]) {
      for (const s of specs(level)) {
        for (const f of s.forks) {
          const p = period(f.row);
          expect(p).toBeGreaterThanOrEqual(2);
          expect(f.row.length).toBeGreaterThan(p * 2);                 // two whole units and the start of a third
          const next = f.row[f.row.length - p];
          expect(f.ways[f.answer]).toBe(next);
          expect(f.ways.filter((w) => w === next)).toHaveLength(1);
          expect(new Set(f.ways).size).toBe(f.ways.length);
        }
      }
    }
  });

  it('reads by shape alone: two different elements never share a shape (nor a colour)', () => {
    expect(new Set(LOOKS.map((l) => l.shape)).size).toBe(LOOKS.length);
    expect(new Set(LOOKS.map((l) => l.color)).size).toBe(LOOKS.length);
    for (const s of specs(5)) for (const f of s.forks) for (const x of [...f.row, ...f.ways]) expect(LOOKS[x]).toBeDefined();
  });

  it('is the same for the same seed: a kept middle meets its own maze again', () => {
    expect(generateMaze(4, createRng('a'))).toEqual(generateMaze(4, createRng('a')));
  });
});

/** Is (x, z) free for her (radius 0.4) among the colliders of the hedge (`walls`, 0.45 each)? */
function freeAt(geo: MazeGeo, x: number, z: number): boolean {
  return geo.walls.every((b) => Math.hypot(b.x - x, b.z - z) >= 0.85);
}

/**
 * The cells of a 0.25 m grid she can walk to from the way in, inside the hedge (and one step out of it). Each with the
 * length along the trunk of the nearest path (a way counts at its fork): she can only go on from a cell to a cell near it.
 */
function reach(geo: MazeGeo, pad = 8) {
  const xs = geo.bushes.map((b) => b.x), zs = geo.bushes.map((b) => b.z);
  const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, z0 = Math.min(...zs) - pad, z1 = Math.max(...zs) + pad;
  const step = 0.25, nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step);
  const inside = (x: number, z: number) => x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs);
  const seen = new Uint8Array(nx * nz), cells: Place[] = [];
  const at = (p: Place) => [Math.round((p.x - x0) / step), Math.round((p.z - z0) / step)];
  const [sx, sz] = at(geo.trunk[1]);               // the first lane's start, just inside the way in
  const queue = [[sx, sz]];
  seen[sz * nx + sx] = 1;
  while (queue.length) {
    const [i, k] = queue.pop()!;
    const x = x0 + i * step, z = z0 + k * step;
    cells.push({ x, z });
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = k + dk;
      if (a < 0 || b < 0 || a >= nx || b >= nz || seen[b * nx + a]) continue;
      const px = x0 + a * step, pz = z0 + b * step;
      // only inside the frame of the hedge: outside it the maze is left (by the way in or out)
      if (!inside(px, pz) && !inside(x, z)) continue;
      if (!freeAt(geo, px, pz)) continue;
      seen[b * nx + a] = 1;
      queue.push([a, b]);
    }
  }
  return { cells, inside };
}

/** The length along the trunk of its point nearest to (x, z). */
function along(trunk: readonly Place[], x: number, z: number): number {
  let best = Infinity, at = 0, s = 0;
  for (let i = 0; i < trunk.length - 1; i++) {
    const a = trunk[i], b = trunk[i + 1], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (len * len || 1)));
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) { best = d; at = s + t * len; }
    s += len;
  }
  return at;
}

describe('the paths in their frame', { timeout: 30000 }, () => {
  it('runs one trunk from the way in through every right way to the way out; every wrong way is a loop back to its fork', () => {
    for (const level of [1, 3, 5]) {
      for (const s of specs(level, 5)) {
        const geo = layMaze(s, FRAME);
        expect(geo.forks).toHaveLength(s.forks.length);
        expect(new Set(geo.forks.map((f) => f.lane)).size).toBe(s.forks.length);
        for (const [k, f] of geo.forks.entries()) {
          const right = f.ways.filter((w) => w.right);
          expect(right).toHaveLength(1);
          expect(f.ways.indexOf(right[0])).toBe(s.forks[k].answer);
          for (const p of right[0].line) expect(lineDist(geo.trunk, p.x, p.z)).toBeLessThan(1e-6);
          for (const w of f.ways.filter((x) => !x.right)) {
            expect(w.line[0]).toEqual(f.at);
            expect(w.line[w.line.length - 1]).toEqual(f.at);
            // its far part is off the trunk (a dead end of the hedge, not a way on)
            expect(Math.max(...w.line.map((p) => lineDist(geo.trunk, p.x, p.z)))).toBeGreaterThan(2 * SEAL);
          }
          // the row lies beside the trunk just before its fork, a border of its path
          for (const p of f.row) expect(lineDist(geo.trunk, p.x, p.z)).toBeCloseTo(ROW_SIDE, 6);
        }
        // the forks in the order she meets them along the trunk
        const order = geo.forks.map((f) => along(geo.trunk, f.at.x, f.at.z));
        expect([...order].sort((a, b) => a - b)).toEqual(order);
      }
    }
    expect(LANES).toBe(6);
  });

  it('leaves no bush on a path, nor so near it that she could not pass (but the bush in the middle of a loop)', () => {
    for (const s of [...specs(1, 3), ...specs(5, 3)]) {
      const geo = layMaze(s, FRAME);
      const isle = (p: Place) => geo.islands.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1e-6);
      for (const b of geo.bushes) if (!isle(b)) expect(lineDist(geo.trunk, b.x, b.z)).toBeGreaterThanOrEqual(SEAL - 1e-6);
    }
  });

  it('every path is wide enough for her, round the bush of a loop too', () => {
    for (const s of [...specs(1, 3), ...specs(5, 3)]) {
      const geo = layMaze(s, FRAME);
      for (const line of [geo.trunk, ...geo.forks.flatMap((f) => f.ways.map((w) => w.line))]) {
        for (const p of walk(line)) expect(freeAt(geo, p.x, p.z), `${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBe(true);
      }
    }
  });

  it('its colliders are the bushes she can reach: every bush within a step of a path, none deep in the hedge', () => {
    const geo = layMaze(specs(5, 1)[0], FRAME);
    const lines = [geo.trunk, ...geo.forks.flatMap((f) => f.ways.map((w) => w.line))];
    for (const b of geo.bushes) {
      const d = Math.min(...lines.map((l) => lineDist(l, b.x, b.z)));
      expect(geo.walls.includes(b)).toBe(d < CLEAR + 1.3);
    }
    expect(geo.walls.length).toBeLessThan(geo.bushes.length);
  });

  // one maze a test (2026-12-04): the four in one took 2.3 s of its 5 alone, and timed out under three runs at once
  it.each([[1, 1, 0], [3, 1, 0], [5, 1, 0], [5, 4, 3]])('is closed (level %i, %i maze(s) made, the one at %i): from the way in she walks every path to the way out and to every loop, and never across a hedge to a farther part', (level, n, i) => {
    {
      const s = specs(level, n)[i];
      const geo = layMaze(s, FRAME);
      const { cells, inside } = reach(geo);
      const near = (p: Place) => cells.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 0.3);
      expect(near(geo.trunk[geo.trunk.length - 2])).toBe(true);     // the last lane's end, just inside the way out
      for (const f of geo.forks) for (const w of f.ways) expect(near(w.line[Math.floor(w.line.length / 2)])).toBe(true);
      // going on from a cell to its neighbour never jumps along the trunk by more than LEAK: a jump would be a lane
      // walked into from the next one (20 m and more along the trunk). Within a fork a wrong loop may touch the jog of
      // the right way (some 7 m on along it): slipping from the one to the other is the mistake already counted.
      const wayOf = (c: Place) => geo.forks.find((f) => f.ways.some((w) => !w.right && lineDist(w.line, c.x, c.z) < CLEAR));
      const sOf = (c: Place) => { const f = wayOf(c); return along(geo.trunk, f ? f.at.x : c.x, f ? f.at.z : c.z); };
      const key = (c: Place) => `${Math.round(c.x * 4)},${Math.round(c.z * 4)}`;
      const s0 = new Map(cells.filter((c) => inside(c.x, c.z)).map((c) => [key(c), sOf(c)]));
      let jumps = 0;
      for (const c of cells) {
        if (!inside(c.x, c.z)) continue;
        const here = s0.get(key(c))!;
        for (const [dx, dz] of [[0.25, 0], [0, 0.25]]) {
          const n = s0.get(key({ x: c.x + dx, z: c.z + dz }));
          if (n !== undefined && Math.abs(n - here) > LEAK) jumps++;
        }
      }
      expect(jumps).toBe(0);
    }
  });
});

/** m along the trunk two neighbouring cells may lie apart: more than a fork spans, less than a lane. */
const LEAK = 12;

/** Her points along a line, every 0.3 m. */
function walk(line: readonly Place[]): Place[] {
  const out: Place[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = 0; d < len; d += 0.3) out.push({ x: a.x + ((b.x - a.x) * d) / len, z: a.z + ((b.z - a.z) * d) / len });
  }
  out.push(line[line.length - 1]);
  return out;
}

describe('the judge of her walking', () => {
  const s = generateMaze(5, createRng('walk')), geo = layMaze(s, FRAME);

  it('the trunk walked from the way in passes every fork in turn and ends at the way out, with no mistake', () => {
    const w = mazeWalk(geo), seen: string[] = [];
    for (const p of walk(geo.trunk)) { const r = w.step(p.x, p.z); if (r) seen.push(r); }
    expect(seen).toEqual([...s.forks.map(() => 'right'), 'end']);
    expect(w.done).toBe(true);
    expect(w.wrongs).toBe(0);
  });

  it('a wrong way is one mistake per walk into it; two at a fork light the right way; the right one passes it', () => {
    const w = mazeWalk(geo), f = geo.forks[0], wrong = f.ways.find((x) => !x.right)!;
    for (const p of walk(geo.trunk.slice(0, geo.trunk.findIndex((q) => q === f.at) + 1))) w.step(p.x, p.z);
    expect(w.passed).toBe(0);
    const loop = walk(wrong.line).map((p) => w.step(p.x, p.z)).filter(Boolean);
    expect(loop).toEqual(['wrong']);                    // round the loop and back: one mistake
    expect(w.glow).toBe(false);
    expect(walk(wrong.line).map((p) => w.step(p.x, p.z)).filter(Boolean)).toEqual(['wrong']);
    expect(w.wrongsHere).toBe(2);
    expect(w.glow).toBe(true);
    const right = f.ways.find((x) => x.right)!;
    expect(walk(right.line).map((p) => w.step(p.x, p.z)).filter(Boolean)).toEqual(['right']);
    expect(w.passed).toBe(1);
    expect(w.glow).toBe(false);
    expect(w.wrongs).toBe(2);
    expect(w.taken).toBe(f.ways.indexOf(right));
  });

  it('tells which way it judged last: the wrong one walked into', () => {
    const w = mazeWalk(geo), f = geo.forks[0], wi = f.ways.findIndex((x) => !x.right);
    expect(w.taken).toBe(-1);
    for (const p of walk(geo.trunk.slice(0, geo.trunk.findIndex((q) => q === f.at) + 1))) w.step(p.x, p.z);
    walk(f.ways[wi].line).forEach((p) => w.step(p.x, p.z));
    expect(w.taken).toBe(wi);
  });

  it('the maze walked back from its way out is no choice at any fork', () => {
    const w = mazeWalk(geo);
    const back = walk([...geo.trunk].reverse()).map((p) => w.step(p.x, p.z)).filter(Boolean);
    // back at the first fork from its right way she has come to it: only the row of the pattern is left behind her
    expect(back.filter((r) => r === 'right' || r === 'end')).toEqual([]);
    expect(w.passed).toBe(0);
  });

  it('takes a way only TAKE m from its fork: standing at the fork decides nothing', () => {
    const w = mazeWalk(geo), f = geo.forks[0];
    for (const way of f.ways) {
      const p = way.line[1], d = Math.hypot(p.x - f.at.x, p.z - f.at.z), k = (TAKE - 0.3) / d;
      expect(w.step(f.at.x + (p.x - f.at.x) * k, f.at.z + (p.z - f.at.z) * k)).toBeNull();
    }
  });

  it('a kept middle goes on from its fork: she comes back in just after the last fork passed', () => {
    const w = mazeWalk(geo, 2);
    expect(w.passed).toBe(2);
    expect(w.resumeAt()).toEqual(geo.forks[1].after);
    expect(mazeWalk(geo).resumeAt()).toEqual(geo.start);
    expect(mazeWalk(geo, 99).passed).toBe(geo.forks.length);
    // from there the rest of the trunk passes the forks left
    const from = geo.trunk.findIndex((q) => q === geo.forks[1].after);
    const seen = walk(geo.trunk.slice(from)).map((p) => w.step(p.x, p.z)).filter(Boolean);
    expect(seen).toEqual([...s.forks.slice(2).map(() => 'right'), 'end']);
  });
});

describe('the maze in a winter', () => {
  it('a maze laid before the snow covers the world: the hedge takes it, the path, its stones, the rows and the rings do not', () => {
    const s = specs(3, 1)[0], scene = new THREE.Scene();
    showMaze(scene, s, layMaze(s, FRAME), () => 0);
    coverScene(scene);
    const snowed: string[] = [];
    scene.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && m.customProgramCacheKey().includes('|snow')) snowed.push(o.name); });
    expect(snowed).toEqual(['maze-hedge']);
  });
});

describe('the show', () => {
  it('draws the hedge in one instanced mesh that casts no shadow, a mesh per look, and leaves nothing once disposed', () => {
    const scene = new THREE.Scene(), s = generateMaze(3, createRng('show')), geo = layMaze(s, FRAME);
    const show = showMaze(scene, s, geo, () => 0);
    const hedge = scene.getObjectByName('maze-hedge') as THREE.InstancedMesh;
    expect(hedge.count).toBe(geo.bushes.length);
    expect(hedge.castShadow).toBe(false);
    const looks = new Set([...s.forks.flatMap((f) => [...f.row, ...f.ways])].map((i) => LOOKS[i].shape));
    for (const shape of looks) expect(scene.getObjectByName(`maze-${shape}`)).toBeDefined();
    show.update(0, 1);
    show.dispose();
    expect(scene.children).toHaveLength(0);
  });
});

describe('the ring of the next stone (the customer\'s word of 2026-11-26)', () => {
  const s = generateMaze(5, createRng('ring')), geo = layMaze(s, FRAME);
  const flat = (v: THREE.Vector3) => ({ x: +v.x.toFixed(3), z: +v.z.toFixed(3) });
  const placeOf = (p: Place) => ({ x: +p.x.toFixed(3), z: +p.z.toFixed(3) });
  const answer = (k: number) => s.forks[k].answer, wrongOf = (k: number) => s.forks[k].ways.findIndex((_, w) => w !== s.forks[k].answer);

  it('lies one step after the last stone of every row, on its line, clear of the hedge', () => {
    for (const f of geo.forks) {
      const last = f.row[f.row.length - 1], before = f.row[f.row.length - 2];
      expect(Math.hypot(f.slot.x - last.x, f.slot.z - last.z)).toBeCloseTo(STONE_STEP, 5);
      // on the line of the row, going on the way the row goes
      expect((f.slot.x - last.x) * (last.x - before.x) + (f.slot.z - last.z) * (last.z - before.z)).toBeGreaterThan(0);
      for (const b of geo.bushes) expect(Math.hypot(b.x - f.slot.x, b.z - f.slot.z), 'a bush over the ring').toBeGreaterThan(0.6);
    }
  });

  it('is shown for every row not full; the forks passed (a kept middle) show their rows full at once', () => {
    const scene = new THREE.Scene(), show = showMaze(scene, s, geo, () => 0, 2);
    expect(scene.getObjectByName('maze-rings')).toBeDefined();
    expect(show.filled).toBe(2);
    expect(geo.forks.map((_, k) => show.ringShown(k))).toEqual(geo.forks.map((_, k) => k >= 2));
    for (const k of [0, 1]) {
      const st = show.stoneAt(k, answer(k));
      expect(flat(st.p)).toEqual(placeOf(geo.forks[k].slot));
      expect(st.scale).toBeCloseTo(1, 5);
    }
    expect(flat(show.stoneAt(2, answer(2)).p)).toEqual(placeOf(geo.forks[2].ways[answer(2)].stone));
    expect(show.moving).toBe(false);
    show.dispose();
  });

  it('the right way taken: its stone jumps over the ground into the ring, lands once, the flash runs along the row and ends', () => {
    const scene = new THREE.Scene(), show = showMaze(scene, s, geo, () => 0), landed = vi.fn();
    show.update(10, -1);
    show.fill(0, landed);
    expect(show.ringShown(0)).toBe(false);
    show.update(10 + STONE_JUMP / 2, -1);
    const mid = show.stoneAt(0, answer(0)).p;
    expect(mid.y).toBeGreaterThan(0.5);                                           // in the air, half way
    expect(landed).not.toHaveBeenCalled();
    show.update(10 + STONE_JUMP + 0.01, -1);
    expect(landed).toHaveBeenCalledTimes(1);
    expect(show.moving).toBe(true);                                               // the flash along the row
    for (let t = 10.6; t < 13; t += 0.05) show.update(t, -1);
    expect(show.moving).toBe(false);
    const st = show.stoneAt(0, answer(0));
    expect(flat(st.p)).toEqual(placeOf(geo.forks[0].slot));
    expect(st.p.y).toBeCloseTo(0.01, 5);
    expect(st.scale).toBeCloseTo(1, 5);
    expect(landed).toHaveBeenCalledTimes(1);
    show.fill(0, landed);                                                         // a row full stays as it is
    expect(show.moving).toBe(false);
    show.dispose();
  });

  it('a wrong way: its stone hops toward the ring, rocks and is back at its place; the right one never does', () => {
    const scene = new THREE.Scene(), show = showMaze(scene, s, geo, () => 0), w = wrongOf(0);
    const home = show.stoneAt(0, w).p.clone();
    show.update(5, -1);
    show.refuse(0, w);
    show.update(5 + STONE_HOP, -1);
    const there = show.stoneAt(0, w).p;
    const ring = geo.forks[0].slot;
    expect(Math.hypot(there.x - ring.x, there.z - ring.z)).toBeLessThan(Math.hypot(home.x - ring.x, home.z - ring.z) - 0.3);
    for (let t = 5 + STONE_HOP; t < 5 + 2 * STONE_HOP + STONE_ROCK + 0.2; t += 0.05) show.update(t, -1);
    expect(show.moving).toBe(false);
    const back = show.stoneAt(0, w).p;
    expect([back.x, back.y, back.z].map((v) => +v.toFixed(5))).toEqual([home.x, home.y, home.z].map((v) => +v.toFixed(5)));
    expect(show.ringShown(0)).toBe(true);                                         // nothing is taken for it
    show.refuse(0, answer(0));
    expect(show.moving).toBe(false);
    show.dispose();
  });
});
