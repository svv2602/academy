/**
 * The texts of the scrolls of the day (Season 2, step 3, part A; PLAY-42, docs/18-season-2-step3.md): templates filled
 * with the forms of a world's places of reading (`readPlaces`, LEARN-40: «біля ставка», «до ставка»). Ukrainian whatever
 * the language of the game, as every text to read (В5); the Russian one is its caption. One place to read up to level 4
 * of `read`; on level 5 two places in a row - go to the first, then look by the second.
 */
import type { ReadPlace } from '../game/worldtasks/signpost';

/** A text to read: Ukrainian, its Russian caption, and its key words (rung 2 of the hint marks them). */
export interface ScrollText { uk: string; ru: string; key: readonly string[] }

/** The templates of one place: `near` - «біля ставка», `to` - «до ставка». */
const ONE: readonly ((p: ReadPlace) => { uk: string; ru: string })[] = [
  (p) => ({ uk: `Шукай ${p.near.uk}!`, ru: `Ищи ${p.near.ru}!` }),
  (p) => ({ uk: `Подарунок чекає ${p.near.uk}.`, ru: `Подарок ждёт ${p.near.ru}.` }),
  (p) => ({ uk: `Іди ${p.to.uk}!`, ru: `Иди ${p.to.ru}!` }),
];
export const SCROLL_TEMPLATES = ONE.length;
/** The template of the `to` form. */
const TO = 2;

/** The word of a place a text names it by: the last word of its form («біля ставка» - «ставка»). */
const word = (form: string) => form.split(' ').at(-1)!;
/**
 * A place a scroll sends her TO, never to look by (`go` of the place: the beginnings of the sky's bridges - «шукай біля
 * млинів» would leave her on the bridge): only its `to` form.
 */
const goes = (p: ReadPlace) => (p as { readonly go?: boolean }).go === true;

/**
 * The text of a scroll leading to `place` (and on to `then`, given on level 5), by its template `t` (0..SCROLL_TEMPLATES-1,
 * chosen by the day). Its key words are the words of the places.
 */
export function scrollText(place: ReadPlace, t: number, then?: ReadPlace): ScrollText {
  if (then) {
    const next = goes(then) ? { uk: `йди ${then.to.uk}`, ru: `иди ${then.to.ru}`, form: then.to.uk } : { uk: `шукай ${then.near.uk}`, ru: `ищи ${then.near.ru}`, form: then.near.uk };
    return {
      uk: `Спочатку йди ${place.to.uk}, потім ${next.uk}.`,
      ru: `Сначала иди ${place.to.ru}, потом ${next.ru}.`,
      key: [word(place.to.uk), word(next.form)],
    };
  }
  const i = goes(place) ? TO : ((t % ONE.length) + ONE.length) % ONE.length;
  return { ...ONE[i](place), key: [word(i === TO ? place.to.uk : place.near.uk)] };
}
