/**
 * Hide-and-seek with Imbir (PLAY-52, ./hide.ts): his places behind the houses of the gingerbread town and its tower - most
 * of him hidden from his home, an edge of him out; never the same place twice running; the course of a game - started,
 * a sign asked, found, home; over when she walks away or something else begins.
 */
import { describe, expect, it, vi } from 'vitest';
import { ZONES } from './layout';
import { AWAY_R, FOUND_R, FOUND_S, HIDE_HOME, IMBIR, PEEK, createHide, hidePlaces, hiders, nextPlace, passes, walls, type HideHost, type HidePlace } from './hide';

describe('his places to hide', () => {
  const places = hidePlaces();

  it('at least three, each behind a house of the town or its tower, clear of every wall, within the town', () => {
    expect(hiders().length).toBeGreaterThanOrEqual(3);
    expect(places.length).toBeGreaterThanOrEqual(3);
    for (const p of places) {
      for (const w of walls()) expect(Math.hypot(p.x - w.x, p.z - w.z), `${p.id} clear`).toBeGreaterThan(w.r + IMBIR.r);
      expect(Math.hypot(p.x - ZONES.town.x, p.z - ZONES.town.z)).toBeLessThan(16);
      // farther from his home than what hides him: behind it
      expect(Math.hypot(p.x - HIDE_HOME.x, p.z - HIDE_HOME.z)).toBeGreaterThan(Math.hypot(p.by.x - HIDE_HOME.x, p.by.z - HIDE_HOME.z));
    }
  });

  it('seen from his home: his middle behind it, an edge of him out past its side', () => {
    for (const p of places) {
      expect(passes(HIDE_HOME, p, p.by), `${p.id}: the line to his middle crosses it`).toBeLessThan(p.by.r);
      // the side of him away from its middle
      const dx = p.x - HIDE_HOME.x, dz = p.z - HIDE_HOME.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      const s = Math.sign((p.by.x - HIDE_HOME.x) * nx + (p.by.z - HIDE_HOME.z) * nz) || 1;
      const edge = { x: p.x - s * nx * IMBIR.r, z: p.z - s * nz * IMBIR.r };
      expect(passes(HIDE_HOME, edge, p.by), `${p.id}: an edge of him out`).toBeGreaterThan(p.by.r);
      expect(passes(HIDE_HOME, edge, p.by), `${p.id}: no more than an edge`).toBeLessThan(p.by.r + PEEK + 0.01);
    }
  });

  it('never the same place twice running; every one of them in time', () => {
    let last: string | null = null;
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const p = nextPlace(places, last, (i * 0.37) % 1);
      expect(p.id).not.toBe(last);
      seen.add(p.id); last = p.id;
    }
    expect(seen.size).toBe(places.length);
  });
});

describe('a game', () => {
  const setup = () => {
    const did: string[] = [];
    const host: HideHost = {
      move: (at) => { did.push(`move ${at?.id ?? 'home'}`); }, puff: () => { did.push('puff'); },
      say: (k) => { did.push(k); }, cheer: () => { did.push('cheer'); }, blink: (ms) => { did.push(`blink ${ms}`); },
      found: vi.fn(() => { did.push('mark'); }),
    };
    const places: HidePlace[] = hidePlaces();
    return { did, host, places, hide: createHide(host, places) };
  };

  it('started: he says go, she closes her eyes, he goes in a puff; a sign: a puff and his answer, as often as asked', () => {
    const { did, hide } = setup();
    hide.sign();
    expect(did).toEqual([]);                           // none while he is home
    hide.start(0.1);
    const at = hide.at()!;
    expect([hide.phase(), did]).toEqual(['hidden', ['imbir_hide_go', 'blink 1200', 'puff', `move ${at.id}`]]);
    did.length = 0;
    hide.sign(); hide.sign();
    expect(did).toEqual(['puff', 'imbir_hide_here', 'puff', 'imbir_hide_here']);
    expect(hide.last().signs).toBe(2);
  });

  it('found near him: glad where he hid, the mark; home after a while; again - another place', () => {
    const { did, host, hide } = setup();
    hide.start(0.1);
    const at = hide.at()!;
    did.length = 0;
    expect(hide.update(0.1, { x: at.x + FOUND_R + 1, z: at.z }, false)).toBeNull();
    expect(hide.update(0.1, { x: at.x + FOUND_R - 0.1, z: at.z }, false)).toBe('found');
    expect(did).toEqual(['cheer', 'imbir_hide_found', 'puff', 'mark']);
    expect(host.found).toHaveBeenCalledTimes(1);
    expect(hide.phase()).toBe('found');
    hide.update(FOUND_S - 0.5, at, false);
    expect(hide.phase()).toBe('found');
    hide.update(0.6, at, false);
    expect([hide.phase(), did.slice(-3)]).toEqual(['home', ['puff', 'move home', 'puff']]);
    expect(hide.last().end).toBe('found');
    hide.start(0.1);
    expect(hide.at()!.id).not.toBe(at.id);
  });

  it('over quietly: she walks out of the town; a scene, a task or a card of another begins; the world left', () => {
    for (const [why, hero, busy] of [['away', { x: ZONES.town.x + AWAY_R + 1, z: ZONES.town.z }, false], ['busy', HIDE_HOME, true]] as const) {
      const { did, host, hide } = setup();
      hide.start(0.5);
      did.length = 0;
      expect(hide.update(0.1, hero, busy)).toBe(why);
      expect([hide.phase(), hide.last().end, did]).toEqual(['home', why, ['puff', 'move home', 'puff']]);
      expect(host.found).not.toHaveBeenCalled();
    }
    const { hide } = setup();
    hide.start(0.5);
    hide.stop('left');
    expect([hide.phase(), hide.last().end]).toEqual(['home', 'left']);
  });

  it('found and glad, then something else begins: home at once, still found', () => {
    const { hide } = setup();
    hide.start(0.1);
    const at = hide.at()!;
    hide.update(0.1, at, false);
    hide.update(0.1, at, true);
    expect([hide.phase(), hide.last().end]).toEqual(['home', 'found']);
  });
});
