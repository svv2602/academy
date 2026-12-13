/**
 * Every string patch of a three.js shader finds its place in the three.js installed (the customer, 2026-12-08: the way
 * to a newer three goes step by step, and a patch whose text is gone does nothing at all - `String.replace` finds nothing
 * and the material draws as if never touched, no error anywhere).
 *
 * The sources of src/ (tests aside) are read by a parser (oxc, as the build reads them), not by a regular expression: every call
 * `<x>.replace(<needle>, …)` is looked at where
 * - the needle holds `#include <chunk>` - the chunk must be one of THREE.ShaderChunk and stand as that line in a program of
 *   THREE.ShaderLib of the stage the patch is put on (the receiver `…vertexShader` or `…fragmentShader`; neither - any);
 * - the receiver is a shader of three (`…vertexShader`, `…fragmentShader`): a plain text needle must stand in a program of
 *   THREE.ShaderLib of that stage, as onBeforeCompile hands it over (its includes not yet resolved);
 * - the receiver is `THREE.ShaderChunk.<chunk>`: the needle, text or regular expression, must be found in that chunk.
 * And every `#include <chunk>` written anywhere in a string of src/ must be a chunk three has. A miss names the file and
 * the line.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
// The parser vite's bundler carries (oxc, through rolldown): TypeScript 7 of the build has no API to parse with in Node.
import { parseSync } from 'rolldown/utils';

type Stage = 'vertex' | 'fragment' | 'any';
type Patch = { where: string; needle: string | RegExp; on: { stage: Stage } | { chunk: string } };
type Seen = { patches: Patch[]; includes: { where: string; chunk: string }[]; unread: string[] };

const CHUNKS = THREE.ShaderChunk as unknown as Record<string, string>;
const LIB = Object.entries(THREE.ShaderLib as unknown as Record<string, { vertexShader: string; fragmentShader: string }>);
const programs = (stage: Stage) => LIB.flatMap(([name, p]) => [
  ...(stage !== 'fragment' ? [{ name: `${name}.vertexShader`, text: p.vertexShader }] : []),
  ...(stage !== 'vertex' ? [{ name: `${name}.fragmentShader`, text: p.fragmentShader }] : []),
]);
const INCLUDE = /#include <(\w+)>/g;

// an ESTree node of oxc, walked by its fields
type Node = any;

/** The innermost receiver of a chain of `.replace(…)`: `sh.fragmentShader.replace(a).replace(b)` -> `sh.fragmentShader`. */
function base(e: Node): Node {
  for (;;) {
    if (e.type === 'ParenthesizedExpression') e = e.expression;
    else if (isReplace(e)) e = e.callee.object;
    else return e;
  }
}
const isReplace = (n: Node) => n?.type === 'CallExpression' && n.callee?.type === 'MemberExpression' && !n.callee.computed
  && n.callee.property?.name === 'replace' && n.arguments?.length > 0;

/** What a source asks of three: its patches and the includes its strings name. */
function scan(file: string, text: string): Seen {
  const { program, errors } = parseSync(file, text, { lang: 'ts' });
  if (errors.length) throw new Error(`${file}: the parser failed: ${errors[0].message}`);
  const lineStarts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') lineStarts.push(i + 1);
  const at = (n: Node) => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lineStarts[m] <= n.start) lo = m; else hi = m - 1; } return `${file}:${lo + 1}`; };
  const seen: Seen = { patches: [], includes: [], unread: [] };
  // a needle may be a const of the file (src/game/cloud-shade.ts CLOUD_ANCHOR): its string is read where it is declared
  const consts = new Map<string, Node>();
  const declared = (n: Node) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(declared); return; }
    if (n.type === 'VariableDeclarator' && n.id?.type === 'Identifier' && n.init) consts.set(n.id.name, n.init);
    for (const k of Object.keys(n)) if (k !== 'parent' && k !== 'type') declared(n[k]);
  };
  declared(program);
  const needleOf = (a: Node): string | RegExp | null => {
    if (a.type === 'Identifier' && consts.has(a.name)) return needleOf(consts.get(a.name));
    if (a.type === 'Literal' && a.regex) return new RegExp(a.regex.pattern, a.regex.flags);
    if (a.type === 'Literal' && typeof a.value === 'string') return a.value;
    if (a.type === 'TemplateLiteral' && !a.expressions.length) return a.quasis.map((q: Node) => q.value.cooked).join('');
    return null;
  };
  const visit = (n: Node) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(visit); return; }
    const words = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked ?? '' : null;
    if (words !== null) for (const m of words.matchAll(INCLUDE)) seen.includes.push({ where: at(n), chunk: m[1] });
    if (isReplace(n)) {
      const needle = needleOf(n.arguments[0]);
      const r = base(n.callee.object), rt = text.slice(r.start, r.end);
      if (needle === null && /(?:vertexShader|fragmentShader|ShaderChunk\.\w+)$/.test(rt)) {
        seen.unread.push(`${at(n)}: the needle of a patch of ${rt} cannot be read here (${text.slice(n.arguments[0].start, n.arguments[0].end)}): write it as a string, or a const of this file`);
      }
      if (needle !== null) {
        const chunk = /(?:^|\.)ShaderChunk\.(\w+)$/.exec(rt)?.[1];
        const stage: Stage | null = /vertexShader$/.test(rt) ? 'vertex' : /fragmentShader$/.test(rt) ? 'fragment' : null;
        if (chunk) seen.patches.push({ where: at(n), needle, on: { chunk } });
        else if (stage) seen.patches.push({ where: at(n), needle, on: { stage } });
        else if (typeof needle === 'string' && /#include </.test(needle)) seen.patches.push({ where: at(n), needle, on: { stage: 'any' } });
      }
    }
    for (const k of Object.keys(n)) if (k !== 'parent' && k !== 'type') visit(n[k]);
  };
  visit(program);
  return seen;
}

