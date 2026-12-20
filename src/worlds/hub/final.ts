/**
 * The final chapter at the Great Tree (WORLD-06; the plan the customer agreed on 2026-12-05): once all five artifacts are
 * back, the first entry into the hub plays it once - the light of the Star of Time comes to the fifth nest, the residents
 * of the five worlds come out of their arches and stand round the Tree, the Tree blooms, each world says its thanks, and
 * they go home through their arches. Then the game goes on freely; the Tree stays in bloom (src/game/bloom.ts).
 *
 * Here what the chapter is made of, pure (a test reads it in Node): who comes, from which arch, drawn with which model or
 * figure; where each stands; when the chapter is due; its times. The hub plays it (./final-play.ts).
 */
import type { Regalia } from '../../game/regalia';
import type { BirdMarks } from '../../game/bird-marks';
import type { Save } from '../../core/save';
import { artifactCount } from '../../game/artifacts';
import { bloomed } from '../../game/bloom';
import {
  CHIRIKA_COLOURS, CHIRIKA_MARKS, FOREST_FIGURES, FOREST_MODELS, GROMYKHALO_COLOURS, SEA_FIGURES, SEA_MODELS, SKY_FIGURES, SKY_MODELS, SWEET_FIGURES,
  type Figure,
} from '../residents';
import { CAULDRON } from './cauldron-look';
import { BOARD } from './board-look';
import { bedAt } from './garden-look';
import { GARDEN_BEDS } from '../../game/garden';
import { PORTALS, RESERVE_WAY, TREE, WICKET } from './layout';
import { STUMP, stumpAt } from './tree-look';

/** How a resident is drawn: a model of the game's files (its path and height), or the first world's queen (a grown-up of the heroine's kind). */
export type ResidentLook =
  | { readonly kind: 'model'; readonly path: string; readonly h: number; readonly smooth?: boolean; readonly tint?: Readonly<Record<string, string>>;
      /** A node of the model not shown (what the resident no longer holds) and regalia on its bones (head bone 'Head'). */
      readonly hide?: string; readonly regalia?: Regalia;
      /** A bird's marks of its kind (src/game/bird-marks.ts). */
      readonly marks?: BirdMarks }
  | { readonly kind: 'adult'; readonly dress: string; readonly trim?: string; readonly hair: string; readonly h: number; readonly head: number; readonly regalia?: Regalia };

/** One who comes to the Tree: its world (and that world's place on the shelf: its arch), its id and emoji, its look and figure. */
export interface Resident {
  readonly world: string; readonly shelf: number; readonly id: string; readonly emoji: string;
  readonly look: ResidentLook;
  /** Its figure where its model is not to be had (a world's file not in the cache with no network). */
  readonly figure: Figure;
  /** Its world's first, who says the world's thanks (`thanks`: the key of the line). */
  readonly thanks?: string;
}

const model = (path: string, h: number, o: { smooth?: boolean; tint?: Readonly<Record<string, string>>; hide?: string; regalia?: Regalia; marks?: BirdMarks } = {}): ResidentLook => ({ kind: 'model', path, h, ...o });

/**
 * The residents in the order of the shelf, five a world, the first of each the one who says its thanks: the queen,
 * Mudrena, Bulk, Tyanuchka, Lazur (the plan had Khvylia and Pastila: with Lazur, three of the five in one voice - four
 * voices, no two in a row the same, the lead's decision of 2026-12-05). The forest's Ash is its tree: Tropka, the other gnome, comes in its stead. The
 * first world's are the core's models (as src/worlds/fairy/load.ts loads them), always there; Chirika is the core's bird.
 */
