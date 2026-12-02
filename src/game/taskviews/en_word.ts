/**
 * The panel show of "a word under a picture" (../tasks/en_word.ts, Season 2, step 3), by its mode:
 * - read: the word written, and the pictures to choose from;
 * - name: the picture, and the words written to choose from;
 * - build: the picture, the places of its letters, and the tiles: a tile of the next letter goes to its place; a tile
 *   tapped too early shakes and stays usable (its letter may come later in the word).
 * The word is never said before the answer - it is a task to read; found, the book's voice says it. The button 🔊 says
 * the frame again ("Read the word!", "Which word is it?", "Make the word!"), never the word.
 * The hint: rung 1 - the letters light one by one, nothing said (of the word written; in "name" of each word to choose,
 * in turn; in "build" the places of the letters); rung 2 - the book says the word, and the first letters are outlined (of
 * the word written and of the words to choose; in "build" the word stands faintly in its places); rung 3 - the right
 * choice or the next tile pulses.
 */
import { en_word, type EnWordSpec } from '../tasks/en_word';
import { enVoice } from '../../s2/types';
import { el, pulseOf, tap, wait, type PanelCtx } from './panel';
import { SHAKE_BACK_MS, hintOf } from './flow';
import { picture } from './en_tap';
import './en_word.css';

/** How long a letter stays lit on rung 1. */
export const LETTER_MS = 450;

/** A word written letter by letter: a span per letter, for the hint to light. */
function spelled(word: string, tag: 'span' | 'button', cls: string): HTMLElement {
  const e = el(tag, cls);
  e.lang = 'en';
  for (const l of word) e.appendChild(el('span', 'wl', l));
  return e;
}

export function enWordView(spec: EnWordSpec, c: PanelCtx) {
  const st = en_word.start(spec), b = spec.body;
  const say = () => { void enVoice().say(spec.screen.en); };
  const sayWord = () => { void enVoice().say(`wb_w_${b.word}`); };
  const again = el('button', 'en-again', '🔊');
  again.setAttribute('aria-label', 'again');
  tap(again, say);
  const top = el('div', 'word-top');
  top.appendChild(again);
  c.stage.appendChild(top);
  const row = el('div', 'word-row');
  /** The letters rung 1 lights, in order; the letters rung 2 outlines; the places of "build". */
  const lit: Element[] = [], firsts: Element[] = [], places: HTMLElement[] = [];
  const won = (e: HTMLElement | null) => { e?.classList.add('yes'); sayWord(); c.right(); };
  const choose = (e: HTMLElement, i: number) => {
    // a wrong choice shakes and comes back (three choices: rung 3 needs a third mistake)
    if (en_word.answer(spec, st, i) !== 'right') { e.classList.add('no'); c.wrong(e); setTimeout(() => e.classList.remove('no'), SHAKE_BACK_MS); return; }
    if (!c.alive) return;
    won(e);
  };
  let list: HTMLElement[];
  if (b.mode === 'read') {
    const w = spelled(b.word, 'span', 'word-written');
    top.appendChild(w);
    lit.push(...w.children);
    firsts.push(w.children[0]);
    list = b.options.map((o, i) => { const p = picture(o); tap(p, () => choose(p, i)); return p; });
  } else {
    const pic = picture(b.word, 'span');
    pic.classList.add('word-pic');
    top.appendChild(pic);
    if (b.mode === 'name') {
      list = b.options.map((o, i) => {
        const w = spelled(o, 'button', 'it word-opt');
        w.dataset.word = o;
        tap(w, () => choose(w, i));
        lit.push(...w.children);
        firsts.push(w.children[0]);
        return w;
      });
    } else {
      const slots = el('div', 'word-slots');
      for (let k = 0; k < b.word.length; k++) places.push(slots.appendChild(el('span', 'word-slot')));
      c.stage.appendChild(slots);
      lit.push(...places);
      list = b.tiles.map((t, i) => {
        const tile = el('button', 'word-tile', t);
        tile.lang = 'en';
        tile.dataset.letter = t;
        tap(tile, () => {
          if (!c.alive) return;
          const out = en_word.answer(spec, st, i);
          if (out === 'ignored') return;
          if (out === 'wrong') { c.wrong(tile); setTimeout(() => tile.classList.remove('no'), SHAKE_BACK_MS); return; }
          // the letter goes to its place; the tile leaves the row
          const place = places[st.next - 1];
          place.textContent = t;
          place.classList.add('set');
          tile.remove();
          if (out === 'right') won(null);
        });
        return tile;
      });
    }
  }
  row.append(...list);
  c.stage.appendChild(row);
  c.cheat = () => { for (const i of en_word.solution(spec, st)) list[i].dispatchEvent(new PointerEvent('pointerdown')); };
  c.hint = hintOf(spec.hint, b.mode === 'build' ? null : pulseOf(list[b.answer]), {
    spellOut: () => {
      const round = c.wrongs;
      void (async () => {
        for (const l of lit) {
          if (!c.alive || c.wrongs !== round) break;
          l.classList.add('lit');
          await wait(LETTER_MS);
          l.classList.remove('lit');
        }
      })();
    },
    sayWord: () => {
      sayWord();
      // "build": the word stands faintly in the places not yet filled
      places.forEach((p, k) => { if (!p.classList.contains('set')) p.dataset.ghost = b.word[k]; });
    },
    firstLetters: () => { for (const f of firsts) f.classList.add('first'); },
    pulseNext: () => { const next = en_word.solution(spec, st)[0]; if (next !== undefined) list[next].classList.add('pulse'); },
  });
}
