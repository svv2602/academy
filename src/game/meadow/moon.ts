/**
 * The night sky's moon and stars (the customer's «луна с фазами — делаем», 2026-12-08 12:51): the moon shows the phase
 * it has on the device's date - the lead's choice, reversible: by the calendar, as the time of day goes by the clock
 * (../daytime.ts), not by where the sun is; the stars twinkle and turn slowly round the pole. Part of the sky dome's
 * own shader (./meadow.ts skyDome): no draw call, no texture.
 *
 * The moon's disc and the field of stars follow «Sunward Roads» (assets/shaders/sky.gdshader, MIT License, Copyright
 * (c) 2026 Cryptopiy, github.com/Cryptopiy/Claude-Opus-5.5-Effort-Test-Racing-Games): a sphere lit from the side the
 * phase gives, its maria from noise; stars from a hash of 3D cells of the turned direction, each its own twinkle. The
 * maria are value noise here, not the sample's texture. The dark side is the night sky a shade darker, no stars through
 * it: a new moon is all but unseen, as in the sky (the customer's «а», 2026-12-08 17:4x).
 */

/** Days of a synodic month (new moon to new moon). */
export const SYNODIC_DAYS = 29.530588853;
/** A new moon to count from: 2000-01-06 18:14 UTC. */
const NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14);

/** The phase at `ms` (0..1): 0 the new moon, 0.25 the first quarter, 0.5 the full moon, 0.75 the last quarter. */
export function moonPhase(ms: number): number {
  const p = ((ms - NEW_MOON_MS) / 86_400_000 / SYNODIC_DAYS) % 1;
  return p < 0 ? p + 1 : p;
}

/** The share of the disc lit at `phase` (0 new, 1 full). */
export const litShare = (phase: number): number => (1 - Math.cos(2 * Math.PI * phase)) / 2;

/** The phase the sky shows: the device's date, or one pinned (`__game.moon.phase`, ?debug: pictures of each phase). */
export const moonState: { pinned: number | null } = { pinned: null };
export const phaseNow = (now = Date.now()): number => moonState.pinned ?? moonPhase(now);

/** Radians a game second the stars turn round the pole (a turn in some 40 minutes of play: seen to move, slowly). */
export const STAR_SPIN = (2 * Math.PI) / 2400;

/**
 * The GLSL of the night's sky (put before `main`): `nightSky(dir, sunDir, phase, time, full)` - the stars and the moon
 * over black, to be added to the night's colour; `full` false (q0) - one layer of stars, no maria.
 *
 * hash33 is «Hash without Sine» by David Hoskins (MIT License, Copyright (c) 2014 David Hoskins,
 * www.shadertoy.com/view/4djSRW): Permission is hereby granted, free of charge, to any person obtaining a copy of this
 * software and associated documentation files (the "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the
 * Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The
 * above copyright notice and this permission notice shall be included in all copies or substantial portions of the
 * Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED.
 */
export const NIGHT_SKY_GLSL = `
vec3 nsHash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
vec3 nsTurn(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
float nsNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  float a = nsHash33(vec3(i, 7.0)).x, b = nsHash33(vec3(i + vec2(1.0, 0.0), 7.0)).x;
  float c = nsHash33(vec3(i + vec2(0.0, 1.0), 7.0)).x, d = nsHash33(vec3(i + vec2(1.0, 1.0), 7.0)).x;
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
// the pole of the sky the stars turn round (some 38 degrees up, to the north - away from the sun of every world)
const vec3 NS_POLE = vec3(0.0, 0.6157, -0.788);
vec3 nsStars(vec3 d, float time, bool full) {
  vec3 r = nsTurn(d, NS_POLE, time * ${STAR_SPIN.toFixed(8)});
  vec3 col = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    if (layer == 1 && !full) break;
    float scale = layer == 0 ? 90.0 : 190.0;
    float thr = layer == 0 ? 0.975 : 0.985;
    vec3 p = r * scale, c = floor(p);
    vec3 h = nsHash33(c + float(layer) * 71.3);
    if (h.x > thr) {
      vec3 centre = c + 0.2 + 0.6 * nsHash33(c + 13.7);
      float b = (1.0 - smoothstep(0.0, 0.36, length(p - centre))) * (0.4 + 0.6 * (h.x - thr) / (1.0 - thr));
      float tw = 0.7 + 0.3 * sin(time * (1.5 + h.y * 4.0) + h.z * 40.0);
      col += mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.9, 0.72), h.z) * b * tw * (layer == 0 ? 1.4 : 0.8);
    }
  }
  return col;
}
// the moon at moonDir, its size in radians; lit from the side its phase gives (0 new, 0.5 full); mask - its disc, lit -
// how much of it there is lit (the colour returned is the lit moon's: the dark side is the sky, a shade darker)
vec3 nsMoon(vec3 d, vec3 moonDir, float size, float phase, bool full, out float mask, out float lit) {
  mask = 0.0; lit = 0.0;
  if (dot(d, moonDir) < cos(size * 1.1)) return vec3(0.0);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
  vec3 up = cross(moonDir, right);
  vec2 q = vec2(dot(d, right), dot(d, up)) / sin(size);
  float r2 = dot(q, q);
  if (r2 >= 1.0) return vec3(0.0);
  vec3 n = right * q.x + up * q.y - moonDir * sqrt(1.0 - r2);
  float a = 6.2831853 * phase;
  vec3 light = moonDir * cos(a) - right * sin(a);
  lit = smoothstep(-0.05, 0.12, dot(n, light));
  float alb = full ? 0.66 + 0.34 * (1.0 - smoothstep(0.42, 0.62, nsNoise(q * 2.3 + 3.1) * 0.7 + nsNoise(q * 5.1) * 0.3)) : 0.85;
  mask = 1.0 - smoothstep(0.88, 1.0, r2);
  lit *= mask;
  return vec3(0.95, 0.94, 0.86) * alb;
}
`;