export const RESIDENTS: readonly Resident[] = [
  { world: 'fairy', shelf: 0, id: 'queen', emoji: '👑', look: { kind: 'adult', dress: '#b58cff', trim: '#e0b040', hair: '#f5d16b', h: 1.72, head: 1.1, regalia: { mantle: '#6b46b8', hem: '#ffd24a', hair: '#f5d16b', crown: 0.8, gem: '#e0508a', crownLift: 0.17 } }, figure: { h: 1.72, r: 0.3, color: '#b58cff', top: '#f5d16b' }, thanks: 'hub_queen_thanks' },
  { world: 'fairy', shelf: 0, id: 'unicorn', emoji: '🦄', look: model('animals_pack/Horse_White', 2.0, { smooth: true }), figure: { h: 2.0, r: 0.45, color: '#ffffff' } },
  { world: 'fairy', shelf: 0, id: 'fox', emoji: '🦊', look: model('animals_pack/Fox', 0.8, { smooth: true }), figure: { h: 0.8, r: 0.3, color: '#ff9a5c' } },
  { world: 'fairy', shelf: 0, id: 'mushking', emoji: '🍄', look: model('extra/mushking', 1.25, { smooth: true, tint: { MushroomKing_Main: '#f5e3c8', MushroomKing_Secondary: '#a8643c', Orc_Main: '#ffe2c4', Eye_White: '#ffffff' }, hide: 'Mushroom', regalia: { hem: '#ffd24a', crown: 1.3, gem: '#e0508a', crownLift: 0.45 } }), figure: { h: 1.25, r: 0.35, color: '#f5e3c8', hat: '#a8643c' } },
  { world: 'fairy', shelf: 0, id: 'deer', emoji: '🦌', look: model('animals_pack/Deer', 1.55, { smooth: true }), figure: { h: 1.55, r: 0.4, color: '#b07a4a' } },
  { world: 'forest', shelf: 1, id: 'mudrena', emoji: '🦉', look: model('forest/mudrena', FOREST_MODELS.mudrena), figure: FOREST_FIGURES.mudrena, thanks: 'hub_mudrena_thanks' },
  { world: 'forest', shelf: 1, id: 'borovik', emoji: '🍄', look: model('forest/borovik', FOREST_MODELS.borovik), figure: FOREST_FIGURES.borovik },
  { world: 'forest', shelf: 1, id: 'shustrik', emoji: '🐿️', look: model('forest/shustrik', FOREST_MODELS.shustrik), figure: FOREST_FIGURES.shustrik },
  { world: 'forest', shelf: 1, id: 'kolyuchka', emoji: '🦔', look: model('forest/kolyuchka', FOREST_MODELS.kolyuchka), figure: FOREST_FIGURES.kolyuchka },
  { world: 'forest', shelf: 1, id: 'tropka', emoji: '🍄', look: model('forest/tropka', FOREST_MODELS.tropka), figure: { h: 1.0, r: 0.3, color: '#8a6a4a', hat: '#e0a030' } },
  { world: 'sea', shelf: 2, id: 'bulk', emoji: '🐉', look: model('sea/bulk', SEA_MODELS.bulk), figure: SEA_FIGURES.bulk, thanks: 'hub_bulk_thanks' },
  { world: 'sea', shelf: 2, id: 'khvylia', emoji: '🧜‍♀️', look: model('sea/khvylia', SEA_MODELS.khvylia), figure: SEA_FIGURES.khvylia },
  { world: 'sea', shelf: 2, id: 'pantsyr', emoji: '🐢', look: model('sea/pantsyr', SEA_MODELS.pantsyr), figure: SEA_FIGURES.pantsyr },
  { world: 'sea', shelf: 2, id: 'kleshnya', emoji: '🦀', look: model('sea/kleshnya', SEA_MODELS.kleshnya), figure: SEA_FIGURES.kleshnya },
  { world: 'sea', shelf: 2, id: 'iskorka', emoji: '🐟', look: model('sea/iskorka', SEA_MODELS.iskorka), figure: SEA_FIGURES.iskorka },
  { world: 'sweet', shelf: 3, id: 'tyanuchka', emoji: '🍬', look: model('sweet/tyanuchka', SWEET_FIGURES.tyanuchka.h), figure: SWEET_FIGURES.tyanuchka, thanks: 'hub_tyanuchka_thanks' },
  { world: 'sweet', shelf: 3, id: 'imbir', emoji: '🍪', look: model('sweet/imbir', SWEET_FIGURES.imbir.h), figure: SWEET_FIGURES.imbir },
  { world: 'sweet', shelf: 3, id: 'pastila', emoji: '🧁', look: model('sweet/pastila', SWEET_FIGURES.pastila.h), figure: SWEET_FIGURES.pastila },
  { world: 'sweet', shelf: 3, id: 'kakao', emoji: '🍫', look: model('sweet/kakao', SWEET_FIGURES.kakao.h), figure: SWEET_FIGURES.kakao },
  { world: 'sweet', shelf: 3, id: 'polosatik', emoji: '🍭', look: model('sweet/polosatik', SWEET_FIGURES.polosatik.h), figure: SWEET_FIGURES.polosatik },
  { world: 'sky', shelf: 4, id: 'lazur', emoji: '☁️', look: model(SKY_MODELS.lazur.path, SKY_MODELS.lazur.h), figure: SKY_FIGURES.lazur, thanks: 'hub_lazur_thanks' },
  { world: 'sky', shelf: 4, id: 'gromykhalo', emoji: '🐉', look: model(SKY_MODELS.gromykhalo.path, SKY_MODELS.gromykhalo.h, { tint: GROMYKHALO_COLOURS }), figure: SKY_FIGURES.gromykhalo },
  { world: 'sky', shelf: 4, id: 'mertsal', emoji: '🔭', look: model(SKY_MODELS.mertsal.path, SKY_MODELS.mertsal.h), figure: SKY_FIGURES.mertsal },
  { world: 'sky', shelf: 4, id: 'veterok', emoji: '🧭', look: model(SKY_MODELS.veterok.path, SKY_MODELS.veterok.h), figure: SKY_FIGURES.veterok },
  { world: 'sky', shelf: 4, id: 'chirika', emoji: '🐦', look: model(SKY_MODELS.chirika.path, SKY_MODELS.chirika.h, { tint: CHIRIKA_COLOURS, marks: CHIRIKA_MARKS }), figure: SKY_FIGURES.chirika },
];

