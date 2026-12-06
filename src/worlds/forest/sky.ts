/**
 * The sky of the forest (the liveliness of worlds 2-5, 2026-12-06, Л7): the meadow's dome over the evening the customer
 * took (2026-11-21) - from the peach haze at the horizon up to a soft lilac blue, a low evening sun with its glare - and a
 * few clouds lit warm from beneath, drifting over the crowns. Before, the sky was one flat colour. The magic leads the dome
 * to the gold of the restored Emerald (./magic.ts) as it led that colour; the clouds glow warmer with it.
 *
 * Two draw calls: the dome and the clouds as one pack (src/game/meadow/meadow.ts skyDome, cloudPack); no shadow.
 */
import * as THREE from 'three';
import type { CloudLook } from '../../game/meadow/meadow';

/** The name of the dome in the scene: the magic finds it by it. */
export const FOREST_DOME_NAME = 'forest-sky';
type Rgb3 = readonly [number, number, number];
/**
 * The dome's horizon, middle and top with no magic and with all of it, as colours on the screen (hex). The horizon and
 * the middle are the haze and the background of the evening (./magic.ts MAGIC_LOOK), so with no magic the sky round the
 * crowns is the one it was; the top goes to a soft lilac blue.
 */
export const FOREST_SKY_HEX = {
  horizon: ['#ecc6a0', '#f6d8a0'], mid: ['#f4c79a', '#fcdc88'], top: ['#9fb0d4', '#c7b6dc'],
} as const;
/**
 * The same, linear, as the dome's shader takes them: it writes its colour as it is into the linear picture, so a screen's
 * colour given as it is would come out lighter - near white, over the bloom's threshold (src/core/renderer.ts, 0.9), and
 * glow (the sky of the islands, 2026-12-06). Every step stays under that threshold (the test holds it).
 */
const linear = (hex: string): Rgb3 => new THREE.Color(hex).toArray() as unknown as Rgb3;
const pair = (h: readonly [string, string]) => [linear(h[0]), linear(h[1])] as const;
export const FOREST_SKY = { horizon: pair(FOREST_SKY_HEX.horizon), mid: pair(FOREST_SKY_HEX.mid), top: pair(FOREST_SKY_HEX.top) };
/** The sun's disc and the warm band the magic brings at the horizon (linear, as the shader takes them). */
export const FOREST_SUN = { disc: [1, 0.82, 0.55] as Rgb3, warm: [1, 0.7, 0.42] as Rgb3 };

/**
 * The clouds of the evening: five, over the forest and round it, high over the crowns; warm white lit from beneath,
 * peach from within, more with the magic. They drift slowly and go into the haze before the camera's reach ends
 * (`fog`), so where one wraps round, far off, it is not seen.
 */
export const FOREST_CLOUDS = {
  count: 5, radius: [15, 85], height: [44, 60], size: [1.6, 2.8], color: '#fff3e6', glow: '#ffc79e',
  glowLevel: { base: 0.25, full: 0.55 }, fog: true, speed: [0.3, 0.6], wrap: 260, seed: 21,
} as const satisfies CloudLook;
