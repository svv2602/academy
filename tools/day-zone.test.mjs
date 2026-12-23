/** The zone of a walkthrough near midnight (tools/day-zone.mjs). */
import { afterEach, describe, expect, it } from 'vitest';
import { DAY_MARGIN_MIN, dayZone, keepOneDay } from './day-zone.mjs';

const zoneWas = process.env.TZ;
afterEach(() => { if (zoneWas === undefined) delete process.env.TZ; else process.env.TZ = zoneWas; });
/** The moment `utc` seen from `zone`. */
const at = (zone, utc) => { process.env.TZ = zone; return new Date(utc); };

describe('dayZone', () => {
  it('leaves a run far from midnight as it is', () => {
    expect(dayZone(at('Etc/GMT-2', '2026-12-23T08:00:00Z'), {})).toBeNull();
    expect(dayZone(at('UTC', '2026-12-23T00:05:00Z'), {})).toBeNull();
  });
  it('moves a run near midnight to the zone where it is noon, whatever the hour of the world', () => {
    for (let h = 0; h < 24; h++) {
      const utc = `2026-12-23T${String(h).padStart(2, '0')}:55:00Z`;
      // a zone of the machine where this moment is 23:55 (the sign in an Etc name is the reverse of the offset)
      const ahead = ((23 - h + 12) % 24) - 12, late = `Etc/GMT${ahead > 0 ? '-' : '+'}${Math.abs(ahead)}`;
      const zone = dayZone(at(late, utc), {});
      expect(zone, `${h}:55 UTC`).not.toBeNull();
      expect(at(zone, utc).getHours(), `${h}:55 UTC in ${zone}`).toBe(12);
    }
  });
  it('begins at the margin', () => {
    const before = 24 * 60 - DAY_MARGIN_MIN - 1, hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    expect(dayZone(at('UTC', `2026-12-23T${hm(before)}:00Z`), {})).toBeNull();
    expect(dayZone(at('UTC', `2026-12-23T${hm(before + 1)}:00Z`), {})).not.toBeNull();
  });
  it('keeps a zone given, a decision taken before, and a phone\'s own', () => {
    const late = () => at('UTC', '2026-12-23T23:55:00Z');
    for (const env of [{ TZ: 'Europe/Kyiv' }, { E2E_DAY: '1' }, { E2E_PHONE: 'adb' }]) expect(dayZone(late(), env)).toBeNull();
  });
  it('is decided once: the children of a run find it taken', () => {
    const env = {}, said = [];
    keepOneDay(env, (l) => said.push(l));
    expect(env.E2E_DAY).toBe('1');
    const zone = env.TZ;
    keepOneDay(env, (l) => said.push(l));
    expect(env.TZ).toBe(zone);
    expect(said.length).toBeLessThanOrEqual(1);
  });
});
