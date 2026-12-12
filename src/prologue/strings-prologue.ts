/**
 * The texts of the prologue «Ліра» (the customer's word of 2026-12-12: «да, пролог картинками, кадры ок, пределы
 * ставим»; the frames: «пролог ок»; the texts: «3 - да», with two lines put right by the lead): ten frames, one line each. The storyteller tells, the cat speaks for himself in
 * the frames where he first talks. They come with the pack of the prologue (./index.ts, brought apart from the
 * installation) and join the shared table when it does (src/game/prologue.ts).
 *
 * A line the storyteller says is in `cast`: it is recorded in the storyteller's voice alone (the first world's table
 * "character - voice", src/worlds/fairy/voices.ts). Only `import type` here (tools/sync_phrases.mjs loads this file in Node).
 */
import type { VoiceStyle } from '../ui/strings';
import type { PackStrings } from '../game/pack';

const uk = {
  prologue_title: 'Як усе почалося',
  prologue_1: 'Жила-була звичайна родина: тато, мама і донечка Ліра. А ще з ними жив рудий котик.',
  prologue_2: 'Щоранку тато й мама йшли на роботу, а Ліра з котиком махали їм із ґанку.',
  prologue_3: 'Якось Ліра з котиком гуляли в лісі. Аж раптом пролетів сяйливий метелик — і котик кинувся за ним!',
  prologue_4: 'Метелик привів їх до величезного старого дерева і сів на кору.',
  prologue_5: 'Ліра обережно доторкнулася до кори — і під долонею засвітилися візерунки.',
  prologue_6: 'Земля тихенько здригнулася, а навколо дерева засяяли різнокольорові арки.',
  prologue_7: 'Ліро… я що, розмовляю?! Оце так диво!',
  prologue_8: 'Рожева арка покликала їх теплим вітерцем — і Ліра з котиком полетіли, легенько, мов листочки.',
  prologue_9: 'Здається, ми в Королівстві фей!',
  prologue_10: 'Не хвилюйся: у чарівних країнах час біжить інакше. Мама й тато й засумувати не встигнуть — ти повернешся до вечері.',
};

const spoken = {
  prologue_1: 'warm', prologue_2: 'warm', prologue_3: 'warm', prologue_4: 'warm', prologue_5: 'warm', prologue_6: 'warm',
  prologue_7: 'joy', prologue_8: 'warm', prologue_9: 'joy', prologue_10: 'warm',
} as const satisfies Partial<Record<keyof typeof uk, VoiceStyle>>;

/** The storyteller's lines: recorded in the storyteller's voice alone. */
const teller = { world: 'fairy', who: 'storyteller' } as const;
const cast = {
  prologue_1: teller, prologue_2: teller, prologue_3: teller, prologue_4: teller, prologue_5: teller, prologue_6: teller, prologue_8: teller,
} as const satisfies Partial<Record<keyof typeof uk, { world: string; who: string }>>;

/** A key of the pack's texts. */
export type PrologueKey = keyof typeof uk;

export const strings = { id: 'prologue', table: { uk }, spoken, cast } satisfies PackStrings;
