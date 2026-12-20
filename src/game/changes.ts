/**
 * What changed in the worlds (PLAY-54; the customer's word of 2026-12-03 «по рекомендации», the episodes of the worlds):
 * the second page of the book's shelf, «Що змінилось у світах» (src/ui/book.ts). A tile a thing she changed in a world
 * and it keeps - its mark (PLAY-46, ./marks.ts) - by the list CHANGES: a new mark is a row here and its captions
 * (src/ui/strings.ts), no change of the book. A mark not in the list, or a damaged one, is not shown - never a raw key;
 * a thing not changed yet in a world she has been to is a silhouette (R14), a reason to go back.
 * No dates on the page: the day of a mark only says whether it is new today and orders nothing.
 */
import type { Save, WorldState } from '../core/save';
import { markOf, marksOf } from './marks';
import type { Key } from '../ui/strings';

/** How a thing looks on the page with one value of its mark: its picture and the line a tap on it shows. */
export interface ChangeLook {
  icon: string; caption: Key;
  /**
   * The name of its picture in the bank of pictures (src/ui/book-art.ts); none - `book-chg-<caption without chg_>`, so a
   * new row needs no name: its picture is there once a file of that name is.
   */
  art?: string;
  /** A picture a tap on the tile opens large (src/ui/drawing-view.ts), besides telling it in the line. */
  view?: 'drawing';
}

/** A thing of a world that a mark keeps. */
export interface ChangeRow {
  /** Its world: its id in the registry and in `save.worlds`. */
  world: string;
  /** The key of its mark in that world (./marks.ts); with `prefix`, every mark whose key starts with it - one tile counting them. */
  key: string;
  prefix?: true;
  /**
   * Its look by the value of the mark (the first one is its silhouette); `'*'` - any value (a mark whose value is the
   * thing itself, as the scales' way «6:4+2»); a value not here is not shown.
   */
  looks: Readonly<Record<string, ChangeLook>>;
  /**
   * A flag of the world that tells the thing changed before its mark was kept (a save older than the mark): the tile is
   * shown with this value and no day.
   */
  flag?: { name: string; v: string };
  /**
   * No silhouette: the tile is on the page only once a mark is kept (the errands of the day - a thing she cannot begin,
   * a resident asks it after the world's final; a silhouette of it before would only stand there).
   */
  quiet?: true;
}

/**
 * The things that changed in the worlds, in the order of the page inside a world. Their captions: `chg_<key>_<value>`
 * (a prefix row's has `{n}`, how many). The episodes add their rows - the flower bed and the drawing of the fairies (Э4, Э5), the dance (Э8).
 */
