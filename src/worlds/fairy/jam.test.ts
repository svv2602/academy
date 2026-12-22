import { describe, expect, it } from 'vitest';
import { TREATS_MAX } from '../glade/kitchen-rules';
import { DONE, errandMark } from '../../game/errand-rule';
import { setMark } from '../../game/marks';
import { defaultWorld } from '../../core/save';
import { GLADE_TREATS_MAX, addTreat, jamDue, jamFlag } from './jam';

const done = (day: string) => { const ws = defaultWorld(); setMark(ws, errandMark('berries'), DONE, day); return ws; };

describe('the fox\'s jam on a later day than the berries', () => {
  it('none before the berries, none on their day; due on a later day, once for that day of berries', () => {
    expect(jamDue(defaultWorld(), '2026-12-22')).toBeNull();
    const ws = done('2026-12-21');
    expect(jamDue(ws, '2026-12-21')).toBeNull();
    expect(jamDue(ws, '2026-12-22')).toBe('2026-12-21');
    ws.flags[jamFlag('2026-12-21')] = true;
    expect(jamDue(ws, '2026-12-23')).toBeNull();
    const again = done('2026-12-25');                              // the berries of another day: a jar for them
    again.flags[jamFlag('2026-12-21')] = true;
    expect(jamDue(again, '2026-12-25')).toBeNull();
    expect(jamDue(again, '2026-12-26')).toBe('2026-12-25');
  });
  it('one treat more at the glade, up to the place\'s most; a damaged count reads none', () => {
    expect(GLADE_TREATS_MAX).toBe(TREATS_MAX);
    const g: Record<string, unknown> = {};
    addTreat(g); expect(g.treats).toBe(1);
    addTreat(g); expect(g.treats).toBe(2);
    g.treats = TREATS_MAX; addTreat(g); expect(g.treats).toBe(TREATS_MAX);
    g.treats = 'x'; addTreat(g); expect(g.treats).toBe(1);
  });
});
