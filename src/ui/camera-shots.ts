/**
 * The pictures of the trail camera laid out (WORLD-34, src/worlds/reserve/camera.ts): the game's first chart. Over the
 * game a card with the pictures on top - an animal each - and under them a row for each kind, its animal at the row's
 * start. A tap on a picture picks it, a tap on a row puts it there: its own row takes it (it lines up after the others
 * there), another one does not - the picture shakes and stays, nothing is counted. Every picture in its row, the rows
 * are a chart: then the question «Кого було найбільше?» with a button for each kind. A wrong answer is a rung of help:
 * the cat's word first (`hooks.wrong`), then each row shows its count, then the right button pulses; written to
 * «Порівняння» by the caller with the result. ✕ closes it with nothing solved: the pictures wait.
 *
 * Rows, not columns standing up: the phone held sideways is 384 px high, and ten pictures over three columns of up to
 * eight would not fit in it; a row of up to eight lies in its width. Pictures are emoji in the DOM (no canvas text).
 */
import { coverBubble } from './bubble-cover';
import { icon } from './icons';
import { t } from './strings';
import './camera-shots.css';

/** The pictures to lay out (src/worlds/reserve/camera-rules.ts `Shots`). */
export interface ShotsSpec { readonly kinds: readonly string[]; readonly counts: readonly number[]; readonly row: readonly string[]; readonly answer: string }
export interface ShotsText { readonly sort: string; readonly ask: string }
export interface ShotsHooks {
  /** A wrong answer, the n-th: the caller says its word of help. */
  wrong?(n: number): void;
  /** Every picture in its row: the question comes. */
  sorted?(): void;
  /** A picture put to another kind's row (it shakes and stays), the n-th: the caller may say its word. */
  misplaced?(n: number): void;
}
export interface ShotsResult { solved: boolean; wrong: number; helped: boolean }

/** What the walkthrough reads (?debug): open, its stage, and one right move (`step`). */
export const cameraView = {
  open: false,
  stage: null as null | 'sort' | 'ask',
  /** One right move: the next picture into its row, or the right answer. False - nothing open. */
  step: (): boolean => false,
};

const make = (tag: string, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

/** Shows the pictures; resolves when answered right or closed. */
export function showShots(spec: ShotsSpec, text: ShotsText, hooks: ShotsHooks = {}): Promise<ShotsResult> {
  let root = document.getElementById('camShots');
  if (!root) { root = make('div'); root.id = 'camShots'; document.body.appendChild(root); }
  const place = root;
  place.className = ''; place.innerHTML = '';
  const card = make('div', 'cs-card'), head = make('div', 'cs-head', text.sort), top = make('div', 'cs-shots'), rows = make('div', 'cs-rows');
  const x = make('button', 'cs-x') as HTMLButtonElement;
  x.id = 'camShotsClose'; x.appendChild(icon('close')); x.setAttribute('aria-label', t('close'));
  card.append(x, head, top, rows);
  place.appendChild(card);
  coverBubble('camera', true);
  cameraView.open = true; cameraView.stage = 'sort';

  let picked: HTMLButtonElement | null = null, wrong = 0, helped = false, misplaced = 0;
  const shots = spec.row.map((k, i) => {
    const b = make('button', 'cs-shot', k) as HTMLButtonElement;
    b.id = `camShot${i}`; b.dataset.kind = k;
    top.appendChild(b);
    return b;
  });
  const lines = spec.kinds.map((k, i) => {
    const r = make('button', 'cs-row') as HTMLButtonElement;
    r.id = `camRow${i}`; r.dataset.kind = k;
    const who = make('span', 'cs-who', k), slots = make('span', 'cs-slots'), n = make('span', 'cs-n', String(spec.counts[i]));
    r.append(who, slots, n);
    rows.appendChild(r);
    return { r, slots, n, k };
  });

  return new Promise((done) => {
    const off = new AbortController();
    const end = (solved: boolean) => {
      off.abort();
      place.className = 'hidden'; place.innerHTML = '';
      coverBubble('camera', false);
      cameraView.open = false; cameraView.stage = null; cameraView.step = () => false;
      done({ solved, wrong, helped });
    };
    const pick = (b: HTMLButtonElement) => {
      if (picked) picked.classList.remove('on');
      picked = picked === b ? null : b;
      picked?.classList.add('on');
    };
    const put = (line: typeof lines[number]) => {
      const b = picked;
      if (!b) { for (const s of shots) if (s.isConnected) { s.classList.remove('cs-nudge'); void s.offsetWidth; s.classList.add('cs-nudge'); } return; }
      if (b.dataset.kind !== line.k) { b.classList.remove('cs-no'); void b.offsetWidth; b.classList.add('cs-no'); hooks.misplaced?.(++misplaced); return; }
      picked = null;
      b.remove();
      line.slots.appendChild(make('span', 'cs-in', line.k));
      if (!top.querySelector('.cs-shot')) ask();
    };
    function ask() {
      cameraView.stage = 'ask';
      card.classList.add('cs-asking');
      head.textContent = text.ask;
      top.innerHTML = '';
      for (const l of lines) { l.r.disabled = true; l.r.classList.add('cs-chart'); }
      spec.kinds.forEach((k, i) => {
        const b = make('button', 'cs-pick', k) as HTMLButtonElement;
        b.id = `camPick${i}`; b.dataset.kind = k;
        b.addEventListener('click', () => answer(b), { signal: off.signal });
        top.appendChild(b);
      });
      hooks.sorted?.();
    }
    const answer = (b: HTMLButtonElement) => {
      if (b.dataset.kind === spec.answer) { end(true); return; }
      wrong++;
      b.classList.add('cs-no'); b.disabled = true;
      hooks.wrong?.(wrong);
      // the rungs: the word (the caller), then the counts by the rows, then the right one pulses
      if (wrong >= 2) { helped = true; card.classList.add('cs-counted'); }
      if (wrong >= 3) top.querySelector<HTMLElement>(`[data-kind="${spec.answer}"]`)?.classList.add('cs-hint');
    };
    for (const s of shots) s.addEventListener('click', () => pick(s), { signal: off.signal });
    for (const l of lines) l.r.addEventListener('click', () => put(l), { signal: off.signal });
    x.addEventListener('click', () => end(false), { signal: off.signal });
    cameraView.step = () => {
      if (cameraView.stage === 'ask') { (top.querySelector(`[data-kind="${spec.answer}"]`) as HTMLButtonElement | null)?.click(); return true; }
      const s = shots.find((b) => b.isConnected);
      if (!s) return false;
      if (picked !== s) s.click();
      lines.find((l) => l.k === s.dataset.kind)!.r.click();
      return true;
    };
  });
}