export const CHANGES: readonly ChangeRow[] = [
  // the burrow by Mudrena's tree lit by the fireflies (PLAY-48); lit before its mark: the place of the forest's potion taken
  { world: 'forest', key: 'burrow', looks: { lit: { icon: '🏮', caption: 'chg_burrow_lit' } }, flag: { name: 'potion_forest', v: 'lit' } },
  // Imbir's sign (PLAY-46)
  { world: 'sweet', key: 'sign', looks: { star: { icon: '⭐', caption: 'chg_sign_star' }, heart: { icon: '❤️', caption: 'chg_sign_heart' } } },
  // the flower bed at the gazebo of the first world (PLAY-49, src/worlds/fairy/bed.ts): its value is the
  // number of its flowers, 1..9 (BED_MAX there); any other is damaged and not shown
  { world: 'fairy', key: 'flowerbed', looks: Object.fromEntries(Array.from({ length: 9 }, (_, k) => [String(k + 1), { icon: '🌸', caption: 'chg_flowerbed' }])) },
  // the drawing of the fairies found behind the waterfall, then its tree in the valley (PLAY-50, src/worlds/fairy/drawing.ts):
  // a tap on the tile opens the drawing, to look at it on the way
  { world: 'fairy', key: 'drawing', looks: { found: { icon: '🖼️', caption: 'chg_drawing_found', view: 'drawing' }, tree: { icon: '🌳', caption: 'chg_drawing_tree', view: 'drawing' } } },
  // the niche by the waterfall (PLAY-56, the first world's own module): the halves of the little key, then the niche open
  { world: 'fairy', key: 'niche', looks: { half1: { icon: '🗝️', caption: 'chg_niche_half' }, half2: { icon: '🗝️', caption: 'chg_niche_half' }, both: { icon: '🗝️', caption: 'chg_niche_both' }, open: { icon: '🗝️', caption: 'chg_niche_open' } } },
  // the wand of the fireflies (PLAY-57, the first world's own module): given at the tree of the drawing, then all three hidden signs shown
  { world: 'fairy', key: 'firefly', looks: { got: { icon: '💫', caption: 'chg_firefly_got' }, all: { icon: '💫', caption: 'chg_firefly_all' } } },
  // the three singing stones of the glade behind the waterfall, all three sung once (PLAY-62, src/worlds/fairy/stones-play.ts)
  { world: 'fairy', key: 'stones', looks: { sung: { icon: '🎵', caption: 'chg_stones_sung' } } },
  // the fifth butterfly of the first world: the caterpillar she put on a branch, its chrysalis, the butterfly out of it
  // (src/worlds/fairy/caterpillar-play.ts; its value `<branch>:<stage>`)
  { world: 'fairy', key: 'caterpillar', looks: {
    'pond:leaf': { icon: '🐛', caption: 'chg_caterpillar_pond' }, 'gazebo:leaf': { icon: '🐛', caption: 'chg_caterpillar_gazebo' },
    'pond:cocoon': { icon: '🌿', caption: 'chg_cocoon_pond' }, 'gazebo:cocoon': { icon: '🌿', caption: 'chg_cocoon_gazebo' },
    'pond:flown': { icon: '🦋', caption: 'chg_butterfly_flown' }, 'gazebo:flown': { icon: '🦋', caption: 'chg_butterfly_flown' },
  } },
  // the crown of the first world's story on a stump or ridden on antlers, then hide-and-seek by the stump (src/worlds/fairy/crown-play.ts)
  { world: 'fairy', key: 'crown', looks: { 'stump:played': { icon: '👑', caption: 'chg_crown_stump' }, 'horns:played': { icon: '👑', caption: 'chg_crown_horns' } } },
  // the round door in the castle's wall (src/worlds/fairy/castle-door.ts): opened by a task, then its lantern lit
  { world: 'fairy', key: 'castle_door', looks: { open: { icon: '🚪', caption: 'chg_castle_door_open' }, lit: { icon: '🏮', caption: 'chg_castle_door_lit' } } },
  // Zheleyka's dance on the cookie tiles by Imbir's house (PLAY-53, src/worlds/sweet/dance.ts): its value the order, «2-3-1»
  { world: 'sweet', key: 'dance', looks: Object.fromEntries(['1-2-3', '1-3-2', '2-1-3', '2-3-1', '3-1-2', '3-2-1'].map((v) => [v, { icon: '🧸', caption: 'chg_dance' }])) },
  // hide-and-seek with Imbir, found once at least (PLAY-52, src/worlds/sweet/hide-play.ts)
  { world: 'sweet', key: 'hide', looks: { played: { icon: '🙈', caption: 'chg_hide_played' } } },
  // Imbir's fence with the round windows she put in it after the case of the bites (src/worlds/sweet/fence-play.ts)
  { world: 'sweet', key: 'fence', looks: { '*': { icon: '🍪', caption: 'chg_fence' } } },
  // Pastila's figurine turned till its picture was whole, once at least (PLAY-62, src/worlds/sweet/figure-play.ts)
  { world: 'sweet', key: 'figure', looks: { matched: { icon: '🧩', caption: 'chg_figure_matched' } } },
  // Pantsyr's voyage at the captain's porthole, its value the order of the two acts she chose (src/worlds/sea/voyage-play.ts)
  { world: 'sea', key: 'voyage', looks: { 'light,bubbles': { icon: '🚢', caption: 'chg_voyage' }, 'bubbles,light': { icon: '🚢', caption: 'chg_voyage' } } },
  // hide-and-seek with the owlet in the squirrel grove, found once at least (PLAY-60, src/worlds/forest/owlet-play.ts)
  { world: 'forest', key: 'owlet_hide', looks: { played: { icon: '🦉', caption: 'chg_owlet_hide_played' } } },
  // Shustrik's accidental forest: the sprout she moved off his tracks, the saplings, his walk with the hedgehog among them
  // (src/worlds/forest/sprouts-play.ts; its value `<place>:<stage>`)
  { world: 'forest', key: 'sprouts', looks: Object.fromEntries((['brook', 'edge', 'ash'] as const).flatMap((p) => [
    [`${p}:moved`, { icon: '🌱', caption: `chg_sprout_${p}` }], [`${p}:saplings`, { icon: '🌳', caption: 'chg_saplings' }], [`${p}:toured`, { icon: '🌳', caption: 'chg_sprouts_tour' }],
  ])) },
  // the flag on the ledge by the pier shown to Veterok, his sail spread (PLAY-62, src/worlds/sky/ledge-play.ts)
  { world: 'sky', key: 'ledge', looks: { shown: { icon: '🚩', caption: 'chg_ledge_shown' } } },
  // Gromykhalo's first flight to the cloud she picked for him; he lives by the edge since (src/worlds/sky/flight-play.ts)
  { world: 'sky', key: 'flight', looks: { flown: { icon: '🐉', caption: 'chg_flight_flown' } } },
  // Chirika's own letter, the picture she chose for it in her bag since (src/worlds/sky/postcard-play.ts)
  { world: 'sky', key: 'postcard', looks: { sun: { icon: '✉️', caption: 'chg_postcard', art: 'sky-post-sun' }, flower: { icon: '✉️', caption: 'chg_postcard', art: 'sky-post-flower' }, heart: { icon: '✉️', caption: 'chg_postcard', art: 'sky-post-heart' } } },
  // Chirika's letters delivered by a picture, a mark an island (PLAY-51, src/worlds/sky/letter-rule.ts `letter_<island>`)
  { world: 'sky', key: 'letter_', prefix: true, looks: { delivered: { icon: '✉️', caption: 'chg_letter_delivered' } } },
  // the wings of each world 2-5, given by its resident for the world's potion and stars (src/game/world-wings.ts)
  { world: 'forest', key: 'wings', looks: { given: { icon: '🍃', caption: 'chg_wings_leaf' } } },
  { world: 'sea', key: 'wings', looks: { given: { icon: '🐠', caption: 'chg_wings_fin' } } },
  { world: 'sweet', key: 'wings', looks: { given: { icon: '🍯', caption: 'chg_wings_caramel' } } },
  { world: 'sky', key: 'wings', looks: { given: { icon: '☁️', caption: 'chg_wings_cloud' } } },
  // Shustriachka's acorn planted in the reserve's steppe and its stages by the days, the last one with its shade
  // (src/worlds/reserve/sapling.ts; its value `<stage>:<ask|ok>`)
  { world: 'reserve', key: 'sapling', looks: Object.fromEntries(([1, 2, 3] as const).flatMap((n) => (['ask', 'ok'] as const).map((q) =>
    [`${n}:${q}`, { icon: n === 3 ? '🌳' : '🌱', caption: (['chg_sapling_acorn', 'chg_sapling_young', 'chg_sapling_shade'] as const)[n - 1] }]))) },
  // the trail camera in the reserve's yard, set in a land of her choosing (src/worlds/reserve/camera.ts; `<land>:<phase>`)
  { world: 'reserve', key: 'camera', looks: { '*': { icon: '📷', caption: 'chg_camera' } } },
  // the errands of the day done for the residents after a world's finale, a mark an errand (src/game/errand-rule.ts `errand_<id>`)
  { world: 'fairy', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  { world: 'forest', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  { world: 'sea', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  { world: 'sweet', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  { world: 'sky', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  { world: 'reserve', key: 'errand_', prefix: true, quiet: true, looks: { done: { icon: '🤝', caption: 'chg_errand_done' } } },
  // the Great Tree in bloom: all five artifacts back, the final chapter played (WORLD-06, ./bloom.ts); the hub is on no
  // place of the shelf, so its row comes after the worlds'
  { world: 'hub', key: 'tree', looks: { bloomed: { icon: '🌸', caption: 'chg_tree_bloomed' } } },
];

/** A tile of the page: a thing changed (`got`) or its silhouette. */
export interface Change {
  world: string;
  key: string;
  icon: string;
  caption: Key;
  /** The name of its picture in the bank (shown in place of `icon` when the build has it). */
  art: string;
  /** How many (a prefix row: its marks; else 1); 0 - a silhouette. */
  n: number;
  got: boolean;
  /** The day of its mark (the latest of a prefix row's), null - none (a silhouette, or known by the world's flag only). */
  day: string | null;
  /** Its mark's day is today. */
  fresh: boolean;
  /** The picture a tap opens (a thing changed only). */
  view?: 'drawing';
}

/** The stored progress of a world, read without creating it (opening the book changes nothing). */
const stored = (save: Pick<Save, 'worlds'>, id: string): Partial<WorldState> | null => {
  const w = (save.worlds as Record<string, unknown>)[id];
  return typeof w === 'object' && w !== null ? w as Partial<WorldState> : null;
};

/** The name of a look's picture in the bank: its own, else by its caption. */
export const artOfLook = (look: ChangeLook): string => look.art ?? `book-chg-${look.caption.replace(/^chg_/, '')}`;

/** The look of a row for a value: its own, else the row's look of any value; undefined - not shown. */
const lookOf = (row: ChangeRow, v: string): ChangeLook | undefined => (Object.hasOwn(row.looks, v) ? row.looks[v] : row.looks['*']);

/** The tile of one row in a world's stored progress. */
function tileOf(row: ChangeRow, ws: Partial<WorldState>, today: string): Change {
  const looks = Object.keys(row.looks), first = row.looks[looks[0]];
  const tile = (v: string | null, n: number, day: string | null): Change => {
    const look = v === null ? first : lookOf(row, v)!;
    const tile: Change = { world: row.world, key: row.key, icon: look.icon, caption: look.caption, art: artOfLook(look), n, got: n > 0, day, fresh: day !== null && day === today };
    if (n > 0 && look.view) tile.view = look.view;
    return tile;
  };
  if (row.prefix) {
    const marks = Object.entries(marksOf(ws)).filter(([k, m]) => k.startsWith(row.key) && k !== row.key && lookOf(row, m.v) !== undefined);
    if (!marks.length) return tile(null, 0, null);
    const last = marks.reduce((a, b) => (b[1].day > a[1].day ? b : a));
    return tile(last[1].v, marks.length, last[1].day);
  }
  const m = markOf(ws, row.key);
  if (m && lookOf(row, m.v)) return tile(m.v, 1, m.day);
  if (!m && row.flag && ws.flags?.[row.flag.name] === true && lookOf(row, row.flag.v)) return tile(row.flag.v, 1, null);
  return tile(null, 0, null);
}

/**
 * The tiles of the page: a row a world she has been to (`save.worlds[world]` there), by the order of the worlds `order`
 * (the shelf's), inside a world by the list's. Empty - the page has nothing to show and its button is not there: so
 * until one thing is changed (the lead's decision of 2026-12-04 - a page of silhouettes only means nothing to a child
 * who has just begun); from then on the silhouettes of the worlds she has been to are shown with it.
 */
export function changesOf(save: Pick<Save, 'worlds'>, today: string, order: readonly string[], list: readonly ChangeRow[] = CHANGES): Change[] {
  const at = (w: string) => { const i = order.indexOf(w); return i < 0 ? order.length : i; };
  const tiles = list.map((row, i) => ({ row, i })).filter(({ row }) => stored(save, row.world) !== null)
    .sort((a, b) => at(a.row.world) - at(b.row.world) || a.i - b.i)
    .map(({ row }) => ({ row, tile: tileOf(row, stored(save, row.world)!, today) }))
    .filter(({ row, tile }) => !row.quiet || tile.got)
    .map(({ tile }) => tile);
  return tiles.some((c) => c.got) ? tiles : [];
}

/** How many things changed: a prefix row counts each of its marks. */
export const changedCount = (tiles: readonly Change[]) => tiles.reduce((n, c) => n + c.n, 0);
