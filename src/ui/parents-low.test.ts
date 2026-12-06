// @vitest-environment happy-dom
/**
 * The lower part of the parents' section on a phone held upright (2026-12-02, the customer's choice "Б"): "subjects"
 * and "reset" stand in the row of "close" as buttons of that row; the version and the logic tasks are read in the view
 * "update", the helpers of the week in the report. Before it the version and "subjects" stood on places given in
 * pixels and text lay over text in every font. The markup and the buttons are tested here, the places by the
 * walkthrough (tools/shot.mjs, "parents layout:").
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { defaultSave, type Save } from '../core/save';
import { dayKey } from '../game/playtime';

const IDS = ['book', 'btnBook', 'bookClose', 'btnParents', 'btnShop', 'colTitle', 'shards', 'colStats'];
const tick = () => new Promise<void>((r) => { setTimeout(r, 0); });
const $ = (id: string) => document.getElementById(id) as HTMLElement;

describe('the row of "close" on the first view of the parents\' section', () => {
  const g = globalThis as Record<string, unknown>;
  beforeAll(() => { g.__BUILD_DATE__ = '2026-12-02'; g.__BUILD_COMMIT__ = 'abc1234'; });

  async function open(save: Save = defaultSave()) {
    document.body.innerHTML = IDS.map((id) => `<div id="${id}"></div>`).join('')
      + '<div id="parents"><div class="card sheet"><h2 id="pTitle"></h2><div id="gate"><p id="gateQ"></p><input id="gateA"></div><div id="pBody"></div>'
      + '<div class="sheet-btns"><button id="parentsClose"></button></div></div></div>';
    const ui = await import('./ui');
    let resets = 0;
    ui.initBook(save, { parts: () => [], stats: () => [] }, { change() {}, reset: () => { resets++; }, open() {}, shop() {} });
    const answer = () => {
      $('btnParents').click();
      const [, a, b] = /(\d+) × (\d+)/.exec($('gateQ').textContent!)!.map(Number);
      const gateA = $('gateA') as HTMLInputElement;
      gateA.value = String(a * b); gateA.dispatchEvent(new Event('input'));
    };
    answer();
    const row = () => [...$('parentsClose').parentElement!.children].map((e) => e.id);
    return { ui, answer, row, resets: () => resets, closeRow: $('parentsClose').parentElement! };
  }

  it('holds "subjects", "close" and "reset", in that order, and is marked for the style sheet', async () => {
    const { row, closeRow } = await open();
    expect(row()).toEqual(['pSubjLow', 'parentsClose', 'pResetLow']);
    expect(closeRow.classList.contains('low')).toBe(true);
    expect([$('pSubjLow').className, $('pResetLow').className]).toEqual(['plow psubjbtn', 'plow presetbtn']);
    // the same words as the two of the section itself
    expect($('pSubjLow').textContent).toBe(document.querySelector('#pBody .preset .psubjbtn')!.textContent);
    expect($('pResetLow').textContent).toBe($('pReset').textContent);
  });

  it('"reset" is one button in two places: the first tap of either asks both, the second of either resets, once', async () => {
    for (const [first, second] of [['pResetLow', 'pResetLow'], ['pReset', 'pResetLow'], ['pResetLow', 'pReset']] as const) {
      const { resets, closeRow } = await open();
      const word = $('pReset').textContent;
      $(first).click();
      expect(resets(), first).toBe(0);
      expect($('pReset').textContent).not.toBe(word);
      expect($('pResetLow').textContent).toBe($('pReset').textContent);
      expect([closeRow.classList.contains('armed'), $('pReset').parentElement!.classList.contains('armed')]).toEqual([true, true]);
      $(second).click();
      expect(resets(), `${first} then ${second}`).toBe(1);
    }
  });

  it('they belong to the first view only: another view takes them away, "back" brings them again, a new opening of the gate has none', async () => {
    const { row, answer, closeRow } = await open();
    $('pSubjLow').click();                                   // the view of the subjects
    await tick();
    expect(document.querySelector('#pBody > .psubj')).not.toBeNull();
    expect(row()).toEqual(['parentsClose']);
    expect([closeRow.classList.contains('low'), closeRow.classList.contains('armed')]).toEqual([false, false]);
    document.querySelector<HTMLElement>('#pBody .pcfoot button')!.click();   // back
    await tick();
    expect(row()).toEqual(['pSubjLow', 'parentsClose', 'pResetLow']);
    $('pResetLow').click();                                  // asked, then the section is shut and opened again
    $('btnParents').click();
    expect(row()).toEqual(['parentsClose']);
    expect(closeRow.classList.contains('armed')).toBe(false);
    answer();
    expect(row()).toEqual(['pSubjLow', 'parentsClose', 'pResetLow']);
    expect($('pResetLow').textContent).toBe($('pReset').textContent);
    expect(closeRow.classList.contains('armed')).toBe(false);
  });
});

describe('what left the first view of a phone held upright is said in the views', () => {
  const g = globalThis as Record<string, unknown>;
  beforeAll(() => { g.__BUILD_DATE__ = '2026-12-02'; g.__BUILD_COMMIT__ = 'abc1234'; });
  const body = () => $('pBody');

  async function open(save: Save, before: (ui: typeof import('./ui')) => void = () => {}) {
    document.body.innerHTML = IDS.map((id) => `<div id="${id}"></div>`).join('')
      + '<div id="parents"><div class="card sheet"><h2 id="pTitle"></h2><div id="gate"><p id="gateQ"></p><input id="gateA"></div><div id="pBody"></div>'
      + '<div class="sheet-btns"><button id="parentsClose"></button></div></div></div>';
    const ui = await import('./ui');
    before(ui);
    ui.initBook(save, { parts: () => [], stats: () => [] }, { change() {}, reset() {}, open() {}, shop() {} });
    $('btnParents').click();
    const [, a, b] = /(\d+) × (\d+)/.exec($('gateQ').textContent!)!.map(Number);
    const gateA = $('gateA') as HTMLInputElement;
    gateA.value = String(a * b); gateA.dispatchEvent(new Event('input'));
    return ui;
  }
  const info = { can: true, state: 'none', checking: false, last: null, own: 'index-A.js', served: 'index-A.js', waiting: false, installing: false, back: null } as const;

  it('the view "update": the day and the commit of the build and the state of the logic tasks, beside what the updater says', async () => {
    await open(defaultSave(), (ui) => { ui.showUpdateInfo({ ...info }); ui.showPack(() => 'ready'); });
    $('pUpd').click();
    expect([$('pUpdBuilt').textContent, $('pUpdCommit').textContent]).toEqual(['2026-12-02', 'abc1234']);
    expect([$('pUpdPack').dataset.state, $('pUpdPack').textContent]).toEqual(['ready', ' · логіка: є']);
    expect(body().querySelectorAll('#pUpdSay, #pUpdDo, #pUpdDiag').length).toBe(3);
    // one of each on the page: the corner of the first view is not there while the view is
    expect(document.querySelectorAll('#pPack').length).toBe(0);
  });

  it('without service workers the round button and its view are there all the same - for the version; nothing to ask or switch on', async () => {
    await open(defaultSave(), (ui) => { ui.showUpdateInfo({ ...info, can: false }); });
    expect($('pUpd').dataset.due).toBe('0');
    $('pUpd').click();
    expect([$('pUpdBuilt').textContent, $('pUpdCommit').textContent]).toEqual(['2026-12-02', 'abc1234']);
    expect(body().querySelectorAll('#pUpdSay, #pUpdDo, #pUpdDiag').length).toBe(0);
    $('pUpdBack').click();
    expect(body().querySelector(':scope > .pleft > .pskills')).not.toBeNull();
  });

  it('the report says the helpers of the week: the free hints and each helper, as the corner of the first view does', async () => {
    const save = defaultSave();
    save.helps = { [dayKey(new Date())]: { hint: 12, owl: 3, abacus: 10 } } as Save['helps'];
    await open(save);
    const corner = $('pHelps').textContent!;
    document.querySelector<HTMLElement>('#pBody .preset .prepbtn')!.click();
    const said = $('pRepHelps').textContent!.trim();
    expect(said).toMatch(/💡 12 · \S+ 3 · \S+ 10\.$/);
    expect(corner.startsWith(said.slice(0, -1))).toBe(true);
  });
});

describe('the style sheets: nothing of the lower part of a phone held upright stands on a place of its own', () => {
  const css: Record<string, string> = Object.fromEntries(['../style.css', './parents-s2.css'].map((f) => [f, readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8')]));
  /** The blocks `@media (max-aspect-ratio: 5/4) { … }` of a sheet, comments taken out. */
  const upright = (text: string) => {
    const plain = text.replace(/\/\*[\s\S]*?\*\//g, ''), out: string[] = [];
    for (let at = plain.indexOf('@media (max-aspect-ratio: 5/4)'); at >= 0; at = plain.indexOf('@media (max-aspect-ratio: 5/4)', at + 1)) {
      let depth = 0, end = plain.indexOf('{', at);
      for (; end < plain.length; end++) { if (plain[end] === '{') depth++; else if (plain[end] === '}' && --depth === 0) break; }
      out.push(plain.slice(at, end + 1));
    }
    return out.join('\n');
  };

  it('finds the blocks of that layout in both sheets', () => {
    expect(Object.keys(css).sort()).toEqual(['../style.css', './parents-s2.css']);
    for (const text of Object.values(css)) expect(upright(text)).toContain('{');
  });

  it('no rule of those blocks about the settings, their buttons, the version or the row of "close" has `position: absolute`', () => {
    const rules = Object.values(css).map(upright).join('\n').split('}').map((r) => r.trim()).filter(Boolean);
    const lower = rules.filter((r) => /\.pset|\.preset|\.psubjbtn|\.plow|#pVersion|#pHelps|#pPack|\.sheet-btns|#parentsClose|#pReset/.test(r.split('{')[0]));
    expect(lower.length).toBeGreaterThan(3);
    expect(lower.filter((r) => /position\s*:\s*absolute/.test(r))).toEqual([]);
  });

  it('there the section\'s own "subjects", "reset" and version are not shown, the two of the row of "close" are', () => {
    const text = upright(css['../style.css']);
    expect(text).toMatch(/#pBody \.pset \.preset :is\(\.psubjbtn, #pReset\), #pVersion \{ display: none; \}/);
    expect(text).toMatch(/#parents \.sheet-btns\.low \.plow \{ display: block;/);
    // and everywhere else it is the other way round
    expect(css['../style.css'].replace(text, '')).toMatch(/#parents \.sheet-btns \.plow \{ display: none; \}/);
  });
});
