/**
 * The pictures of the funny word problems (the bank of pictures, src/core/art.ts): the picture each story is shown with,
 * above its text on the card (../game/taskviews/riddle.ts) and on its page of the book. The list of what each one shows
 * is the lead's order of 2026-12-10: no numbers and no letters on it, nothing that can be counted for the answer,
 * never the end of the story. Two stories of one text share one picture; a catch (`trick`) has none - a picture of it
 * would give its answer away by counting (the lead, 2026-12-10).
 *
 * A story of the list with no file in public/art/ yet is shown as before: its card without a picture.
 */
import { TALES } from './riddle-tales';

/** The stories that share another's picture: the same text on two levels. */
const SHARED: Readonly<Record<string, string>> = { iskorka_caves_1: 'iskorka_caves', iskorka_caves_2: 'iskorka_caves' };

/** The name of the picture of the story `id` in the bank of pictures, or null: a catch, or no such story. */
export function artOfRiddle(id: string): string | null {
  const tale = TALES.find((t) => t.id === id);
  if (!tale || tale.kind === 'trick') return null;
  return SHARED[id] ?? id;
}