/** What does not find its place in this three: one line a miss. */
function misses(seen: Seen): string[] {
  const out: string[] = [...seen.unread];
  for (const { where, chunk } of seen.includes) if (!(chunk in CHUNKS)) out.push(`${where}: #include <${chunk}> - three ${THREE.REVISION} has no such chunk`);
  for (const p of seen.patches) {
    const shown = typeof p.needle === 'string' ? JSON.stringify(p.needle) : String(p.needle);
    if ('chunk' in p.on) {
      const text = CHUNKS[p.on.chunk];
      if (text === undefined) out.push(`${p.where}: ShaderChunk.${p.on.chunk} - three ${THREE.REVISION} has no such chunk`);
      else if (typeof p.needle === 'string' ? !text.includes(p.needle) : !p.needle.test(text)) out.push(`${p.where}: ${shown} is not in ShaderChunk.${p.on.chunk} of three ${THREE.REVISION}`);
      continue;
    }
    const { stage } = p.on, needle = p.needle;
    for (const m of typeof needle === 'string' ? needle.matchAll(INCLUDE) : []) {
      if (!(m[1] in CHUNKS)) out.push(`${p.where}: ${shown} - three ${THREE.REVISION} has no chunk ${m[1]}`);
    }
    const found = programs(stage).filter(({ text }) => (typeof needle === 'string' ? text.includes(needle) : needle.test(text)));
    if (!found.length) out.push(`${p.where}: ${shown} is in no ${stage === 'any' ? '' : `${stage} `}program of THREE.ShaderLib of three ${THREE.REVISION} - the patch would change nothing`);
  }
  return out;
}

const SOURCES = import.meta.glob<string>(['/src/**/*.ts', '!/src/**/*.test.ts'], { eager: true, query: '?raw', import: 'default' });

