// @vitest-environment happy-dom
/**
 * The picture on the card of a funny word problem (the bank of pictures, src/core/art.ts): above the text once it is
 * decoded; a story with none (a catch), a picture not in the build, or no network and none kept - the card as before,
 * nothing asked for; the hint's rung 2 makes room for its groups.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Spoken } from '../../core/audio';
import { createRng } from '../../core/rng';
import type { TaskHooks } from './panel';

const MARKUP = '<div id="task" class="hidden"><button id="taskClose"></button>'
  + '<div id="taskStage" class="t-stage"></div><div id="taskOpts" class="t-opts"></div></div>';
let made = 0;
beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = MARKUP;
  made = 0;
  vi.stubGlobal('__ART_REV__', { cat_sleep: '0123abcd', 'job-path': 'feedbeef' });
  // a picture element of the page that decodes at once
  vi.stubGlobal('Image', function Picture() { made++; const i = document.createElement('img'); (i as { decode: () => Promise<void> }).decode = () => Promise.resolve(); return i; });
});
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.resetModules(); document.body.innerHTML = ''; });

const hooks = (): TaskHooks => {
  const quick = () => Promise.resolve() as Spoken;
  return { prompt: () => {}, screen: () => {}, number: () => {}, good: () => {}, wrong: quick, hint: () => quick() };
};
async function show(id: string) {
  const { TALES } = await import('../../s3/riddle-tales');
  const { riddleExample } = await import('../tasks/riddle');
  const { JOBS, jobExample } = await import('../tasks/jobs');
  const { showTask } = await import('./panel');
  const tale = TALES.find((t) => t.id === id), job = JOBS.find((j) => j.id === id);
  const spec = tale ? riddleExample(tale.level, tale, createRng(id)) : jobExample(job!.level, job!, createRng(id));
  void showTask(spec, hooks());
  await vi.advanceTimersByTimeAsync(50);
  return { card: document.querySelector('.riddle-card') as HTMLElement, spec };
}

describe('the picture of a funny word problem', () => {
  it('stands above the text once decoded, named for the story', async () => {
    const { card } = await show('cat_sleep');
    const fig = card.querySelector('figure.riddle-art') as HTMLElement;
    expect(fig?.dataset.art).toBe('cat_sleep');
    expect(fig.nextElementSibling?.classList.contains('riddle-text')).toBe(true);
    expect(fig.querySelector('img')?.getAttribute('src')).toContain('art/cat_sleep.webp?h=0123abcd');
  });

  it('an order shows the picture it shares with others', async () => {
    const { card } = await show('job_path_long');
    expect((card.querySelector('figure.riddle-art') as HTMLElement)?.dataset.art).toBe('job-path');
  });

  it('a catch, or a story whose picture is not in the build: the card as before, nothing asked for', async () => {
    for (const id of ['owlets_eyes', 'pastila_cakes']) {
      const { card } = await show(id);
      expect([...card.children].map((e) => e.className), id).toEqual(['riddle-text']);
    }
    expect(made).toBe(0);
  });

  it('without network and none kept: the card as before', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    vi.stubGlobal('caches', { match: () => Promise.resolve(undefined) });
    const { card } = await show('cat_sleep');
    expect([...card.children].map((e) => e.className)).toEqual(['riddle-text']);
    expect(made).toBe(0);
  });

  it('switched off by the walkthrough\'s lever: the card as before', async () => {
    const { artState } = await import('../../core/art');
    artState.off = true;
    const { card } = await show('cat_sleep');
    expect(card.querySelector('figure')).toBeNull();
  });

  it('the hint\'s rung 2 keeps the picture and makes room for the groups below the text', async () => {
    const { card, spec } = await show('cat_sleep');
    const wrong = [...document.querySelectorAll('#taskOpts button')].filter((_, i) => i !== spec.body.answer);
    for (const b of wrong.slice(0, 2)) { b.dispatchEvent(new PointerEvent('pointerdown')); await vi.advanceTimersByTimeAsync(8000); }
    expect(card.querySelector('.riddle-parts')).not.toBeNull();
    expect(card.classList.contains('parts')).toBe(true);
    expect(card.querySelector('figure.riddle-art')).not.toBeNull();
    expect(card.firstElementChild?.tagName).toBe('FIGURE');
  });
});
