/** What mum and dad say (./family-rules.ts). */
import { describe, expect, it } from 'vitest';
import { AGAIN, BYE, GO, HELLO, boardLine, doingOf, goLine, lifeLine, morningLines, praiseOf, whoOf, type FamilyKey } from './family-rules';
import { strings } from './strings';
import type { FamilyDeeds } from '../../game/family-day';

const none: FamilyDeeds = { help: false, find: false, many: false, crop: false, task: false, mistake: false, busy: false };

describe('the home of her family', () => {
  it('praises one deed of the day, and nothing when nothing was done', () => {
    expect(praiseOf(none)).toBeNull();
    expect(praiseOf({ ...none, task: true })).toBe('dad_praise_task');
    expect(praiseOf({ ...none, task: true, mistake: true })).toBe('mom_praise_mistake');
    expect(praiseOf({ ...none, task: true, busy: true })).toBe('dad_praise_tried');
    expect(praiseOf({ ...none, task: true, crop: true, help: true })).toBe('mom_praise_help');
  });
  it('reminds of the homework while it waits, praises it done, says nothing of a board with nothing', () => {
    expect(boardLine('none', 0)).toBeNull();
    expect(boardLine('waits', 0)).toBe('mom_board_wait');
    expect([boardLine('done', 0), boardLine('done', 1)]).toEqual(['dad_board_done', 'mom_board_play']);
  });
  it('points to a world she has been to and not finished, in turns; else to the cat', () => {
    const w = { fairy: { final: true }, forest: {}, sea: {} };
    expect([goLine(w, 0), goLine(w, 1), goLine(w, 2)]).toEqual(['dad_go_forest', 'mom_go_sea', 'dad_go_forest']);
    expect(goLine({ fairy: { final: true } }, 0)).toBe('mom_go_cat');
  });
  it('greets in the morning, asks where to - or names the begun journey - and reminds of the board', () => {
    expect(morningLines(1, undefined, false)).toEqual(['mom_day_hello', 'dad_where']);
    expect(morningLines(2, 'sea', true)).toEqual(['dad_day_hello', 'mom_again_sea', 'mom_board_wait']);
    expect(morningLines(2, 'nowhere', false)).toEqual(['dad_day_hello', 'mom_where']);
  });
  it('every line has its text, and the one who says it is in its name', () => {
    const uk = strings.table.uk as Record<string, string>;
    const keys: FamilyKey[] = [...HELLO, ...BYE, ...Object.values(GO), 'mom_go_cat', 'mom_board_wait', 'dad_board_done', 'mom_board_play', lifeLine('mom', doingOf(1)), lifeLine('dad', doingOf(1)), lifeLine('dad', doingOf(2)), ...Object.values(AGAIN), ...morningLines(1, undefined, true), ...morningLines(2, undefined, true), 'dad_supper_how', 'mom_supper_sit'];
    for (const k of keys) expect(uk[k], k).toBeTruthy();
    expect([whoOf('mom_tea'), whoOf('dad_fence')]).toEqual(['mom', 'dad']);
  });
});