describe('the patches of the shaders of three find their places in the three installed', () => {
  const all = Object.entries(SOURCES).map(([file, text]) => scan(file.slice(1), text));
  const patches = all.flatMap((s) => s.patches), includes = all.flatMap((s) => s.includes), unread = all.flatMap((s) => s.unread);

  it('every patch of a shader and every #include named in src/ is found in three', () => {
    expect(misses({ patches, includes, unread })).toEqual([]);
  });

  it('the scan sees the patches there are (not an empty pass): the stages, the chunks and the plain lines', () => {
    expect(patches.length).toBeGreaterThan(40);
    expect(patches.some((p) => 'stage' in p.on && p.on.stage === 'vertex')).toBe(true);
    expect(patches.some((p) => 'stage' in p.on && p.on.stage === 'fragment')).toBe(true);
    expect(patches.some((p) => 'chunk' in p.on && p.needle instanceof RegExp)).toBe(true);
    expect(patches.some((p) => typeof p.needle === 'string' && !p.needle.includes('#include'))).toBe(true);
    // the cloud shade puts itself after the lights of the ground (src/game/cloud-shade.ts)
    expect(patches.some((p) => p.where.startsWith('src/game/cloud-shade.ts') && String(p.needle).includes('lights_fragment_end'))).toBe(true);
  });

  it('a patch that would find nothing is named with its file and line', () => {
    const src = [
      "sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'x');",
      "sh.fragmentShader = sh.fragmentShader.replace('#include <begin_vertex>', 'x');",
      "sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', 'a').replace('#include <no_such_chunk>', 'b');",
      "sh.fragmentShader = sh.fragmentShader.replace('vec4 nothingLikeThis = vec4(1.0);', 'y');",
      "const c = THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \\? 2\\.0/, '1.0');",
      "const d = THREE.ShaderChunk.gone_chunk.replace('a', 'b');",
      "const e = helper(src).replace('#include <lights_fragment_end>', 'z');",
      "const f = 'void main() {\\n#include <old_chunk>\\n}';",
      "const g = text.replace('plain words', 'other');",
      "const A = '#include <no_more_chunk>';",
      "sh.fragmentShader = sh.fragmentShader.replace(A, 'q');",
      "sh.vertexShader = sh.vertexShader.replace(ANCHORS[k], 'q');",
      "const B = '#include <map_fragment>'; sh.fragmentShader = sh.fragmentShader.replace(B, 'fine');",
    ].join('\n');
    const m = misses(scan('probe.ts', src));
    expect(m).toEqual([
      'probe.ts:12: the needle of a patch of sh.vertexShader cannot be read here (ANCHORS[k]): write it as a string, or a const of this file',
      expect.stringMatching(/^probe\.ts:3: #include <no_such_chunk> - three \d+ has no such chunk$/),
      expect.stringMatching(/^probe\.ts:8: #include <old_chunk> - three \d+ has no such chunk$/),
      expect.stringMatching(/^probe\.ts:10: #include <no_more_chunk> - three \d+ has no such chunk$/),
      expect.stringMatching(/^probe\.ts:2: "#include <begin_vertex>" is in no fragment program of THREE\.ShaderLib/),
      expect.stringMatching(/^probe\.ts:3: "#include <no_such_chunk>" - three \d+ has no chunk no_such_chunk$/),
      expect.stringMatching(/^probe\.ts:3: "#include <no_such_chunk>" is in no fragment program/),
      expect.stringMatching(/^probe\.ts:4: "vec4 nothingLikeThis = vec4\(1\.0\);" is in no fragment program/),
      expect.stringMatching(/^probe\.ts:5: \/gl_FrontFacing \\\? 2\\\.0\/ is not in ShaderChunk\.normal_fragment_begin/),
      expect.stringMatching(/^probe\.ts:6: ShaderChunk\.gone_chunk - three \d+ has no such chunk$/),
      expect.stringMatching(/^probe\.ts:11: "#include <no_more_chunk>" - three \d+ has no chunk no_more_chunk$/),
      expect.stringMatching(/^probe\.ts:11: "#include <no_more_chunk>" is in no fragment program/),
    ]);
  });
});

/**
 * No sine hash in a shader (`fract(sin(…) * 43758.5453)`): it differs between GPUs and degrades at large numbers - the
 * integer hash of ./shader-hash.ts instead. The places written before it are listed with whose they are; each owner
 * moves their own, then its line goes.
 */
const SINE_HASH = /fract\s*\(\s*sin\s*\(/g;
const SINE_HASH_OLD: Record<string, { count: number; owner: string }> = {
  '/src/game/cloud-shade.ts': { count: 1, owner: 'the shade of the clouds (shared by the worlds)' },
  '/src/game/snow.ts': { count: 1, owner: "the seasons' snow" },
  '/src/game/meadow/meadow.ts': { count: 1, owner: 'the meadow of the first world' },
  '/src/game/waterfall.ts': { count: 1, owner: 'the waterfall (shared by the worlds)' },
  '/src/worlds/sky/magic.ts': { count: 1, owner: "the sky world's magic" },
};

describe('the hash of the shaders', () => {
  it('no new sine hash in src/; the old ones are those listed, no more and no fewer', () => {
    const found = Object.fromEntries(Object.entries(SOURCES).map(([file, text]) => [file, text.match(SINE_HASH)?.length ?? 0]).filter(([, n]) => n));
    expect(found).toEqual(Object.fromEntries(Object.entries(SINE_HASH_OLD).map(([file, { count }]) => [file, count])));
  });

  it('the rule sees a sine hash however it is spaced', () => {
    for (const text of ['fract(sin(dot(p, k)) * 43758.5453)', 'fract ( sin( n * 12.9898 ) * 43758.5453 )']) expect(text.match(SINE_HASH)).toHaveLength(1);
  });
});
