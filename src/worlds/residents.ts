/**
 * The residents of the worlds 2-5 as data (WORLD-06, the final chapter at the Tree: they all come to the hub): the shape
 * each has in the grey build (its figure: height, girth, colour, the mark of its kind) and the model it is drawn with in
 * its world (its file and height in metres, the colours it is tinted, how high it floats). One table for both: the world
 * builds its characters from it (src/worlds/<id>/index.ts), and the hub, which is part of the installation, draws them
 * at the chapter - from their worlds' files in the cache, or as their figures where a file is not there
 * (src/worlds/hub/final.ts). Data only: no three.js, no code of a world, so the hub takes it without taking a world's
 * code into the core.
 */

/** The shape of a character in the grey build: its height, its girth, its colour, the mark of its kind on its top. */
export interface Figure {
  readonly h: number; readonly r: number; readonly color: string;
  /** A ball of this colour on its top (a cap, a crown, a light). */
  readonly top?: string;
  /** A cone of this colour on its top (the forest's gnome). */
  readonly hat?: string;
  /** m it floats over the ground (the sea's dragon over the corals, its little fish up in the dark). */
  readonly lift?: number;
}

/** The model a character is drawn with: its file (models/<path>.glb) and its height in metres. */
export interface ResidentModel { readonly path: string; readonly h: number }

/**
 * The forest (docs/worlds/world-2.md «Размеры», the customer's word of 2026-11-24): against the heroine's 1.53 m the gnome a
 * head lower than her, through his own door (1.38 m); the owl clearly bigger than her owlet (0.55 m); the squirrel a little
 * over the cat (0.75 m), the hedgehog lower and longer - both seen from the game's camera. The Ash is its tree: no figure.
 */
export const FOREST_FIGURES: Readonly<Record<string, Figure>> = {
  borovik: { h: 1.1, r: 0.3, color: '#8a6a4a', hat: '#d8443a' },
  mudrena: { h: 1.0, r: 0.43, color: '#9a8466' },
  shustrik: { h: 0.8, r: 0.28, color: '#e07a2c' },
  yasen: { h: 0, r: 0, color: '#000' },
  kolyuchka: { h: 0.65, r: 0.36, color: '#6a5442' },
};
/**
 * The forest's models (the customer's decision 2026-11-21: Meshy instead of the simple shapes; CREDITS.md), the world's own
 * files (models/forest/): one per character at its figure's height, and Tropka, who stands by without a chain of his own.
 */
export const FOREST_MODELS: Readonly<Record<string, number>> = { ...Object.fromEntries(['borovik', 'mudrena', 'shustrik', 'kolyuchka'].map((id) => [id, FOREST_FIGURES[id].h])), tropka: 1.0 };

/** The sea: each one's height (as it floats or stands), its colour, a mark of its kind. */
export const SEA_FIGURES: Readonly<Record<string, Figure>> = {
  khvylia: { h: 1.9, r: 0.32, color: '#7fb8d8', top: '#f0c75a' },    // a mermaid: tall, her crown
  bulk: { h: 0.9, r: 0.35, color: '#3fc2b0', lift: 0.6 },             // a sea dragon floating over the corals
  pantsyr: { h: 0.7, r: 0.6, color: '#6f9a6a' },                     // a turtle: low and wide
  kleshnya: { h: 0.55, r: 0.45, color: '#8a6fd0' },                  // a crab, violet like his model (tools/looks/residents.mjs)
  iskorka: { h: 0.35, r: 0.18, color: '#f2a640', lift: 1.0, top: '#fff6a0' },  // a little fish with its light
};
// m, the height of each model of the sea beside her 1.53 (the customer's word of 2026-11-24 on the proportions: Bulk her
// height, a big friendly dragon; Pantsyr up to her chest; Kleshnya over the plain crabs; Iskorka small, a little more seen)
export const SEA_MODELS: Readonly<Record<string, number>> = { khvylia: 1.9, bulk: 1.6, pantsyr: 0.9, kleshnya: 1.05, iskorka: 0.6 };

