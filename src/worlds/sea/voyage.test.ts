/** Pantsyr's voyage at the captain's porthole (./voyage.ts): when it is due, what is kept, where its button and seats are. */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ACTS, ASIDE, GIVE_UP, GIVE_UP_OUT, HIS_SEAT, INVITE_R, PORTHOLE, SEAT, TALK_R, givenUp, inviteAt, voyageDue, voyageOf, voyageValue, type Phase } from './voyage';
import { CABIN, HOLD, ZONES } from './layout';
import { holdOf } from './hold';

type M = { v: string; day: string };
const marks = (m: Record<string, M | unknown>) => (k: string) => (m[k] as M) ?? null;
const home = { x: ZONES.ship.x - 2, z: ZONES.ship.z + 4 };

describe('Pantsyr\'s voyage', () => {
  it('due once his chain is done and the hold open, until the voyage is played', () => {
    expect(voyageDue(false, true, marks({}))).toBe(false);
    expect(voyageDue(true, false, marks({}))).toBe(false);
    expect(voyageDue(true, true, marks({}))).toBe(true);
    expect(voyageDue(true, true, marks({ voyage: { v: 'bubbles,light', day: '2026-12-07' } }))).toBe(false);
  });
  it('the order she chose is kept; a damaged mark is none (and the scene due again)', () => {
    expect(voyageOf(marks({ voyage: { v: voyageValue(['light', 'bubbles']), day: '2026-12-07' } }))).toEqual(['light', 'bubbles']);
    expect(voyageOf(marks({ voyage: { v: 'bubbles,light', day: '2026-12-07' } }))).toEqual(['bubbles', 'light']);
    for (const v of ['light', 'light,light', 'light,bubbles,light', 'whale,light', ''])
      expect(voyageOf(marks({ voyage: { v, day: '2026-12-07' } })), v).toBeNull();
    expect(voyageDue(true, true, marks({ voyage: { v: 'x', day: '2026-12-07' } }))).toBe(true);
    expect(ACTS).toEqual(['light', 'bubbles']);
  });
  it('the button behind him, out of his talk\'s reach and of the cabin\'s door', () => {
    const src = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/id: 'pantsyr', emoji: '🐢', x: ZONES\.ship\.x - 2, z: ZONES\.ship\.z \+ 4, heading: 2\.6,/);
    const at = inviteAt(home);
    expect(Math.hypot(at.x - home.x, at.z - home.z)).toBeGreaterThan(TALK_R + INVITE_R);
    // the door of the hold outside reaches 2.6 m (./hold.ts spots)
    expect(Math.hypot(at.x - CABIN.x, at.z - CABIN.z)).toBeGreaterThan(2.6 + INVITE_R);
  });
  it('the seats by the porthole are in the hold, clear of its chest and barrels; the porthole is in its back wall', () => {
    const h = holdOf();
    expect(PORTHOLE.z).toBe(HOLD.z - HOLD.half);
    for (const s of [SEAT, HIS_SEAT, ASIDE]) {
      expect(Math.abs(s.x - HOLD.x)).toBeLessThan(HOLD.half - 0.5);
      expect(Math.abs(s.z - HOLD.z)).toBeLessThan(HOLD.half - 0.5);
      for (const b of [...h.barrels, h.chest]) expect(Math.hypot(s.x - b.x, s.z - b.z)).toBeGreaterThan(1.1);
    }
    // her seat out of the reach of the chest's button (./secrets.ts: 2 m before it), so the card of the acts stays
    expect(Math.hypot(SEAT.x - h.chest.x, SEAT.z - h.chest.z)).toBeGreaterThan(3);
    // she can walk to the door: further from the porthole than GIVE_UP, so leaving it starts the scene over
    expect(Math.hypot(h.doorIn.x - PORTHOLE.x, h.doorIn.z - PORTHOLE.z)).toBeGreaterThan(GIVE_UP);
  });
  it('given up: far from him before the hold, out of the hold or away from the porthole in it', () => {
    const far = { x: home.x + GIVE_UP_OUT + 1, z: home.z }, near = { x: home.x + 2, z: home.z };
    expect(givenUp('ask', far, false, home)).toBe(true);
    expect(givenUp('ask', near, false, home)).toBe(false);
    const seat = { x: SEAT.x, z: SEAT.z }, door = holdOf().doorIn;
    for (const p of ['pick', 'knock', 'act', 'monster', 'turn', 'wave'] as Phase[]) {
      expect(givenUp(p, seat, true, home), p).toBe(false);
      expect(givenUp(p, door, true, home), p).toBe(true);
      expect(givenUp(p, seat, false, home), p).toBe(true);
    }
    for (const p of ['idle', 'in', 'done'] as Phase[]) expect(givenUp(p, door, false, home), p).toBe(false);
  });
  it('he is seated by the porthole as the card of the acts comes, whether a frame came between the hold\'s two timers or not', () => {
    const src = (import.meta.glob(['./voyage-play.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>)['./voyage-play.ts'];
    const pick = src.slice(src.indexOf('const pick = async'), src.indexOf('const pick = async') + 600);
    expect(pick.indexOf('seatHim();')).toBeGreaterThan(0);
    expect(pick.indexOf('seatHim();')).toBeLessThan(pick.indexOf('view();'));
    expect(src).toContain("if (phase === 'in' && inside) seatHim();");
  });
});
