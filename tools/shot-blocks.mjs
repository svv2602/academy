// Which pieces of the walkthrough a change of tools/shot.mjs can reach (the narrowed plan of tools/ci-pieces.mjs):
// a change made only inside the bodies of its blocks - `if (has('<block>')) { ... }` - is played by the pieces whose
// blocks (tools/e2e-saves.mjs GROUPS) hold those blocks; any changed line outside a block plays everything.
// Plain functions over the text, no disk and no git: tools/ci-pieces.mjs asks git, tools/ci-pieces.test.mjs checks
// them on the real file and on made-up ones.
//
// Where a block ends is found twice, and both must agree, or nothing is known (null - everything is played):
//   by the braces, read past strings, template literals (with their ${...}), comments and regular expressions;
//   by the layout: the line that closes it is the opening line's indentation and "}" - alone, or with an "else" whose
//   lines are outside the block (they run when the block is not played).

/** The opening line of a block: its indentation and its name. */
const OPENING = /^(\s*)if \(has\('([a-z0-9-]+)'\)\) \{\s*$/;
/** The line in front of the branch that plays the first world (not a world of the registry, E2E_WORLD): its "else {" follows. */
export const WORLD_BRANCH = 'if (worldId) voiceUsed = await playWorld(';

/**
 * The offset of the brace that closes the one at `open` in `src`, or -1 when the text does not balance. Strings,
 * template literals (and the code in their ${...}), comments and regular expressions are skipped: a brace in them
 * is no brace. A slash starts a regular expression where an expression may start (after an operator, a bracket, a
 * comma, a keyword such as return), and divides elsewhere.
 */
export function matchBrace(src, open) {
  if (src[open] !== '{') return -1;
  const stack = ['{'];          // '{' a block or an object, '${' code in a template literal
  let i = open + 1, prev = '{';  // prev: the last significant character, for the slash
  const regexAfter = /[(,=:[!&|?{};+\-*%<>~^]/;
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); if (e < 0) return -1; i = e + 2; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; if (src[j] === '\n') return -1; j++; }
      if (j >= src.length) return -1;
      i = j + 1; prev = c; continue;
    }
    if (c === '`') { const j = skipTemplate(src, i + 1, stack); if (j < 0) return -1; i = j; prev = '`'; continue; }
    if (c === '/') {
      const word = /([A-Za-z_$][\w$]*)\s*$/.exec(src.slice(Math.max(0, i - 12), i))?.[1];
      if (regexAfter.test(prev) || ['return', 'typeof', 'case', 'of', 'in', 'void', 'await', 'yield'].includes(word ?? '')) {
        let j = i + 1, cls = false;
        while (j < src.length) {
          const d = src[j];
          if (d === '\\') { j += 2; continue; }
          if (d === '\n') return -1;
          if (cls) { if (d === ']') cls = false; } else if (d === '[') cls = true; else if (d === '/') break;
          j++;
        }
        if (j >= src.length) return -1;
        j++;
        while (/[a-z]/.test(src[j] ?? '')) j++;
        i = j; prev = ')'; continue;
      }
    }
    if (c === '{') stack.push('{');
    else if (c === '}') {
      const top = stack.pop();
      if (top === undefined) return -1;
      if (top === '${') { const j = skipTemplate(src, i + 1, stack); if (j < 0) return -1; i = j; prev = '`'; continue; }
      if (!stack.length) return i;
    }
    if (!/\s/.test(c)) prev = c;
    i++;
  }
  return -1;
}
/** From inside a template literal at `i`: the offset after its closing backtick, or after the "${" that opens code (pushed on `stack`). */
function skipTemplate(src, i, stack) {
  while (i < src.length) {
    const c = src[i];
    if (c === '\\') { i += 2; continue; }
    if (c === '`') return i + 1;
    if (c === '$' && src[i + 1] === '{') { stack.push('${'); return i + 2; }
    i++;
  }
  return -1;
}

/** The line (1-based) of the offset `at` in `src`. */
const lineOf = (src, at) => { let n = 1; for (let i = 0; i < at; i++) if (src.charCodeAt(i) === 10) n++; return n; };