/** Whether a resident's model is a file of its world (downloaded with it) rather than the core's: the first world's and the bird are the core's. */
export const ownFile = (r: Resident): boolean => r.look.kind === 'model' && r.world !== 'fairy' && !r.look.path.startsWith('creatures/');

/** The chapter is due: all five artifacts back, the Tree not in bloom yet (src/game/bloom.ts). */
export const chapterDue = (save: Save): boolean => artifactCount(save) >= 5 && !bloomed(save);

/**
 * m from the trunk's axis and rad from its arch's side: where the five of a world stand, facing the Tree. Its first (who
 * speaks) a little farther out on the line of its arch; the others in pairs either side of it, clear of the arch's way
 * in where she stands (6.5 m from the middle) - and the big ones (the dragon, the unicorn) at the ends, where there is
 * room. Farther out by the arches where the glade has its things by the roots: the cauldron and the board on the first
 * world's side, the garden's row between the sea's arch and the Sweet Land's.
 */
const RING = { first: 10.8, pair: [0.3, 0.52] as const, near: 9.3, far: 10.6, farOn: ['fairy', 'sea', 'sweet'] } as const;

/** Where resident `i` of RESIDENTS stands for the chapter (the map's metres) and the way it faces (to the Tree). */
export function placeOf(i: number): { x: number; z: number; facing: number } {
  const r = RESIDENTS[i], k = i - RESIDENTS.findIndex((o) => o.world === r.world);
  const arch = PORTALS[r.shelf].facing;
  const side = k === 0 ? 0 : (k % 2 === 1 ? -1 : 1) * RING.pair[k <= 2 ? 0 : 1];
  const d = k === 0 ? RING.first : (RING.farOn as readonly string[]).includes(r.world) ? RING.far : RING.near;
  const a = arch + side;
  const x = TREE.x + Math.sin(a) * d, z = TREE.z + Math.cos(a) * d;
  return { x, z, facing: Math.atan2(TREE.x - x, TREE.z - z) };
}

/** Where a resident comes out and goes back in: the middle of its world's arch. */
export function archOf(shelf: number): { x: number; z: number } {
  const p = PORTALS[shelf];
  return { x: p.x, z: p.z };
}

/** The things on the glade the residents keep clear of (the map's metres, their radii): the cauldron, the board, the beds, the stump with its ring. */
export function glade(): { what: string; x: number; z: number; r: number }[] {
  const s = stumpAt();
  return [
    { what: 'the cauldron', x: CAULDRON.x, z: CAULDRON.z, r: CAULDRON.r },
    { what: 'the board', x: BOARD.x, z: BOARD.z, r: BOARD.r },
    { what: 'the stump', x: s.x, z: s.z, r: STUMP.ring + 0.3 },
    { what: 'the wicket of the glade', x: WICKET.x, z: WICKET.z, r: 1.6 },
    { what: 'the wicket of the reserve', x: RESERVE_WAY.x, z: RESERVE_WAY.z, r: 1.6 },
    ...GARDEN_BEDS.map((b, i) => ({ what: `the bed of ${b.world}`, ...bedAt(i), r: 0.7 })),
  ];
}

/**
 * s of game time: the light of the Star flying to its nest; between two worlds coming out; one resident's walk from its
 * arch to its place; between two of one world; the Tree blooming; the walk home.
 */
export const TIMES = { light: 2, world: 1.4, walk: 1.8, next: 0.2, bloom: 3, home: 1.8 } as const;
