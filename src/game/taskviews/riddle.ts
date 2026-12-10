/**
 * The panel show of the funny word problems (../tasks/riddle.ts, LEARN-41): the story on a card in the language of the
 * game, sentence by sentence, and the numbers to choose from. What the cat says is ../tasks/riddle.ts's.
 * The hint: rung 1 lights the words one by one and underlines the question; rung 2 draws each number of the story as a
 * group of its pictures - the number too many crossed out - and the example of the story without its answer; in a
 * catch it crosses out the sentences between the first and the question; rung 3 pulses the answer.
 * A story or an order with a picture in the bank of pictures (src/core/art.ts) shows it above the text once it has come
 * and is decoded; none, no network and none kept, or too slow - the card is as it was without pictures.
 */
import { riddle, type RiddleSpec } from '../tasks/riddle';
import { lang } from '../../ui/strings';
import { el, options, pulseOf, wait, type PanelCtx } from './panel';
import { hintOf } from './flow';
import { loadArt } from '../../core/art';
import { artOfRiddle } from '../../s3/riddle-art';
import { JOB_ART } from '../tasks/job-art';
import './riddle.css';

/** ms each word of the story stays lit on rung 1. */
export const WORD_MS = 380;
/** At most this many pictures a group draws: more than that, the group is its number and one picture. */
export const GROUP_MAX = 12;

/** The name of the picture of a story or an order (`body.id`) in the bank of pictures, or null. */
export const artOf = (id: string): string | null => JOB_ART[id] ?? artOfRiddle(id);

/** The sentences of a story: each up to its . ? or ! (a quotation's marks stay with it). */
export function sentencesOf(text: string): string[] {
  return (text.match(/[^.?!]+[.?!]+[»”]?\s*|[^.?!]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

export function riddleView(spec: RiddleSpec, c: PanelCtx) {
  const st = riddle.start(spec), b = spec.body;
  const card = el('div', 'riddle-card');
  card.dataset.riddle = b.id;
  const text = el('p', 'riddle-text');
  text.lang = lang;
  const words: HTMLElement[] = [];
  const sentences = sentencesOf(b.uk).map((s, i) => {
    if (i) text.appendChild(document.createTextNode(' '));
    const sentence = el('span', 'riddle-s');
    s.split(' ').forEach((w, j) => {
      if (j) sentence.appendChild(document.createTextNode(' '));
      const word = el('span', 'riddle-w', w);
      sentence.appendChild(word);
      words.push(word);
    });
    text.appendChild(sentence);
    return sentence;
  });
  card.appendChild(text);
  c.stage.appendChild(card);
  // the picture above the text, once it is there: a card that comes up without one never waits for it
  const art = artOf(b.id);
  if (art) void loadArt(art).then((img) => {
    if (!img || !c.alive || !card.isConnected) return;
    const fig = el('figure', 'riddle-art');
    fig.dataset.art = art;
    fig.appendChild(img);
    card.insertBefore(fig, text);
  });

  const right = options(c, b.options, (v) => riddle.answer(spec, st, b.options.indexOf(v)) === 'right');
  const question = sentences[sentences.length - 1];

  c.hint = hintOf(spec.hint, pulseOf(right), {
    readAlong: () => {
      const round = c.wrongs;
      void (async () => {
        for (const w of words) {
          if (!c.alive || c.wrongs !== round) break;
          w.classList.add('lit');
          await wait(WORD_MS);
          w.classList.remove('lit');
        }
      })();
    },
    underlineQuestion: () => question.classList.add('q'),
    showParts: () => {
      if (b.trick) { sentences.slice(1, -1).forEach((s) => s.classList.add('crossed')); return; }
      if (card.querySelector('.riddle-parts')) return;
      const row = el('div', 'riddle-parts');
      for (const p of b.parts) {
        const group = el('span', `riddle-group${p.extra ? ' extra' : ''}`);
        const pics = el('span', 'riddle-pics', p.n <= GROUP_MAX ? p.emoji.repeat(p.n) : p.emoji);
        group.append(pics, el('b', 'riddle-n', String(p.n)));
        row.appendChild(group);
      }
      if (b.example) row.appendChild(el('span', 'riddle-example', `${b.example} = ?`));
      card.appendChild(row);
      // the groups need the room: the picture above them steps down
      card.classList.add('parts');
    },
  });
}
