import { afterEach, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { freshOf } from '../ui/book-new';
import { achScenes, check, type AchContext, type AchievementId } from './achievements';
import { achContext, achievementStop, atPlay, mayStop, onPoint, onStop, over, setScreen, stopPoint, worldFacts, type StopHost } from './stops';

const CTX: AchContext = {
  worlds: [{ id: 'w1', groundStars: [0, 1], quests: [{ id: 'a', steps: [1, 2] }], chest: 'chest', secrets: ['chest'] }],
  skills: ['count', 'add'],
};

/** A save that has just earned two achievements with cards at once: a part's chest and a secret's... both of the list's order. */
function twoAtOnce(): Save {
  const s = defaultSave();
  s.worlds.w1 = { quests: {}, starsTaken: [0, 1], flags: { chest: true }, pos: null, final: false };
  return s;
}

/** Stop points played with stand-ins: the scenes shown, in order, and the save as last stored. */
function points(save: Save) {
  const shown: AchievementId[] = [];
  let stored = '';
  const persist = () => { stored = JSON.stringify(save); };
  const at = () => achievementStop(save, CTX, async (id) => { shown.push(id); }, persist, 1000);
  return { shown, at, stored: () => JSON.parse(stored) as Save };
}

const host = (save: Save, over: Partial<StopHost> = {}): StopHost => ({ save, busy: false, paused: false, persist: () => {}, ...over });
let off: (() => void)[] = [];
afterEach(() => { off.forEach((f) => f()); off = []; setScreen({ taskOpen: () => false, cardOpen: () => false }); });

describe('stop points and the achievements\' scene (PLAY-08, R43)', () => {
  it('two achievements at once: both are granted, one scene now and the other at the next point', async () => {
    const s = twoAtOnce(), p = points(s);
    expect(await p.at()).toBe('secret_chest');
    expect(Object.keys(s.achievements).sort()).toEqual(['all_world_stars', 'secret_chest']);
    expect(p.shown).toEqual(['secret_chest']);
    expect(await p.at()).toBe('all_world_stars');
    expect(await p.at()).toBeNull();
    expect(p.shown).toEqual(['secret_chest', 'all_world_stars']);
  });

  it('the queue outlives a reload: the save stored after the first scene shows only the second', async () => {
    const s = twoAtOnce(), p = points(s);
    await p.at();
    const back = p.stored();
    expect(back.achShown).toEqual(['secret_chest']);
    const q = points(back);
    expect(await q.at()).toBe('all_world_stars');
    expect(q.shown).toEqual(['all_world_stars']);
  });

  it('a scene is marked shown only once it is over', async () => {
    const s = twoAtOnce();
    let during: string[] | undefined;
    await achievementStop(s, CTX, async () => { during = [...(s.achShown ?? [])]; }, () => {}, 1);
    expect(during).toEqual([]);
    expect(s.achShown).toEqual(['secret_chest']);
  });

  it('after the first task no card: its praise, the part\'s and «try again» of the same answer go to the book', async () => {
    const s = defaultSave();
    s.skills.count = { ...s.skills.count, tasks: 1, first: 0, errors: 1 };
    s.worlds.w1 = { quests: { a: 2 }, starsTaken: [], flags: {}, pos: null, final: false };
    const p = points(s);
    expect(await p.at()).toBeNull();
    expect(p.shown).toEqual([]);
    expect([...s.achShown!].sort()).toEqual(['first_shard', 'first_task', 'try_again']);
    expect(p.stored().achShown).toEqual(s.achShown);
    // and they take no place of the two cards
    s.worlds.w1.flags.chest = true; s.worlds.w1.starsTaken = [0, 1];
    expect(await p.at()).toBe('secret_chest');
    expect(await p.at()).toBe('all_world_stars');
  });

  it('«try again» earned by a later answer keeps its card', async () => {
    const s = defaultSave();
    s.achievements = { first_task: 1 };
    s.skills.count = { ...s.skills.count, tasks: 2, first: 1, errors: 1 };
    const p = points(s);
    expect(await p.at()).toBe('try_again');
  });

  it('only the first two scenes are shown; the later achievements come silently into the book', async () => {
    const s = defaultSave();
    s.achievements = { secret_chest: 1, all_world_stars: 2, first_artifact: 3, three_secrets: 4 };
    const shown: string[] = [];
    const at = () => achievementStop(s, CTX, async (id) => { shown.push(id); }, () => {}, 5);
    expect(await at()).toBe('secret_chest');
    expect(await at()).toBe('all_world_stars');
    expect(await at()).toBeNull();                     // the third: no card
    expect(shown).toEqual(['secret_chest', 'all_world_stars']);
    expect(s.achShown).toEqual(['secret_chest', 'all_world_stars', 'first_artifact', 'three_secrets']);   // all marked, none lost
    // a silent one is kept: received (with its time), and still new to the book - the dot of the book lights for it
    s.bookSeen = ['ach:secret_chest'];                   // the book has opened once, with the first card
    expect(s.achievements.three_secrets).toBe(4);
    expect(freshOf(s, [{ key: 'ach:three_secrets', tab: 'ach' }, { key: 'ach:secret_chest', tab: 'ach' }]).map((x) => x.key)).toEqual(['ach:three_secrets']);
    expect(Object.keys(s.achievements)).toHaveLength(4);   // an achievement carries no reward to lose: its card is all it has
    achScenes.on = false;                              // as under ?debug: every scene
    s.achievements.fifty_tasks = 6;
    expect(await at()).toBe('fifty_tasks');
    achScenes.on = true;
  });

  it('held scenes: the achievements are granted and stored, the queue keeps every scene', async () => {
    const s = twoAtOnce();
    let stored = 0;
    expect(await achievementStop(s, CTX, null, () => { stored++; }, 1)).toBeNull();
    expect(Object.keys(s.achievements).sort()).toEqual(['all_world_stars', 'secret_chest']);
    expect(stored).toBe(1);
    expect(s.achShown ?? []).toEqual([]);
  });

  it('a point never comes over a task, a card, the book or the shop; outside a conversation never in a scene', () => {
    const s = defaultSave();
    expect(mayStop(host(s), 'book')).toBe(true);
    expect(mayStop(host(s, { busy: true }), 'book')).toBe(false);
    expect(mayStop(host(s, { busy: true }), 'play')).toBe(false);
    expect(mayStop(host(s, { busy: true }), 'task')).toBe(true);    // the conversation holds the controls itself
    expect(mayStop(host(s, { paused: true }), 'task')).toBe(false);
    setScreen({ taskOpen: () => true, cardOpen: () => false });
    expect(mayStop(host(s, { busy: true }), 'task')).toBe(false);
    expect(mayStop(host(s), 'book')).toBe(false);
    setScreen({ taskOpen: () => false, cardOpen: () => true });
    expect(mayStop(host(s, { busy: true }), 'part')).toBe(false);
  });

  it('stopPoint runs the subscribers in order, and none of them while busy or over a task', async () => {
    const s = twoAtOnce(), ran: string[] = [];
    off.push(onStop((_, w) => { ran.push(`a:${w}`); }), onStop(async (_, w) => { ran.push(`b:${w}`); }));
    await stopPoint('book', host(s, { busy: true }));
    expect(ran).toEqual([]);
    setScreen({ taskOpen: () => true, cardOpen: () => false });
    await stopPoint('task', host(s, { busy: true }));
    expect(ran).toEqual([]);
    setScreen({ taskOpen: () => false, cardOpen: () => false });
    await stopPoint('task', host(s, { busy: true }));
    expect(ran).toEqual(['a:task', 'b:task']);
    await stopPoint('book', null);
    expect(ran).toEqual(['a:task', 'b:task']);
  });

  it('a point that may not come in still runs what is due at every point: an achievement is never lost to a skipped point', async () => {
    const s = twoAtOnce(), due: string[] = [], scenes: string[] = [];
    off.push(onPoint(() => { due.push('grant'); }), onStop(() => { scenes.push('scene'); }));
    setScreen({ taskOpen: () => false, cardOpen: () => true });          // a card on screen: the point is skipped
    await stopPoint('book', host(s));
    await stopPoint('book', host(s, { busy: true }));                    // the heroine busy: skipped too
    setScreen({ taskOpen: () => false, cardOpen: () => false });
    expect([due.length, scenes.length]).toEqual([2, 0]);
    await stopPoint('book', host(s));                                     // a point that may come in: both
    expect([due.length, scenes.length]).toEqual([3, 1]);
  });

  it.each([
    ['first_artifact', (s: Save) => { s.worlds.w1 = { quests: {}, final: true, starsTaken: [], flags: {}, pos: null }; }],
    ['secret_chest', (s: Save) => { s.worlds.w1 = { quests: {}, final: false, starsTaken: [], flags: { chest: true }, pos: null }; }],
    ['all_world_stars', (s: Save) => { s.worlds.w1 = { quests: {}, final: false, starsTaken: [0, 1], flags: {}, pos: null }; }],
    ['all_skills', (s: Save) => { s.skills.count.tasks = 1; s.skills.count.first = 1; s.skills.add.tasks = 1; s.skills.add.first = 1; }],
    ['days_3', (s: Save) => { s.days = { n: 3, last: '2026-11-18' }; }],
  ] as const)('%s, met away from any point that may come in, is granted at a skipped one and waits for its scene', async (id, meet) => {
    const s = defaultSave();
    off.push(onPoint((g) => { check(g.save, CTX, 5); }));
    meet(s);
    setScreen({ taskOpen: () => false, cardOpen: () => true });   // every point of the session skipped: a card on screen
    await stopPoint('book', host(s));
    await stopPoint('part', host(s, { busy: true }));
    expect(s.achievements[id]).toBe(5);
  });

  it('the end of the finale is a stop point of its own, outside a conversation: counted over whether it came in or not', async () => {
    const s = defaultSave(), scenes: string[] = [];
    off.push(onStop((_, w) => { scenes.push(w); }));
    const before = over.finale ?? 0;
    await stopPoint('finale', host(s, { busy: true }));             // the heroine still busy: skipped, still over
    expect([scenes, (over.finale ?? 0) - before]).toEqual([[], 1]);
    await stopPoint('finale', host(s));
    expect([scenes, (over.finale ?? 0) - before]).toEqual([['finale'], 2]);
    expect(mayStop(host(s, { busy: true }), 'finale')).toBe(false);
  });

  it('"Play" counts the day once per date and is a stop point', async () => {
    const s = defaultSave(), ran: string[] = [];
    let stored = 0;
    off.push(onStop((_, w) => { ran.push(w); }));
    await atPlay(host(s, { persist: () => { stored++; } }));
    await atPlay(host(s, { persist: () => { stored++; } }));
    expect(s.days?.n).toBe(1);
    expect(stored).toBe(1);
    expect(ran).toEqual(['play', 'play']);
  });

  it('the facts of a world come from its description; the skills from the steps of its chains', () => {
    const def = { id: 'w', characters: [{ id: 'x', emoji: '', x: 0, z: 0, heading: 0, steps: ['add', 'own', 'compose'], shard: '' }], secrets: ['chest', 'well'], chest: 'chest', groundStars: 3 };
    expect(worldFacts(def)).toEqual({ id: 'w', quests: [{ id: 'x', steps: ['add', 'own', 'compose'] }], groundStars: [0, 1, 2], chest: 'chest', secrets: ['chest', 'well'] });
    expect(worldFacts({ id: 'v', characters: [] })).toEqual({ id: 'v', quests: [], groundStars: [], secrets: [] });
    expect(achContext([def], (st) => (st === 'own' ? null : st === 'add' ? 'add' : 'compose')).skills).toEqual(['add', 'compose']);
  });

  it('the conversation has its stop points: after the praise of a replay and of a step of a chain, after the card of a part', () => {
    const src = Object.values(import.meta.glob('./dialogue.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
    // Between the praise and the stop point only the harder example she may ask for stands (LEARN-28), with a praise of
    // its own: the game played again (the example offered after a game of the character's own only, Season 2 part I) ...
    // (the resident's find for it, and a rare one for the harder example, PLAY-40 and PLAY-41, before the stop point too)
    // (and, once a day a world, a card of its world's pieces, PLAY-65 - owed there, shown later on a calm screen)
    expect(src).toMatch(/await praise\(\);\n\s*const told = await residentFind\(false\);[^\n]*\n(?:\s*\/\/[^\n]*\n){2}\s*if \(step !== 'riddle'\) giftsOf\(g\)\?\.oweWorld\(\);\n(?:\s*\/\/[^\n]*\n){2}\s*if \(own\.includes\(step\) && [^\n]*await dare\([^\n]*await praise\(\); await residentFind\(told, true\); \}\n\s*await stopPoint\('task'\);\n\s*\}/);
    // ... and a step of a chain, whose stop point comes when another step follows
    expect(src).toMatch(/await praise\(\);\n(?:\s*\/\/[^\n]*\n){2}\s*if \([^\n]*mayDare\([^\n]*\n\s*dared = true;\n[^\n]*await dare\([^\n]*await praise\(\); \}\n\s*\}\n.*\n\s*if \(k < q\.steps\.length - 1\) \{ await stopPoint\('task'\);/);
    // after the card of a part; after the last one, once "every shard is back" has been said
    expect(src).toMatch(/await fanfare\(lines\.partTitle[^\n]*\n\s*cat\.play\('Idle'\);\n[^\n]*\n\s*if \(count === characters\.length\) \{ await line\(lines\.allParts, 'story'\); await stopPoint\('part'\);[^\n]*\n\s*await stopPoint\('part'\);/);
  });
});
