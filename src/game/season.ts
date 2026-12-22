import type { Save } from '../core/save';

/**
 * The seasons of the worlds (WORLD-31, docs/worlds/seasons.md; the customer's «да, начинай с времён года» and «решения по
 * совету принимаются», 2026-12-11). Before the amulet of the year every world goes by the device's calendar - the
 * meteorological seasons of Ukraine: December to February the winter, March to May the spring, June to August the
 * summer, September to November the autumn. Summer is the look every world always had.
 *
 * A world shows a season only once it is made for it (`READY`): before, it stays in its summer. The season of a world is
 * taken as it is entered and does not change inside it (`enterSeason`, src/game/travel.ts): its look is built once.
 * Nothing is stored but the parent's choice (`save.season`: 'summer' - always the summer).
 *
 * Under ?debug it is the summer (`seasonState.pinned`): the walkthrough's pictures stay as they were;
 * `__game.season.set(season)` shows another (kept through a reload, src/game/debug.ts). A request of a season is asked
 * under ?debug only after such a set (`seasonAsked`).
 */
export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export const SEASONS: readonly Season[] = ['winter', 'spring', 'summer', 'autumn'];

/** The season of a month (0 - January), the meteorological seasons of Ukraine. */
export function seasonOfMonth(month: number): Season {
  const m = ((month % 12) + 12) % 12;
  return m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m <= 7 ? 'summer' : 'autumn';
}

/**
 * The seasons each place is made for, besides its summer (the steps of docs/worlds/seasons.md, one by one). A season not
 * listed is shown as the summer - the stone of the amulet for it stays dark (a later step).
 */
export const READY: Readonly<Record<string, readonly Season[]>> = { fairy: ['winter', 'spring', 'autumn'], hub: ['winter'], sweet: ['winter', 'spring', 'autumn'], sea: ['winter', 'spring', 'autumn'], forest: ['winter', 'spring', 'autumn'], sky: ['winter', 'spring', 'autumn'] };

/** The season the walkthrough set under ?debug (sessionStorage: it lasts through a reload of the page). */
export const SEASON_KEY = 'amw-season';
const isSeason = (v: unknown): v is Season => typeof v === 'string' && (SEASONS as readonly string[]).includes(v);
function debugSeason(): Season | null {
  try {
    if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('debug')) return null;
    const s = sessionStorage.getItem(SEASON_KEY);
    return isSeason(s) ? s : 'summer';
  } catch { return null; }
}
function debugSet(): boolean {
  try { return isSeason(sessionStorage.getItem(SEASON_KEY)); } catch { return false; }
}
/**
 * The season pinned under ?debug: the summer, or the one the walkthrough set (`__game.season.set`); `set` - the walkthrough
 * set it (the summer of ?debug by itself is not set).
 */
export const seasonState: { pinned: Season | null; set: boolean; calendar: Season | null } = (() => {
  const pinned = debugSeason();
  return { pinned, set: pinned !== null && debugSet(), calendar: null };
})();

/**
 * Whether a resident asks the request of a season (src/game/dialogue.ts `SeasonAsk.on`, with its season and the pack):
 * always in the game; under ?debug only once the walkthrough set the season (`__game.season.set`), even the summer - the
 * summer of ?debug by itself must not raise a summer's request in every piece after a finished chain.
 */
export const seasonAsked = (): boolean => seasonState.pinned === null || seasonState.set;

/** The season of the calendar now, as the parent lets it: 'summer' always when they chose «Завжди літо». */
export function realSeason(save: Pick<Save, 'season'>, now: Date = new Date()): Season {
  if (seasonState.pinned) return seasonState.pinned;
  if (save.season === 'summer') return 'summer';
  // (`calendar`: the walkthrough's device calendar under ?debug, `__game.season.calendar` - the parent's choice then counts)
  return seasonState.calendar ?? seasonOfMonth(now.getMonth());
}

/**
 * The season a place shows: the one chosen at its arch with the amulet (`chosen`, ./amulet.ts - a season it is made for),
 * else the real one when it is made for it, else its summer.
 */