/**
 * The blocks of the text of tools/shot.mjs: [{ name, from, to, world }] - the line that opens it, the line that closes
 * it, and `world`: whether it may run when a world of the registry is played (outside the branch of the first world,
 * WORLD_BRANCH). Null when the braces and the layout disagree about any block, or the branch is not found.
 */
export function shotBlocks(src) {
  const text = String(src ?? '');
  const lines = text.split('\n');
  const starts = [];
  let off = 0;
  for (let k = 0; k < lines.length; k++) { starts.push(off); off += lines[k].length + 1; }
  const closeOf = (lineIdx) => {   // the 0-based line of the brace closing the last "{" of line lineIdx, checked by the layout
    const open = starts[lineIdx] + lines[lineIdx].lastIndexOf('{');
    const end = matchBrace(text, open);
    if (end < 0) return -1;
    const to = lineOf(text, end) - 1;
    const indent = /^\s*/.exec(lines[lineIdx])[0];
    // the closing line: "}" alone, or "} else ..." - the else runs when the block is not played, in other pieces, so
    // its lines lie outside the block (a change of them plays everything)
    const close = lines[to].replace(/\s+$/, '');
    return close === `${indent}}` || close.startsWith(`${indent}} else `) || close === `${indent}} else` ? to : -1;
  };
  // the branch of the first world: the "else {" on the line after WORLD_BRANCH
  const w = lines.findIndex((l) => l.trimStart().startsWith(WORLD_BRANCH));
  if (w < 0 || lines[w + 1]?.trim() !== 'else {') return null;
  const branchTo = closeOf(w + 1);
  if (branchTo < 0) return null;
  const blocks = [];
  for (let k = 0; k < lines.length; k++) {
    const m = OPENING.exec(lines[k]);
    if (!m) continue;
    const to = closeOf(k);
    if (to < 0) return null;
    blocks.push({ name: m[2], from: k + 1, to: to + 1, world: !(k > w + 1 && to < branchTo) });
  }
  return blocks;
}

/**
 * The hunks of `git diff -U0` (the text of the diff of one file): [{ oldFrom, oldCount, newFrom, newCount }].
 * A count of 0 is a line added after oldFrom, or a line removed after newFrom.
 */
export function hunksOf(diff) {
  const out = [];
  for (const m of String(diff ?? '').matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
    out.push({ oldFrom: Number(m[1]), oldCount: m[2] === undefined ? 1 : Number(m[2]), newFrom: Number(m[3]), newCount: m[4] === undefined ? 1 : Number(m[4]) });
  }
  return out;
}

/**
 * The blocks a change of tools/shot.mjs reaches: { names, world, why } - `names` the blocks the changed lines lie in
 * (each line strictly inside a body: the opening and the closing line belong to everything), `world` whether one of
 * them may run with a world of the registry. Null - with `why` in a second form { names: null, why } - when a line lies
 * outside every block, the text of either side cannot be read into blocks, or there is no hunk to go by.
 */
export function changedBlocks(oldSrc, newSrc, diff) {
  const no = (why) => ({ names: null, world: true, why });
  const before = shotBlocks(oldSrc), after = shotBlocks(newSrc);
  if (!before || !after) return no(`tools/shot.mjs could not be read into its blocks (${!before ? 'before' : 'after'} the change)`);
  const hunks = hunksOf(diff);
  if (!hunks.length) return no('no changed line of tools/shot.mjs was found');
  const names = new Set();
  let world = false;
  // the blocks whose bodies hold the lines from..from+count-1 (count 0: between line `from` and the next)
  const holding = (blocks, from, count) => blocks.filter((b) => (count === 0 ? from >= b.from && from < b.to : from > b.from && from + count - 1 < b.to));
  for (const h of hunks) {
    const old = holding(before, h.oldFrom, h.oldCount), now = holding(after, h.newFrom, h.newCount);
    if (!old.length || !now.length) return no(`a change of tools/shot.mjs outside its blocks (line ${h.newFrom}${h.newCount > 1 ? `-${h.newFrom + h.newCount - 1}` : ''})`);
    for (const b of [...old, ...now]) { names.add(b.name); if (b.world) world = true; }
  }
  return { names: [...names].sort(), world, why: `only inside the blocks ${[...names].sort().join(', ')} of tools/shot.mjs` };
}
