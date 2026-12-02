// @vitest-environment happy-dom
/** "Listen and touch" by a story (step 3, WORLD-28): the story's clip asks it; its word among the pictures of its kind. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../core/audio';
import { createRng } from '../core/rng';
import { defaultSave } from '../core/save';
import { setEnVoice, type WordId } from '../s2/types';
import { createPlanner } from './planner';
import { runStoryTap } from './story-tap';
import { enTapExample, kindOf } from './tasks/en_tap';
import type { ScreenAsk } from './tasks/types';
import { cheatTask, type TaskHooks } from './taskviews/panel';
import { WON_MAX_MS } from './taskviews/fly';

/** The words of the grandfather's stories (part B): the sea's, Sweet Land's, the sky's. */
const STORY_WORDS: WordId[] = ['crab', 'fish', 'shell', 'cake', 'ice_cream', 'sweet', 'rainbow', 'cloud', 'sheep'];

describe('"listen and touch" by a story', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="task" class="hidden"><button id="taskClose"></button><div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
    setEnVoice({ say: () => Promise.resolve(), has: () => true });
  });
  afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); document.body.innerHTML = ''; setEnVoice(null); });

  it.each(STORY_WORDS)('%s: a picture of its kind with its word once among them, asked by the story alone', (word) => {
    for (let i = 0; i < 50; i++) {
      const s = enTapExample(3, word, createRng(`${word}${i}`), 'gp_story_sea_1');
      expect(s.screen).toEqual({ key: 'q_en_tap', en: ['gp_story_sea_1'] });
      expect(s.body.options.filter((w) => w === word)).toHaveLength(1);
      expect(new Set(s.body.options.map(kindOf)).size).toBe(1);
    }
  });

  it('through the game\'s way of a task: the story asked on the screen, the end noted by the planner, the skill left to the caller', async () => {
    const save = defaultSave(), screens: ScreenAsk[] = [];
    const quick = () => Promise.resolve() as Spoken;
    const hooks: TaskHooks = { prompt: () => {}, screen: (a) => { screens.push(a); }, number: () => {}, good: () => {}, wrong: quick, hint: quick };
    const g = { rng: createRng('g'), plan: createPlanner(save), hooksFor: () => hooks, task: (open: () => Promise<unknown>) => open() } as unknown as Parameters<typeof runStoryTap>[0];
    const done = runStoryTap(g, { clip: 'gp_story_sky_2', word: 'cloud', level: 3, face: '🧔' });
    expect(screens).toEqual([{ key: 'q_en_tap', en: ['gp_story_sky_2'] }]);
    cheatTask();
    vi.advanceTimersByTime(WON_MAX_MS);
    expect((await done).solved).toBe(true);
    expect(save.recent.at(-1)).toBe('en');
    expect(save.skills.en_words?.tasks ?? 0).toBe(0);
  });
});
