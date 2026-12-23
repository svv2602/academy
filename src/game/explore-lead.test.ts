// @vitest-environment happy-dom
/**
 * The cat after the final (./explore-lead.ts): with the picture not set - its word once every time she comes into the
 * world, the picture under the counters and the sparkles to the nearest piece, then to the easel; the picture set -
 * the portal woken, once, and the way to the Tree; every point - once; nothing of it with the free pass or in the last
 * world.
 */
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', () => ({ speaking: () => false }));
import { defaultSave, worldState } from '../core/save';
import { knowWorlds, knownWorlds, type ArtifactWorld } from './artifacts';
import { fillExplore } from './explore';
import { EXPLORE_WORDS, installExploreLead } from './explore-lead';
import { guideState } from './guide-rule';
import { pictureNow } from '../ui/explore-word';
import type { Game } from './context';
import { offers } from './offers';
import { showPicture } from '../ui/picture';
import { STRINGS, SPOKEN } from '../ui/strings';

const before = knownWorlds();
afterEach(() => { knowWorlds(before); document.body.innerHTML = ''; });
const collect = { items: [...Array(6).fill({ kind: 'cone' }), { kind: 'piece' }, { kind: 'piece' }], picture: { image: 'story/p', cols: 2, rows: 1 } };
const WORLDS: ArtifactWorld[] = [{ id: 'a', shelf: 0, secrets: ['s1'], collect }, { id: 'b', shelf: 1, secrets: ['t1'] }, { id: 'hub' }];

function game(id: string) {
  knowWorlds(WORLDS);
  document.body.innerHTML = '<div id="hud"></div>';
  const save = defaultSave(), ws = worldState(save, id), lines: string[] = [];
  worldState(save, 'hub');   // she has been to the hub
  const items = [{ kind: 'cone', pos: new THREE.Vector3(1, 0, 0), taken: false }, { kind: 'piece', pos: new THREE.Vector3(20, 0, 0), taken: false }, { kind: 'piece', pos: new THREE.Vector3(0, 0, 30), taken: false }];
  const easel = { at: null as THREE.Vector3 | null };
  const g = {
    worldId: id, save, ws, busy: false, started: () => true, persist: vi.fn(),
    speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); }, later: (k: string, _hold?: number, o?: { then?: (said: boolean) => void }) => { lines.push(k); o?.then?.(true); } },
    hero: { root: new THREE.Object3D() }, collect: { items, unfound: () => items.filter((i) => !i.taken).map((i) => i.pos) }, easel: { goal: () => easel.at },
  };
  const tree = new THREE.Vector3(-9, 0, -9);
  const lead = installExploreLead(g as unknown as Game, { treeWay: () => tree });
  const tick = (canMove = true) => lead.update(1, canMove);
  return { g, save, ws, lines, lead, tick, items, easel, tree };
}
const chip = () => document.getElementById('picleft');

