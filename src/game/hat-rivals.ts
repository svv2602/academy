/**
 * The head things that quarrel with her winter hat (the lead 2026-12-16: «выбранное самим главнее, шапка не рисуется»):
 * the knitted hat is a helmet that closes her head and her neck, so a crown sinks into it, a wreath or a flower clip stands
 * out of its top, the brim of a wizard's hat cuts through it. While one of these is worn the hat is not drawn
 * (src/game/wardrobe.ts seasonWear); it comes back by itself when the thing comes off. Kept as a table by the ids of
 * `GEAR` (./gear.ts, next to HAT_CLIP), not by the slot: the earrings are no rival (pictures of 2026-12-16), and a new
 * head thing is a rival until a picture says it is not (hat-rivals.test.ts counts them).
 */
export const HAT_SPARES: readonly string[] = ['earrings_star'];
const HEAD_THINGS: readonly string[] = [
  'wreath', 'crown', 'wizard_hat', 'earrings_star', 'feather_crown', 'acorn_cap', 'mushroom_hat', 'shell_tiara',
  'fairy_flower_clip', 'sugar_wreath', 'key_clip', 'tiara', 'wizard_cap',
];
export const HAT_RIVALS: ReadonlySet<string> = new Set(HEAD_THINGS.filter((id) => !HAT_SPARES.includes(id)));