/** The Sweet Land: each one's height (the customer's, by the heroine's 1.53 m, 2026-11-24) - its model's too - its colour, its top. */
export const SWEET_FIGURES: Readonly<Record<string, Figure>> = {
  pastila: { h: 1.7, r: 0.3, color: '#f7a8c8', top: '#ffffff' },       // the fairy confectioner: her white cap
  imbir: { h: 1.1, r: 0.3, color: '#b8763c', top: '#fffaf2' },         // the gingerbread man: his icing
  tyanuchka: { h: 1.85, r: 0.5, color: '#6fd06a', top: '#ffd84a' },     // the marmalade strongman: wide, green and yellow
  kakao: { h: 1.75, r: 0.32, color: '#6b4226', top: '#f5e6c8' },       // the old miller: chocolate, his flour-white hat
  polosatik: { h: 1.0, r: 0.18, color: '#e8364f', top: '#fffaf2' },    // the little candy-cane watchman
};

/** The Sky Islands: each one's height, girth, colour and the mark on its top. */
export const SKY_FIGURES: Readonly<Record<string, Figure>> = {
  lazur: { h: 1.7, r: 0.3, color: '#8cc4ea', top: '#8a5a3a' },          // the cloud fairy: a sky-blue dress, chestnut curls
  gromykhalo: { h: 3.2, r: 1.1, color: '#5fae4a', top: '#ffd166' },     // the big good dragon, green and gold
  mertsal: { h: 1.75, r: 0.32, color: '#2f7f78', top: '#ffe27a' },      // the old stargazer: a sea-green mantle, a golden star
  veterok: { h: 1.35, r: 0.26, color: '#3c7fd0', top: '#e8483c' },      // the ship's boy: blue jacket, red cap
  chirika: { h: 0.85, r: 0.22, color: '#2f3f6a', top: '#c8502a' },       // the swallow-postwoman, bigger than the birds
};
/**
 * The Sky Islands' models (src/worlds/sky/index.ts): the world's own files (models/sky/) by their height in metres -
 * their figures'; Chirika is the first world's bird (models/creatures/), bigger (0.85 m, the lead's decision of 2026-11-25).
 */
export const SKY_MODELS: Readonly<Record<string, ResidentModel>> = {
  lazur: { path: 'sky/lazur', h: 1.7 }, gromykhalo: { path: 'sky/gromykhalo', h: 3.2 }, mertsal: { path: 'sky/mertsal', h: 1.75 },
  veterok: { path: 'sky/veterok', h: 1.35 }, chirika: { path: 'creatures/bird', h: 0.85 },
};
/**
 * Gromykhalo's colours by the materials of Dragon Evolved: its body green, its belly and wings' skin gold; its horns and
 * fangs cream (the residents' looks of 2026-12-10, tools/looks/residents.mjs: grey horns and fangs read «a goblin»).
 */
export const GROMYKHALO_COLOURS: Readonly<Record<string, string>> = { Dragon_Main: '#5fae4a', Dragon_Secondary: '#e8c35a', Dragon_Horn: '#f6e7c1' };
/**
 * Chirika's colours by the bird's materials: a swallow's dark blue back and crest, her face and belly light (the review
 * of the residents' looks, 2026-12-10: the orange crest made her a cockatiel).
 */
export const CHIRIKA_COLOURS: Readonly<Record<string, string>> = { C_4488aa: '#2f3f6a', C_55aa00: '#26355c', C_cccccc: '#f6f1e8' };
/** Her swallow's marks (src/game/bird-marks.ts), in the bird model's metres: a rust throat under the beak, a forked tail, a short dark beak. */
export const CHIRIKA_MARKS = {
  throat: { at: [-0.22, 0.3, 0.25], r: 0.085, colour: '#c8502a' },
  tail: { at: [-0.17, 0.09, -0.32], len: 0.3, spread: 0.4, colour: '#2f3f6a' },
  // a swallow's beak, short, small and dark, in place of the bird's beige hook
  beak: { hide: 'C_bb6633', at: [-0.225, 0.39, 0.29], len: 0.1, r: 0.034, colour: '#2b2233' },
} as const;
