// @vitest-environment happy-dom
/**
 * What wakes the next arch (./arch.ts, the customer's word of 2026-12-16: the picture, not half the world), the saves of
 * the rule before it, and what the screen shows of a picture left (./explore-lead.ts `archState`, `waitingOf`).
 */
import { describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', () => ({ speaking: () => false }));
import { defaultSave, worldState, type Save } from '../core/save';
import { FOREST_INFO } from '../worlds/forest/meta';
import { SEA_INFO } from '../worlds/sea/meta';
import { SKY_INFO } from '../worlds/sky/meta';
import { SWEET_INFO } from '../worlds/sweet/meta';
import { COLLECT as fairy } from '../worlds/fairy/collect';
import { COLLECT as forest } from '../worlds/forest/collect';
import { COLLECT as sea } from '../worlds/sea/collect';
import { COLLECT as sweet } from '../worlds/sweet/collect';
import { COLLECT as sky } from '../worlds/sky/collect';
import { archesIn, hubLeft } from '../worlds/hub';
import { knowWorlds, knownWorlds } from './artifacts';
import { EASEL_ITEM, itemsOf } from './collections';
import { archKept, feastDue, roadOn, wayOnOf, woke } from './arch';
import { markBloomed } from './bloom';
import { archState, waitingOf } from './explore-lead';
import { fillExplore } from './explore';

knowWorlds([{ id: 'fairy', shelf: 0, secrets: ['chest'], collect: fairy }, FOREST_INFO, SEA_INFO, SWEET_INFO, SKY_INFO, { id: 'hub' }]);
const world = (id: string) => knownWorlds().find((w) => w.id === id)!;
const done = (save: Save, id: string) => { const ws = worldState(save, id); ws.final = true; return ws; };
const forestOpen = (save: Save) => archesIn(save).open[1] === 'forest';

describe('the picture wakes the next arch', () => {
  it('the final alone does not; the picture does, with nothing else explored', () => {
    const s = defaultSave(), ws = done(s, 'fairy');
    expect(forestOpen(s)).toBe(false);
    expect(hubLeft(s, 'tap')).toBe('hub_picture');
    expect(archState(s, world('fairy'))).toBe('picture');
    ws.flags[EASEL_ITEM] = true;
    expect(forestOpen(s)).toBe(true);
    expect(archState(s, world('fairy'))).toBe('woke');
    expect(hubLeft(s, 'tap')).not.toBe('hub_picture');
  });

  it('every point but the picture does not', () => {
    const s = defaultSave(), ws = done(s, 'fairy');
    fillExplore(s, world('fairy'), 1);
    delete ws.flags[EASEL_ITEM];
    expect(forestOpen(s)).toBe(false);
  });

  it('the parents\' free pass needs no picture, and nothing is said of one', () => {
    const s = defaultSave(); done(s, 'fairy'); s.freeArches = true;
    expect(forestOpen(s)).toBe(true);
    expect(archState(s, world('fairy'))).toBeNull();
  });

  it('a save of the rule before it: an arch woken, a world played or the half the cat told of stays open', () => {
    const woken = defaultSave(); done(woken, 'fairy'); worldState(woken, 'hub').flags.woke1 = true;
    const played = defaultSave(); done(played, 'fairy'); worldState(played, 'forest');
    const told = defaultSave(); done(told, 'fairy').flags.explore_half = true;
    for (const s of [woken, played, told]) {
      expect(forestOpen(s)).toBe(true);
      expect(archState(s, world('fairy'))).toBeNull();   // no «new portal» of an arch she has
      expect(waitingOf(s, world('fairy'))).toBeNull();
    }
    const sea_ = defaultSave(); worldState(sea_, 'hub').flags.sea_wake = true;
    expect(archKept(sea_, 2, 'sea')).toBe(true);
  });

  it('before the final, and after the last world\'s: nothing', () => {
    const s = defaultSave(); worldState(s, 'fairy'); done(s, 'sky');
    expect(archState(s, world('fairy'))).toBeNull();
    expect(archState(s, world('sky'))).toBeNull();
  });

  it('the picture as the screen shows it: the cells found, ready once every one is', () => {
    const s = defaultSave(), ws = done(s, 'fairy'), ids = itemsOf(fairy, 'piece');
    ws.found = [ids[1], ids[4], ids[5]];
    expect(waitingOf(s, world('fairy'))).toMatchObject({ world: 'fairy', picture: fairy.picture, found: [1, 4, 5], of: 6, ready: false });
    ws.found = [...ids];
    expect(waitingOf(s, world('fairy'))).toMatchObject({ ready: true });
  });

  it('the registry knows every world\'s picture before its code is loaded', () => {
    for (const [id, def] of Object.entries({ forest, sea, sweet, sky })) expect(world(id).collect?.picture, id).toEqual(def.picture);
  });
});

const SHELF = ['fairy', 'forest', 'sea', 'sweet', 'sky'];

describe('the way on after a world (wayOn): one rule for the sparkles, the words and what waits', () => {
  it('its picture, the arch it woke; with all five artifacts back - the Tree, from any world, till its feast is played', () => {
    const s = defaultSave(), ws = done(s, 'fairy');
    expect(wayOnOf(s, 'fairy')).toBe('picture');
    ws.flags[EASEL_ITEM] = true;
    expect(wayOnOf(s, 'fairy')).toBe('woke');
    for (const id of SHELF.slice(1, 4)) done(s, id);
    expect([feastDue(s), wayOnOf(s, 'fairy'), wayOnOf(s, 'sky')]).toEqual([false, null, null]);
    done(s, 'sky');
    expect(feastDue(s)).toBe(true);
    for (const id of SHELF) expect(wayOnOf(s, id), id).toBe('tree');
    expect([wayOnOf(s, 'hub'), wayOnOf(s, 'reserve')]).toEqual([null, null]);
    markBloomed(worldState(s, 'hub'), '2026-12-23');
    for (const id of SHELF) expect(wayOnOf(s, id), id).toBeNull();
  });
});

describe('the road to what has just opened (roadOn): the game offers nothing of its own on it', () => {
  it('from the picture set to the first step through the arch it woke; not while the picture is still looked for', () => {
    const s = defaultSave(), ws = done(s, 'fairy');
    expect([roadOn(s, 'fairy'), roadOn(s, 'hub')]).toEqual([false, false]);
    ws.flags[EASEL_ITEM] = true;
    expect([roadOn(s, 'fairy'), roadOn(s, 'hub')]).toEqual([true, true]);
    worldState(s, 'hub').flags[woke(1)] = true;                   // the arch woke before her eyes
    expect([roadOn(s, 'fairy'), roadOn(s, 'hub')]).toEqual([false, true]);
    worldState(s, 'forest');                                       // she went through it
    expect([roadOn(s, 'hub'), roadOn(s, 'forest')]).toEqual([false, false]);
  });
  it('to the feast at the Tree from any world and in the hub; never in a place with no way on; not by the parents\' free pass', () => {
    const s = defaultSave();
    for (const id of SHELF) done(s, id);
    for (const id of [...SHELF, 'hub']) expect(roadOn(s, id), id).toBe(true);
    for (const id of ['glade', 'reserve']) expect(roadOn(s, id), id).toBe(false);
    const free = defaultSave(); done(free, 'fairy'); free.freeArches = true; worldState(free, 'hub').flags[woke(1)] = true;
    expect(roadOn(free, 'hub')).toBe(false);
  });
});
