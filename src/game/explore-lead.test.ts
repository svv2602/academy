// @vitest-environment happy-dom
/**
 * The explorer's key in the world played (./explore-lead.ts): after the final with too little explored, the cat's word
 * once and the sparkles to the nearest thing not found; the half after that word; every point; none with the free pass
 * but the last, none in the last world but the last.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('../core/audio', () => ({ speaking: () => false }));
import { defaultSave, worldState } from '../core/save';
import { knowWorlds, knownWorlds, type ArtifactWorld } from './artifacts';
import { fillExplore } from './explore';
import { EXPLORE_GOALS, EXPLORE_WORDS, installExploreLead } from './explore-lead';
import { goalNow, withdrawGoal } from '../ui/explore-choice';
import { holdCards } from '../ui/choice-card';
import type { Game } from './context';
import { STRINGS, SPOKEN } from '../ui/strings';

const before = knownWorlds();
afterEach(() => knowWorlds(before));
const cones = { items: Array(6).fill({ kind: 'cone' }) };
const WORLDS: ArtifactWorld[] = [{ id: 'a', shelf: 0, secrets: ['s1', 's2'], collect: cones }, { id: 'b', shelf: 1, secrets: ['t1'] }, { id: 'hub' }];

function game(id: string, glimmer: THREE.Vector3[] = []) {
  knowWorlds(WORLDS);
  const save = defaultSave(), ws = worldState(save, id), lines: string[] = [];
  const g = {
    worldId: id, save, ws, busy: false, started: () => true, persist: vi.fn(),
    speech: { line: (k: string) => { lines.push(k); return Promise.resolve(); } },
    hero: { root: new THREE.Object3D() }, collect: { unfound: () => [new THREE.Vector3(20, 0, 0)] }, mystery: { unsolved: () => [new THREE.Vector3(0, 0, 30)] },
  };
  const lead = installExploreLead(g as unknown as Game, { glimmer: () => glimmer });
  const tick = (canMove = true) => lead.update(1, canMove);
  return { g, save, ws, lines, lead, tick };
}

describe('the cat after the final (src/game/explore-lead.ts)', () => {
  // the words and the lead as they were before the two goals (tested below)
  beforeEach(() => { EXPLORE_GOALS.on = false; });
  afterEach(() => { EXPLORE_GOALS.on = true; });
  it('before the final: nothing; after it, too little explored: "explore_more" once, the sparkles to the nearest not found', () => {
    const h = game('a', [new THREE.Vector3(5, 0, 5)]);
    h.tick();
    expect(h.lines).toEqual([]);
    expect(h.lead.leading()).toBeNull();
    h.ws.final = true;
    h.tick(false);                                          // not while she cannot move
    expect(h.lines).toEqual([]);
    h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.more]);
    expect(h.ws.flags.explore_more).toBe(true);
    expect(h.lead.leading()).toMatchObject({ x: 5, z: 5 });  // the secret's glimmer is the nearest
    h.g.hero.root.position.set(19, 0, 0);
    expect(h.lead.leading()).toMatchObject({ x: 20, z: 0 }); // now the find
  });

  it('the half got after the word: "explore_half" once, the lead stops; every point: "explore_full" once', () => {
    const h = game('a');
    h.ws.final = true; h.tick();
    fillExplore(h.save, WORLDS[0], 0.5); h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.more, EXPLORE_WORDS.half]);
    expect(h.lead.leading()).toBeNull();
    fillExplore(h.save, WORLDS[0], 1); h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.more, EXPLORE_WORDS.half, EXPLORE_WORDS.full]);
  });

  it('the half got before the final: no word of it, the arch just wakes', () => {
    const h = game('a');
    fillExplore(h.save, WORLDS[0], 0.5); h.ws.final = true; h.tick(); h.tick();
    expect(h.lines).toEqual([]);
  });

  it('the free pass, or the last world: no "more", no lead; "full" still', () => {
    const h = game('a'); h.save.freeArches = true; h.ws.final = true; h.tick();
    expect(h.lines).toEqual([]);
    expect(h.lead.leading()).toBeNull();
    const last = game('b'); last.ws.final = true; last.tick();
    expect(last.lines).toEqual([]);
    fillExplore(last.save, WORLDS[1], 1); last.tick();
    expect(last.lines).toEqual([EXPLORE_WORDS.full]);
  });

  it('the hub: nothing', () => {
    const h = game('hub'); h.ws.final = true; h.tick();
    expect(h.lines).toEqual([]);
    expect(h.lead.explored()).toBeNull();
  });

  it('the three words are spoken lines, in both languages', () => {
    for (const k of Object.values(EXPLORE_WORDS)) {
      expect(k in SPOKEN, k).toBe(true);
      expect((STRINGS.uk as Record<string, string>)[k], k).toBeTruthy();
      expect((STRINGS.ru as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});

describe('the two goals after the final, while the arch dozes (EXPLORE_GOALS)', () => {
  afterEach(() => { withdrawGoal(); EXPLORE_GOALS.on = true; document.body.innerHTML = ''; });
  const flush = () => new Promise((r) => setTimeout(r, 0));
  /** World "a" after its final: a secret's glimmer at (5, 5), the last cone of its set at (20, 0). */
  function after() {
    const secret = new THREE.Vector3(5, 0, 5), cone = new THREE.Vector3(20, 0, 0), glimmer = [secret];
    const h = game('a', glimmer);
    const item = { kind: 'cone', pos: cone, taken: false };
    Object.assign(h.g.collect, { items: [item], unfound: () => (item.taken ? [] : [cone]) });
    h.g.mystery.unsolved = () => [];
    h.ws.final = true;
    return { ...h, secret, cone, glimmer, item };
  }

  it('off: no card, the sparkles to the nearest as before', async () => {
    EXPLORE_GOALS.on = false;
    const h = after();
    for (let i = 0; i < 5; i++) h.tick();
    await flush();
    expect(document.getElementById('exploreChoice')).toBeNull();
    expect(h.lines).toEqual([EXPLORE_WORDS.more]);
    expect(h.lead.leading()).toMatchObject({ x: 5, z: 5 });
  });

  it('on: after "explore_more" two goals that bring a point; the one picked leads the sparkles, a tap on the cat says it again', async () => {
    const h = after();
    h.tick(); h.tick();
    expect(h.lines).toEqual([EXPLORE_WORDS.more, 'explore_where']);
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('#exploreChoice button')];
    expect(buttons.map((b) => b.id)).toEqual(['goal_0', 'goal_1', 'goalClose']);
    expect(buttons.slice(0, 2).map((b) => b.dataset.kind)).toEqual(['secret', 'find']);
    expect(buttons[0].textContent).toContain(STRINGS.uk.goal_secret);
    buttons[1].click(); await flush();
    expect(document.getElementById('exploreChoice')).toBeNull();
    expect(h.lines.at(-1)).toBe('goal_find');
    expect(h.lead.leading()).toMatchObject({ x: 20, z: 0 });     // not the nearer secret: the goal picked
    h.tick();
    expect(h.lead.goalLine()).toBe('goal_find');
    expect(goalNow.key).toBe('goal_find');
  });

  it('a goal got that brought a point: "explore_closer", then a new card; ✕ - the nearest again, no card till the next point', async () => {
    const h = after();
    h.tick(); h.tick();
    document.getElementById('goal_0')!.click(); await flush();   // the secret
    h.ws.flags.s1 = true; h.glimmer.length = 0;                   // found: a point of 7, the half is 4
    h.tick(); h.tick();
    expect(h.lines.slice(-2)).toEqual(['goal_secret', 'explore_closer']);
    expect(h.lead.goals.goal).toBeNull();
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
    document.getElementById('goalClose')!.click(); await flush();
    expect(h.lead.goals.declined).toBe(true);
    expect(h.lead.leading()).toMatchObject({ x: 20, z: 0 });      // the nearest not found, as before
    for (let i = 0; i < 6; i++) h.tick();
    expect(document.getElementById('exploreChoice')).toBeNull();
  });

  it('only on a calm screen: a book or a shop opened over the card takes it away with nothing picked; it comes back once calm', async () => {
    const h = after();
    h.tick();                                                   // "explore_more"
    (h.g as { paused?: boolean }).paused = true;                // the book is open
    h.tick(false); h.tick(false);
    expect(document.getElementById('exploreChoice')).toBeNull();
    (h.g as { paused?: boolean }).paused = false;
    h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
    (h.g as { paused?: boolean }).paused = true;                // opened over the card
    h.tick(false); await flush();
    expect(document.getElementById('exploreChoice')).toBeNull();
    expect(h.lead.goals).toMatchObject({ open: false, goal: null, declined: false });
    (h.g as { paused?: boolean }).paused = false;
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
  });

  it('never over the action button; a button she may press that comes under it (an action, a potion) takes it away', async () => {
    const act = document.createElement('button'); act.id = 'btnAct'; act.textContent = 'Говорити';
    const row = document.createElement('div'); row.id = 'supplies';
    document.body.append(act, row);
    const h = after();
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).toBeNull();     // the action button is shown
    act.classList.add('hidden');
    h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
    row.innerHTML = '<button class="sup on" data-id="glow"><b>1</b></button>';   // a potion comes into the row
    h.tick(); await flush();
    expect(document.getElementById('exploreChoice')).toBeNull();
    expect(h.lead.goals).toMatchObject({ open: false, goal: null, declined: false });
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();  // back, the row as it is now
  });

  it('gives way to a card due here (Imbir\'s sign, PLAY-46): does not come while it holds, and goes if it was up', async () => {
    const h = after();
    holdCards('signChoice', true);
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).toBeNull();
    holdCards('signChoice', false);
    h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
    holdCards('signChoice', true);
    h.tick(); await flush();
    expect(document.getElementById('exploreChoice')).toBeNull();
    expect(h.lead.goals).toMatchObject({ open: false, declined: false });
    holdCards('signChoice', false);
  });

  it('never over another card in the place of the cards (a trade, the dare)', () => {
    const other = document.createElement('div'); other.id = 'trade'; other.innerHTML = '<div class="tr-card"></div>';
    document.body.appendChild(other);
    const h = after();
    for (let i = 0; i < 4; i++) h.tick();
    expect(document.getElementById('exploreChoice')).toBeNull();
    other.className = 'hidden'; other.innerHTML = '';
    h.tick();
    expect(document.getElementById('exploreChoice')).not.toBeNull();
  });

  it('the half got: no card and no goal - the arch wakes', async () => {
    const h = after();
    h.tick(); h.tick();
    document.getElementById('goal_0')!.click(); await flush();
    fillExplore(h.save, WORLDS[0], 0.5);
    h.tick(); h.tick();
    expect(h.lines).toContain(EXPLORE_WORDS.half);
    expect(h.lead.leading()).toBeNull();
    expect(h.lead.goalLine()).toBeNull();
  });

  it('its lines are spoken lines, in both languages', () => {
    for (const k of ['explore_where', 'explore_closer', 'goal_secret', 'goal_piece', 'goal_find', 'goal_star']) {
      expect(k in SPOKEN, k).toBe(true);
      expect((STRINGS.uk as Record<string, string>)[k], k).toBeTruthy();
      expect((STRINGS.ru as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
