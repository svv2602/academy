/**
 * The hash of the shaders: integer mixing, the same bits on every GPU (the old hash through a sine differs between
 * them and degrades at large numbers). pcgHash and pcg3d from gokayfem/shader-skills, glsl/hash.glsl (MIT,
 * CREDITS.md), after Jarzynski and Olano, "Hash Functions for GPU Rendering" (JCGT 2020).
 *
 * `pcg11`, `pcg12`, `pcg13` - a number in [0, 1) for a place of a lattice: they read the whole part of what they are
 * given (a cell, a plank's number), so a continuous value is scaled first. Put HASH_GLSL at the head of a shader once
 * or more - it guards itself.
 */
export const HASH_GLSL = `#ifndef PCG_HASH_GLSL
#define PCG_HASH_GLSL
uint pcgHash(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
// the top 24 bits, so it never rounds up to 1.0; through int - a negative float to uint is undefined in GLSL
float pcgUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
float pcg11(float p) { return pcgUnit(pcgHash(uint(int(floor(p))))); }
float pcg12(vec2 p) { uvec2 q = uvec2(ivec2(floor(p))); return pcgUnit(pcgHash(q.x + pcgHash(q.y))); }
float pcg13(vec3 p) { return pcgUnit(pcg3d(uvec3(ivec3(floor(p)))).x); }
#endif
`;
