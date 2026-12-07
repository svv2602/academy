import { describe, expect, it } from 'vitest';
import { preloadWatch, snapshotLine, unusedPreloadOf } from './preload-unused.mjs';

const warn = (file) => `The resource http://localhost:5340/assets/${file} was preloaded using link preload but not used within a few seconds from the window's load event. Please make sure it has an appropriate \`as\` value and it is preloaded intentionally.`;
const SNAP = {
  links: [
    { href: 'http://localhost:5340/assets/three-Dg.js', entries: [['link', 300, 200, 12, 80], ['script', 0, 200, 90, 95]] },
    { href: 'http://localhost:5340/assets/panel-Bc.js', entries: [['link', 0, 0, 12, 40]] },
    { href: 'http://localhost:5340/assets/boot-sP.js', entries: [] },
  ],
  sw: 'http://localhost:5340/sw.js',
  load: 812,
  started: 790,
};

/** A page of Playwright as far as the watch uses it: its main frame navigates on `go()`, it answers `evaluate` with `snap`. */
function fakePage(snap = SNAP) {
  const on = {}, main = {};
  return {
    on: (event, fn) => { (on[event] ??= []).push(fn); },
    mainFrame: () => main,
    evaluate: async () => { if (snap instanceof Error) throw snap; return snap; },
    go: () => { for (const fn of on.framenavigated ?? []) fn(main); },
  };
}
const settle = () => new Promise((ok) => setTimeout(ok, 0));

describe('the warning of an unused preload', () => {
  it('is read with its resource; any other text is not one', () => {
    expect(unusedPreloadOf(warn('three-Dg.js'))).toBe('http://localhost:5340/assets/three-Dg.js');
    expect(unusedPreloadOf('Failed to load resource: net::ERR_FAILED')).toBeNull();
    expect(unusedPreloadOf(`x ${warn('three-Dg.js')}`)).toBeNull();
  });
  it('the line of what the page knew: each preload with its entries, the worker, the load and the start of the code', () => {
    expect(snapshotLine(SNAP)).toBe('preload unused: the service worker sw.js controls it; load at 812 ms, the game\'s code began at 790 ms; '
      + 'three-Dg.js link/300/200@12-80 + script/0/200@90-95; panel-Bc.js link/0/0@12-40; boot-sP.js no entry');
    expect(snapshotLine({ links: [], sw: null, load: null, started: null })).toBe('preload unused: no service worker controls it; load at ? ms, the game\'s code began at never ms; ');
  });
});

describe('the watch of a page', () => {
  it('one line a resource, its repeats counted on it, the line of what the page knew once; other texts left to the caller', async () => {
    const page = fakePage(), list = ['before'];
    const w = preloadWatch(page, list, 'half: ');
    expect(w.take('some other warning')).toBe(false);
    for (let i = 0; i < 9; i++) for (const f of ['three-Dg.js', 'panel-Bc.js']) expect(w.take(warn(f), `half: console warning: ${warn(f)}`)).toBe(true);
    await settle();
    expect(list).toEqual(['before', `half: console warning: ${warn('three-Dg.js')} (repeated 8 more)`, `half: console warning: ${warn('panel-Bc.js')} (repeated 8 more)`, `half: ${snapshotLine(SNAP)}`]);
  });
  it('a new document counts again and asks its page again', async () => {
    const page = fakePage(), list = [];
    const w = preloadWatch(page, list);
    w.take(warn('three-Dg.js')); w.take(warn('three-Dg.js'));
    page.go();
    w.take(warn('three-Dg.js'));
    await settle();
    expect(list.filter((l) => l.startsWith('The resource'))).toEqual([`${warn('three-Dg.js')} (repeated 1 more)`, warn('three-Dg.js')]);
    expect(list.filter((l) => l.startsWith('preload unused:')).length).toBe(2);
  });
  it('a page that does not answer: said so, the warning kept', async () => {
    const list = [];
    preloadWatch(fakePage(new Error('Target page, context or browser has been closed\nstack')), list).take(warn('three-Dg.js'));
    await settle();
    expect(list).toEqual([warn('three-Dg.js'), 'preload unused: the page did not tell its preloads (Target page, context or browser has been closed)']);
  });
});
