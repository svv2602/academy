/**
 * Pip's grandpa (WORLD-28, PLAY-43, PLAY-44): when he is met and shown, his stories by day and round, the farewell, the
 * visits every third day of play - read of the save and the day.
 */
import { describe, expect, it } from 'vitest';
import { defaultSave } from '../core/save';
import { MAP_PLACES } from '../ui/wordbook';
import { EN } from '../s2/strings-en';
import {
  GRANDPA_PIECES, GRANDPA_WORLDS, STORIES, STORY_WORD, VISIT_EVERY, farewellDue, flyHome, grandpaShown, mapWhole, meetGrandpa, meetsGrandpa,
  nextStory, pipHere, playedDays, storyDue, tellStory, visit, visitDue, visitHere, visitWorld,
} from './grandpa';

const met = (pieces: number[]) => { const s = defaultSave(); s.pip.met = true; s.pip.pieces = pieces; return s; };

describe('the grandpa met and shown (WORLD-28, 1а)', () => {
  it('the pieces of the worlds 3-5 are the sea\'s, the Sweet Land\'s and the sky\'s', () => {
    expect(GRANDPA_PIECES).toEqual(GRANDPA_WORLDS.map((w) => MAP_PLACES.indexOf(w) + 1));
    expect(GRANDPA_PIECES).toEqual([3, 4, 5]);
  });

  it('is met with the first piece of the worlds 3-5 - not with the pieces of the worlds 1-2 - once, and not with English off', () => {
    expect(meetsGrandpa(met([1, 2]))).toBe(false);
    for (const n of [3, 4, 5]) expect(meetsGrandpa(met([1, n])), `piece ${n}`).toBe(true);
    const s = met([4]);
    meetGrandpa(s);
    expect(meetsGrandpa(s)).toBe(false);
    const off = met([3]); off.english = false;
    expect(meetsGrandpa(off)).toBe(false);
  });

  it('stands beside Pip in the sea, the Sweet Land and the sky only, until Pip flies home', () => {
    const s = met([3]);
    expect(grandpaShown(s, 'sea')).toBe(false);          // not met yet
    meetGrandpa(s);
    expect(GRANDPA_WORLDS.map((w) => grandpaShown(s, w))).toEqual([true, true, true]);
    for (const w of ['fairy', 'forest', 'hub']) expect(grandpaShown(s, w), w).toBe(false);
    flyHome(s, '2026-12-05');
    expect(grandpaShown(s, 'sea')).toBe(false);
    expect(meetsGrandpa(s)).toBe(false);
  });
});

describe('his stories: three a world, a new one a day, round and round', () => {
  it('in order, one a day in each world; a world without stories has none', () => {
    const s = met([3]);
    expect(storyDue(s, 'sea', '2026-12-02')).toBe(true);
    expect(nextStory(s, 'sea')).toBe(STORIES.sea[0]);
    tellStory(s, 'sea', STORIES.sea[0], '2026-12-02');
    expect(storyDue(s, 'sea', '2026-12-02')).toBe(false);
    expect(storyDue(s, 'sky', '2026-12-02')).toBe(true);   // each world its own day
    expect(storyDue(s, 'sea', '2026-12-03')).toBe(true);
    expect(nextStory(s, 'sea')).toBe(STORIES.sea[1]);
    expect(nextStory(s, 'fairy')).toBeNull();
    expect(storyDue(s, 'forest', '2026-12-02')).toBe(false);
  });

  it('the three heard, round again from the first, the other worlds\' untouched', () => {
    const s = met([3]);
    tellStory(s, 'sky', STORIES.sky[0], '2026-12-01');
    STORIES.sea.forEach((id, k) => tellStory(s, 'sea', id, `2026-12-0${k + 1}`));
    expect(nextStory(s, 'sea')).toBe(STORIES.sea[0]);
    expect(s.pip.stories).toEqual([STORIES.sky[0], STORIES.sea[2]]);
    tellStory(s, 'sea', STORIES.sea[0], '2026-12-04');
    expect(nextStory(s, 'sea')).toBe(STORIES.sea[1]);
    expect(nextStory(s, 'sky')).toBe(STORIES.sky[1]);
  });
});

describe('the farewell (PLAY-43)', () => {
  it('due once the map is whole, with English on, until Pip has flown home', () => {
    expect(mapWhole(met([1, 2, 3, 4]))).toBe(false);
    const s = met([5, 1, 4, 2, 3]);
    expect(mapWhole(s)).toBe(true);
    expect(farewellDue(s)).toBe(true);
    s.english = false;
    expect(farewellDue(s)).toBe(false);
    s.english = true;
    flyHome(s, '2026-12-05');
    expect(farewellDue(s)).toBe(false);
  });
});