export function placeSeason(place: string, save: Pick<Save, 'season'>, now: Date = new Date(), chosen: Season | null = null): Season {
  const s = chosen ?? realSeason(save, now);
  return s === 'summer' || READY[place]?.includes(s) ? s : 'summer';
}

/** How much snow the shaders lay (0 or 1): the winter of the world entered (src/game/snow.ts). */
export const uSnow = { value: 0 };

/**
 * The season of the world entered for the shaders of its things (src/game/snow.ts): 0 its summer (nothing changes), 1 the
 * winter (snow), 2 the spring (blossom on the crowns), 3 the autumn (the leaves yellow and red), 4 the summer of a place
 * made for it (`SUMMER_LOOK`: the leaves a deeper green).
 */
export const uSeason = { value: 0 };
const SEASON_CODE: Readonly<Record<Season, number>> = { summer: 0, winter: 1, spring: 2, autumn: 3 };
/**
 * The places whose summer has a look of its own (the customer 2026-12-12: «да, добавляем летние детали после весны и
 * осени - можно менять лето»): their leaves take the summer's deeper green (`uSeason` 4, src/game/snow.ts). Every other
 * place keeps the summer it always had (0).
 */
export const SUMMER_LOOK: ReadonlySet<string> = new Set(['fairy', 'hub', 'glade', 'forest']);
const SUMMER_OWN = 4;
/** The place entered shows a summer of its own (`SUMMER_LOOK`): its leaves are of the summer (in a season it is not made for too). */
export const ownSummer = () => season.now === 'summer' && SUMMER_LOOK.has(season.place);
/**
 * ...and it is the summer indeed (`season.real`): its things of the summer are laid. A place shows its summer in a season
 * it is not made for (`READY`), but sunflowers in the spring would be untrue (the lead 2026-12-12).
 */
export const summerThings = () => ownSummer() && season.real === 'summer';

/**
 * The colour of the snow (linear, under the bloom's threshold - src/game/snow.ts) of a place whose snow is not the white
 * of every other: one line a place, its world's own (a request of the Sweet Land: a powder of sugar, a touch colder than
 * the white). A place not listed takes `SNOW_WHITE`.
 */
export const SNOW_WHITE: readonly [number, number, number] = [0.66, 0.7, 0.78];
export const SNOW_TINT: Readonly<Record<string, readonly [number, number, number]>> = {
  sweet: [0.62, 0.58, 0.68],     // powdered sugar: warmer than the snow and darker - the pastel land under it must not go white
  sky: [0.5, 0.52, 0.72],      // the Sky Islands: colder and darker than their white clouds, a lilac-blue - the islands read among them
};
/** The snow's colour of the world entered (a vec3 of the shaders; its array is changed in place, never replaced). */
export const uSnowTint = { value: [...SNOW_WHITE] as number[] };

/**
 * What the snow's colour (the place's, above) is multiplied by in the evening, the morning and the night (src/game/daytime.ts
 * calls `snowByHour` each frame): the warm light of the sunset on a white snow made it a brown sand, so the snow's own colour
 * leans cold - a pink-lilac under the orange light, a blue under the night's. Only the snow: the light and the other seasons
 * are as they were. The product stays under the bloom's threshold: no channel above 1.
 */
export const SNOW_DUSK: readonly [number, number, number] = [0.78, 0.9, 1.15];
export const SNOW_DAWN: readonly [number, number, number] = [0.92, 0.96, 1.08];
export const SNOW_NIGHT: readonly [number, number, number] = [0.9, 0.98, 1.1];
/**
 * The cold fill the snow gets besides (an emissive share, only where snow lies, src/game/snow.ts): the colour could not be
 * turned enough - an orange light takes the blue out of any white. Its share at the full evening, morning and night.
 */