describe('the cat after the final (src/game/explore-lead.ts)', () => {
  it('before the final: nothing; after it, the picture not set: its word once, the sparkles to the nearest piece', () => {
    const h = game('a');
    h.tick();
    expect(h.lines).toEqual([]);
    expect(h.lead.leading()).toBeNull();
    h.ws.final = true;
    h.tick(false);                                          // not while she cannot move
    expect(h.lines).toEqual([]);
    h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.picture]);
    expect(pictureNow.key).toBe(EXPLORE_WORDS.picture);      // a tap on the cat says it again
    expect(h.lead.leading()).toMatchObject({ x: 20, z: 0 }); // the piece, not the cone by her feet
    h.g.hero.root.position.set(0, 0, 29);
    expect(h.lead.leading()).toMatchObject({ x: 0, z: 30 });
  });

  it('before her first time in the hub too: the picture is what wakes an arch, the Tree calls after it', () => {
    const h = game('a'); delete h.save.worlds.hub; h.ws.final = true; h.tick();
    expect(chip()?.classList.contains('hidden')).toBe(false);
    expect(h.lines).toEqual([EXPLORE_WORDS.picture]);
    expect(pictureNow.key).toBe(EXPLORE_WORDS.picture);
  });

  it('right after the final: the picture\'s word in place of «walk around», not again until she comes in once more', async () => {
    const h = game('a'); h.ws.final = true;
    await h.lead.finaleWord('free');
    h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.picture]);
    h.g.worldId = 'hub'; h.tick(); h.g.worldId = 'a'; h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.picture, EXPLORE_WORDS.picture]);
  });

  it('right after the final with the picture set, with the free pass, in the last world: «walk around» as ever', async () => {
    const set = game('a'); set.ws.final = true; set.ws.flags.easel = true;
    const pass = game('a'); pass.ws.final = true; pass.save.freeArches = true;
    const last = game('b'); last.ws.final = true;
    for (const h of [set, pass, last]) { await h.lead.finaleWord('free'); expect(h.lines).toEqual(['free']); }
  });

  it('the word goes as the way on, and holds the other offers until it is said', () => {
    offers.reset(); offers.read({ save: () => ({ worlds: { fairy: { final: true } } }) as never, busy: () => false });
    const h = game('a'); h.ws.final = true;
    let tell = () => {}; const kinds: unknown[] = [];
    h.g.speech.later = ((_k: string, _hold?: number, o?: { offer?: string; then?: (said: boolean) => void }) => { kinds.push(o?.offer); tell = () => o?.then?.(true); }) as typeof h.g.speech.later;
    offers.on = true; h.tick();
    expect(kinds).toEqual(['path']);
    expect([offers.may('path'), offers.may('card'), offers.may('word')]).toEqual([true, false, false]);
    tell(); h.tick();
    expect([offers.may('card'), offers.may('word')]).toEqual([true, true]);
    offers.reset();
  });

  it('the word of the picture still waiting when the picture is set is not said; the portal woken waits the same way', () => {
    const h = game('a'); h.ws.final = true;
    const waiting: { key: string; still?: () => boolean }[] = [];
    h.g.speech.later = ((key: string, _hold?: number, o?: { still?: () => boolean }) => { waiting.push({ key, still: o?.still }); }) as typeof h.g.speech.later;
    const goes = (key: string) => waiting.find((w) => w.key === key)!.still?.() ?? true;   // as the queue asks it (core/voice.ts)
    h.tick();
    expect(goes(EXPLORE_WORDS.picture)).toBe(true);
    h.ws.flags.easel = true;                                 // set while the line waits for a quiet moment
    expect(goes(EXPLORE_WORDS.picture)).toBe(false);
    h.tick();
    expect(goes(EXPLORE_WORDS.woke)).toBe(true);
    worldState(h.save, 'b');                                 // the next world is entered: nothing to wake any more
    expect(goes(EXPLORE_WORDS.woke)).toBe(false);
  });

  it('she comes into the world again: the word again', () => {
    const h = game('a'); h.ws.final = true; h.tick();
    h.g.worldId = 'hub'; h.tick();
    h.g.worldId = 'a'; h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.picture, EXPLORE_WORDS.picture]);
  });

  it('the picture under the counters: the pieces found and «1 з 2»; all found - ready, the sparkles to the easel; a tap asks the way', () => {
    const h = game('a'); h.ws.final = true; h.tick();
    expect(chip()?.textContent).toBe('0 з 2');
    h.ws.found = [6]; h.items[1].taken = true; h.tick();
    expect(chip()?.textContent).toBe('1 з 2');
    expect(chip()?.classList.contains('ready')).toBe(false);
    expect(chip()?.querySelectorAll('.pl-frame i.on').length).toBe(1);
    h.ws.found = [6, 7]; h.items[2].taken = true; h.easel.at = new THREE.Vector3(3, 0, 4); h.tick();
    expect(chip()?.classList.contains('ready')).toBe(true);
    expect(h.lead.leading()).toMatchObject({ x: 3, z: 4 });
    const ask = vi.spyOn(guideState, 'ask');
    chip()!.click();
    expect(ask).toHaveBeenCalled();
    ask.mockRestore();
  });

  it('the picture set: «портал прокинувся» once, the sparkles to the way to the Tree, the picture gone', () => {
    const h = game('a'); h.ws.final = true; h.tick();
    h.ws.flags.easel = true; h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.picture, EXPLORE_WORDS.woke]);
    expect(h.lead.leading()).toMatchObject({ x: -9, z: -9 });
    expect(chip()?.classList.contains('hidden')).toBe(true);
    expect(pictureNow.key).toBeNull();
    // the hub has woken the arch: nothing more of it
    worldState(h.save, 'hub').flags.woke1 = true; h.tick();
    expect(h.lead.leading()).toBeNull();
  });

  it('every point: "explore_full" once', () => {
    const h = game('a'); h.ws.final = true;
    fillExplore(h.save, WORLDS[0], 1); h.tick(); h.tick();
    expect(h.lines.filter((l) => l === EXPLORE_WORDS.full)).toHaveLength(1);
  });

  it('the free pass, or the last world: no word of a picture, no lead', () => {
    const h = game('a'); h.save.freeArches = true; h.ws.final = true; h.tick();
    expect(h.lines).toEqual([]);
    expect(h.lead.leading()).toBeNull();
    const last = game('b'); last.ws.final = true; last.tick();
    expect(last.lines).toEqual([]);
  });

  it('the last world, the feast at the Tree due: to the way to the Tree, before a potion told of; the feast played - nowhere', () => {
    const h = game('e'); h.ws.final = true;
    knowWorlds(['a', 'b', 'c', 'd', 'e'].map((id, shelf) => ({ id, shelf })));
    for (const id of ['a', 'b', 'c', 'd']) worldState(h.save, id).final = true;
    h.tick();
    expect(h.lead.leading()).toMatchObject({ x: -9, z: -9 });
    worldState(h.save, 'hub').flags.bloomed = true;
    expect(h.lead.leading()).toBeNull();
  });

  it('the word of the portal waits till the living picture over it is closed, then comes once', () => {
    const h = game('a'); h.ws.final = true; h.ws.flags.easel = true;
    showPicture({ image: 'story/p' } as Parameters<typeof showPicture>[0]);
    h.tick(); h.tick();
    expect(h.lines).toEqual([]);
    expect(h.ws.flags[EXPLORE_WORDS.woke]).toBeUndefined();   // not marked said under the picture
    document.getElementById('pictureAlive')!.click();
    h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.woke]);
    expect(h.ws.flags[EXPLORE_WORDS.woke]).toBe(true);
  });

  it('the hub: the picture its dozing arch waits for, and no word of the lead\'s own', () => {
    const h = game('hub');
    worldState(h.save, 'a').final = true; h.tick();
    expect(h.lead.waiting()).toMatchObject({ world: 'a', of: 2 });
    expect(chip()?.classList.contains('hidden')).toBe(false);
    expect(h.lines).toEqual([]);
    expect(h.lead.explored()).toBeNull();
    expect(h.lead.leading()).toBeNull();
  });

  it('the three words are spoken lines with their texts', () => {
    for (const k of Object.values(EXPLORE_WORDS)) {
      expect((STRINGS.uk as Record<string, string>)[k], k).toBeTruthy();
      expect((SPOKEN as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