describe('the visits (PLAY-44, 2а): every third day of play', () => {
  const home = () => { const s = met([1, 2, 3, 4, 5]); flyHome(s, '2026-12-05'); return s; };

  it('none before Pip has flown home, none with English off, none twice a day', () => {
    expect(visitDue(met([1, 2, 3, 4, 5]), '2026-12-09', ['2026-12-07', '2026-12-08', '2026-12-09'])).toBe(false);
    const off = home(); off.english = false;
    expect(visitDue(off, '2026-12-09', ['2026-12-07', '2026-12-08', '2026-12-09'])).toBe(false);
    const s = home();
    visit(s, '2026-12-09');
    expect(visitDue(s, '2026-12-09', ['2026-12-07', '2026-12-08', '2026-12-09'])).toBe(false);
  });

  it('counts the days she played, not the days of the calendar: the third of them brings the visit', () => {
    const s = home();
    expect(VISIT_EVERY).toBe(3);
    expect(visitDue(s, '2026-12-06', ['2026-12-05', '2026-12-06'])).toBe(false);                     // 1 day of play
    expect(visitDue(s, '2026-12-09', ['2026-12-05', '2026-12-06', '2026-12-09'])).toBe(false);       // 2
    expect(visitDue(s, '2026-12-10', ['2026-12-05', '2026-12-06', '2026-12-09', '2026-12-10'])).toBe(true);   // 3
    visit(s, '2026-12-10');
    expect(visitDue(s, '2026-12-11', ['2026-12-06', '2026-12-09', '2026-12-10', '2026-12-11'])).toBe(false);
    expect(visitDue(s, '2026-12-13', ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])).toBe(true);
  });

  it('a farewell older than the week the save keeps: the visit is due', () => {
    const s = home();
    expect(visitDue(s, '2026-12-20', ['2026-12-19', '2026-12-20'])).toBe(true);
  });

  it('the world of the day: one of hers, the same all day', () => {
    const worlds = ['fairy', 'forest', 'sea', 'sweet', 'sky'];
    const w = visitWorld('2026-12-10', worlds);
    expect(worlds).toContain(w);
    expect(visitWorld('2026-12-10', worlds)).toBe(w);
    expect(new Set(Array.from({ length: 28 }, (_, d) => visitWorld(`2026-12-${String(d + 1).padStart(2, '0')}`, worlds))).size).toBeGreaterThan(2);
    expect(visitWorld('2026-12-10', [])).toBeNull();
  });
});

describe('the words of his stories', () => {
  it('every story names the word she finds, a word of the book', () => {
    expect(Object.keys(STORY_WORD).sort()).toEqual(Object.values(STORIES).flat().sort());
    for (const [id, w] of Object.entries(STORY_WORD)) expect(EN.has(`wb_w_${w}`), `${id}: ${w}`).toBe(true);
    for (const id of Object.keys(STORY_WORD)) expect(EN.get(id)?.text.toLowerCase().replace(/ /g, '_'), id).toContain(STORY_WORD[id] === 'sweet' ? 'sweet' : STORY_WORD[id]);
  });
});

describe('where the two are after the farewell (PLAY-43, PLAY-44)', () => {
  const home = () => { const s = met([1, 2, 3, 4, 5]); meetGrandpa(s); flyHome(s, '2026-12-05'); return s; };
  const world = visitWorld('2026-12-09', GRANDPA_WORLDS)!;

  it('before the farewell Pip is at his places in every world, the grandpa in the worlds 3-5', () => {
    const s = met([1, 2, 3]); meetGrandpa(s);
    for (const w of ['fairy', 'forest', 'sea', 'sweet', 'sky']) expect(pipHere(s, w, '2026-12-09'), w).toBe(true);
    expect(GRANDPA_WORLDS.every((w) => grandpaShown(s, w, '2026-12-09'))).toBe(true);
  });

  it('after it - nowhere, but on the day of a visit both wait in the one world of the day, a world of the grandpa', () => {
    const s = home();
    for (const w of ['fairy', 'forest', 'sea', 'sweet', 'sky']) { expect(pipHere(s, w, '2026-12-09'), w).toBe(false); expect(grandpaShown(s, w, '2026-12-09'), w).toBe(false); }
    visit(s, '2026-12-09');
    expect(GRANDPA_WORLDS).toContain(world);
    for (const w of ['fairy', 'forest', 'sea', 'sweet', 'sky']) {
      expect(pipHere(s, w, '2026-12-09'), w).toBe(w === world);
      expect(grandpaShown(s, w, '2026-12-09'), w).toBe(w === world);
      expect(visitHere(s, w, '2026-12-09'), w).toBe(w === world);
    }
    // the next day: gone again until the next visit
    expect(pipHere(s, world, '2026-12-10')).toBe(false);
    s.english = false;
    expect(pipHere(s, world, '2026-12-09')).toBe(false);
  });

  it('the days of play are the days of playMinutes with minutes in them', () => {
    const s = met([]);
    s.playMinutes = { '2026-12-01': 5, '2026-12-02': 0, '2026-12-03': 12 };
    expect(playedDays(s).sort()).toEqual(['2026-12-01', '2026-12-03']);
  });
});