export const SNOW_FILL_DUSK: readonly [number, number, number] = [0.42, 0.42, 0.7];
export const SNOW_FILL_DAWN: readonly [number, number, number] = [0.12, 0.11, 0.18];
export const SNOW_FILL_NIGHT: readonly [number, number, number] = [0.05, 0.08, 0.15];
export const uSnowFill = { value: [0, 0, 0] as number[] };
/**
 * The brightest a lit snow with a fill may be (linear luminance), under the bloom's threshold (src/core/renderer.ts, 0.9):
 * the fill of the evening on top of the light took the whole of a meadow over it, and at q2 the winter evening of the hub
 * and of the forest was 60 % and 18 % white (2026-12-22).
 */
export const SNOW_BLOOM_CAP = 0.86;
/**
 * The declarations of the fill for a shader - the snow of the things (./snow.ts) and the ground's (./cloud-shade.ts) may
 * both patch one material, so they are declared once: the fill, the tier (`uSnowTier`, the game's `uTier`) and
 * `snowUnderBloom` - the light of a fragment that is `w` snow, scaled down (its hue kept) to SNOW_BLOOM_CAP. Only where
 * there is a bloom (q2) and a fill: noon, q1 and q0 are as they were.
 */
export const SNOW_FILL_GLSL = `#ifndef SNOW_FILL_UNIFORM
#define SNOW_FILL_UNIFORM
uniform vec3 uSnowFill;
uniform float uSnowTier;
vec3 snowUnderBloom(vec3 light, float w) {
  float lum = dot(light, vec3(0.2126, 0.7152, 0.0722));
  float k = step(1.5, uSnowTier) * smoothstep(0.0, 0.1, uSnowFill.b) * w;
  return light * mix(1.0, min(1.0, ${SNOW_BLOOM_CAP} / max(lum, 0.001)), k);
}
#endif
`;
/** The snow's colour of the place `place` at the evening `dusk`, the morning `dawn` and the night `night` (each 0..1), into `out`. */
export function snowByHour(place: string, dusk: number, dawn: number, night: number, out: number[] = uSnowTint.value): number[] {
  const base = SNOW_TINT[place] ?? SNOW_WHITE;
  for (let i = 0; i < 3; i++) {
    const k = 1 + (SNOW_DUSK[i] - 1) * dusk + (SNOW_DAWN[i] - 1) * dawn + (SNOW_NIGHT[i] - 1) * night;
    out[i] = Math.min(1, base[i] * k);
    uSnowFill.value[i] = SNOW_FILL_DUSK[i] * dusk + SNOW_FILL_DAWN[i] * dawn + SNOW_FILL_NIGHT[i] * night;
  }
  return out;
}

/** The season of the world being built and played. */
export const season: { now: Season; place: string; real: Season; chosen: Season | null } = { now: 'summer', place: '', real: 'summer', chosen: null };

/** The world `place` is entered: its season is taken now and kept until the next world. */
export function enterSeason(place: string, save: Pick<Save, 'season'>, now: Date = new Date(), chosen: Season | null = null): Season {
  season.now = placeSeason(place, save, now, chosen);
  season.place = place;
  season.real = chosen ?? realSeason(save, now);
  season.chosen = chosen;
  uSnow.value = season.now === 'winter' ? 1 : 0;
  uSeason.value = season.now === 'summer' && SUMMER_LOOK.has(place) ? SUMMER_OWN : SEASON_CODE[season.now];
  const tint = SNOW_TINT[place] ?? SNOW_WHITE;
  for (let i = 0; i < 3; i++) uSnowTint.value[i] = tint[i];
  return season.now;
}

export const isWinter = () => season.now === 'winter';

/**
 * Whether the place played would show another season now than the one it was entered in: the parent changed «Пора року»
 * in their section (the customer's word of 2026-12-19: the change applies at once, not at the next launch). The season
 * chosen at its arch with the amulet stays chosen; under ?debug the walkthrough's pin wins, as in `realSeason`.
 */
export function seasonStale(save: Pick<Save, 'season'>, now: Date = new Date()): boolean {
  return season.place !== '' && placeSeason(season.place, save, now, season.chosen) !== season.now;
}
