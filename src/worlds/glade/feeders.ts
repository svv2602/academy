import * as THREE from 'three';
import { sfx } from '../../core/audio';
import { mulberry32 } from '../../core/util';
import { pieces, type Grid } from '../../game/build/grid';
import { shapeOf } from '../../game/build/pieces';
import type { Plant } from '../../game/build/plants';
import type { Game } from '../../game/context';
import type { Spot } from '../../game/player';
import { cropsOf } from './harvest';
import { cellWorld } from './houses';
import { canFill, eat, feederFor, feedersOf, fill, type Feed } from './feeder-rules';

/**
 * The feeders of the plot in the world (the rule: ./feeder-rules.ts): «Насипати» at a feeder fills it from the store;
 * the guests and the pets whose plant is in a feeder come to it by themselves, one now and then (each every FEED_EVERY s
 * of game time or so), eat one and go back to their place or house.
 */
/** m: «Насипати» shows with her this near a feeder; s of game time between one animal's meals at a feeder. */
export const FILL_REACH = 1.6, FEED_EVERY: readonly [number, number] = [20, 40];
/** m from a feeder's middle where an animal stands to eat. */
const AT_FEEDER = 0.6;

export interface FeederHost {
  readonly g: Game;
  readonly grid: () => Grid | null;
  /** The animals of the glade: their ids with their plants, and where they are. */
  readonly animals: () => { id: string; plant: Plant | null; at: { x: number; z: number } }[];
  /** Sends an animal to eat at a point; false - it is busy. */
  readonly visit: (id: string, at: { x: number; z: number }, eaten: () => boolean) => boolean;
  /** An animal ate: its joy is its own; the place's word. */
  readonly onEat?: (id: string) => void;
  /** The plot's own state that holds its feeders (`feeder`), and its middle - the second plot's (./layout.ts PLOT_NORTH); the store of crops is the place's. */
  readonly field?: Record<string, unknown>;
  readonly at?: { x: number; z: number };
}

export function createFeeders(host: FeederHost) {
  const { g } = host;
  const ws = g.ws as unknown as Record<string, unknown>, field = host.field ?? ws;
  const cellAt = (x: number, z: number) => cellWorld(x, z, host.at);
  const rnd = mulberry32(53);
  const next = new Map<string, number>();
  let clock = 0, tick = 0, eaten = 0;
  const feeders = (): Record<string, Feed> => feedersOf(field);
  const store = (f: Record<string, Feed>) => { if (Object.keys(f).length) field.feeder = f; else delete field.feeder; g.persist(); };
  /** The feeders standing on the plot (on any floor), their cells. */
  const standing = () => { const gr = host.grid(); return gr ? pieces(gr).filter((p) => shapeOf(p.piece.kind) === 'feeder').map((p) => ({ x: p.x, z: p.z })) : []; };

  const at = new THREE.Vector3();
  let near: { x: number; z: number } | null = null;
  const spot: Spot = {
    pos: at, r: FILL_REACH, label: 'glade_fill',
    // the nearest feeder with room for a crop of the store: the spot moves to it here
    on: () => {
      near = null;
      const h = g.hero.root.position, crops = cropsOf(ws), f = feeders();
      let best = FILL_REACH;
      for (const c of standing()) {
        if (!canFill(f[`${c.x},${c.z}`] ?? {}, crops)) continue;
        const m = cellAt(c.x, c.z), d = Math.hypot(m.x - h.x, m.z - h.z);
        if (d < best) { best = d; near = c; at.set(m.x, 0, m.z); }
      }
      return !!near;
    },
    run: () => { if (near) fillAt(near.x, near.z); },
  };
  function fillAt(x: number, z: number): string[] {
    const f = feeders(), key = `${x},${z}`, feed = f[key] ?? {}, crops = { ...cropsOf(ws) } as Feed;
    const moved = fill(feed, crops);
    if (!moved.length) return [];
    f[key] = feed;
    ws.crops = crops;
    store(f);
    const m = cellAt(x, z);
    g.sparks.burst(new THREE.Vector3(m.x, 0.8, m.z), '#fff2a8', 16, 1.4);
    sfx('pop');
    return moved;
  }

  return {
    spot,
    update(dt: number) {
      clock += dt; tick += dt;
      if (tick < 1) return;
      tick = 0;
      const stand = new Set(standing().map((c) => `${c.x},${c.z}`));
      // a feeder taken off the plot: what was in it goes with it
      const f = feeders();
      if (Object.keys(f).some((k) => !stand.has(k))) { for (const k of Object.keys(f)) if (!stand.has(k)) delete f[k]; store(f); }
      for (const a of host.animals()) {
        if (!a.plant) continue;
        const due = next.get(a.id) ?? (next.set(a.id, clock + FEED_EVERY[0] * rnd()), next.get(a.id)!);
        if (clock < due) continue;
        const key = feederFor(a.plant, feeders(), a.at, cellAt);
        if (!key) continue;
        const [x, z] = key.split(',').map(Number), m = cellAt(x, z), d = Math.hypot(a.at.x - m.x, a.at.z - m.z) || 1;
        const to = { x: m.x + ((a.at.x - m.x) / d) * AT_FEEDER, z: m.z + ((a.at.z - m.z) / d) * AT_FEEDER };
        const plant = a.plant, id = a.id;
        if (host.visit(id, to, () => { const ff = feeders(); if (!eat(ff, key, plant)) return false; store(ff); eaten++; host.onEat?.(id); return true; })) {
          next.set(id, clock + FEED_EVERY[0] + (FEED_EVERY[1] - FEED_EVERY[0]) * rnd());
        }
      }
    },
    /** The walkthrough's levers (`__game.feeders`, ?debug only). */
    levers: {
      state: () => ({ feeders: feeders(), standing: standing(), eaten }),
      fill: (x: number, z: number) => fillAt(x, z),
      /** Every animal's meal due now (instead of waiting its FEED_EVERY). */
      hungry: () => { for (const k of next.keys()) next.set(k, clock); for (const a of host.animals()) next.set(a.id, clock); tick = 1; },
    },
  };
}
