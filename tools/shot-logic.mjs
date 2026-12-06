// The logic tasks of the pack in the walkthrough (LEARN-33; src/logic/, src/game/pack.ts, src/game/wide.ts): the block
// "logic" of tools/shot.mjs, in a file of its own. tools/shot.mjs hands in its page and its helpers (`x`); nothing here
// waits by the wall clock but through them.
//
// What is played, in the size of the run:
// - the pack is here: brought by the game itself (in the offline run before the network went off), its code and
//   styles joined;
// - every kind opened by the debug door `__game.task(<type>, <stage>)`, the stage asked for being the task's stage:
//   closed with its button the first time (nothing recorded), then read off the page and worked out again here - the
//   row, the figures counted from the lines, the table, the square, the squares and digits of the sticks - so a task
//   the game would take a wrong answer for fails here; its question in the bubble; three deliberate mistakes, each with
//   its rung: rung 1 puts nothing on screen, rung 2 shows the solution and lights nothing, rung 3 lights exactly the
//   next right touch; then solved through its own handlers. The skills and the stages in the save stay as they were;
// - her first equalities of sticks: the way is said before any mistake - the picture "rung 1" is taken right after the
//   question, the first mistake is checked as rung 2, the second as rung 3, the third still lights the one next touch;
// - more stages of the kinds, each opened, pictured (the layout check of the picture) and solved;
// - with a character: the patterns on their top level with a run of two - the fox's game played again gives a kind of
//   the pack, then another kind, then the usual row (two times of three); a clean solve is a step of the kind's stage
//   in the save, three wrong answers none; the level and the run of the skill stay.

/**
 * The questions of the kinds: the line the bubble holds while a task of the kind waits for its answer. She reads the
 * tasks of the pack herself (the customer's word of 2026-12-01): the cat says `lq_read`, «Прочитай та виконай
 * завдання», and the bubble shows the text of the task under it - which text, the block checks against the pack's own
 * table (`asks` below). A number row to go on is asked by the installation's recorded question.
 */
import { FOX_TYPES, prepareReplay } from './replay-prep.mjs';

export const LOGIC_QUESTIONS = { seq: ['t_pattern', 'lq_read'], rowfix: ['lq_read'], figcount: ['lq_read'], matrix: ['lq_read'], latin: ['lq_read'], sticks: ['lq_read'] };
/** The lines of rungs 1 and 2 by the show, as the bubble shows them; null - a recorded line of the installation, said as it is. */
const HINT_LINES = { seq: ['lh1_seq', 'lh2_seq'], rowfix: [null, null], figcount: ['lh1_fig', null], matrix: ['lh1_matrix', 'lh2_matrix'], latin: ['lh1_latin', 'lh2_latin'],
  sq: ['lh1_sticks_sq', 'lh2_sticks_sq'], eq: ['lh1_sticks_eq', 'lh2_sticks_eq'] };
/** The line the cat says in the place of a line she reads: by the rung. */
const SAID = ['lh_read', 'lh_watch'];
/** What gives an answer of these kinds away: after the first mistake none of it may be on screen. */
export const LOGIC_GIVEAWAY = ['#taskStage .arc', '#taskStage.units', '#taskStage .lg-area.on', '#taskStage .lg-pic em', '#taskStage .lg-cell.line', '#taskStage .lg-lc.aim',
  '#taskStage .lg-lc.line', '#task .used', '#taskStage .lg-count', '#taskStage .lg-keep', '#taskStage .lg-aim', '#taskStage .lg-swap', '#taskStage .was', '#taskStage .will', '#task .pulse'].join(', ');
/** What rung 2 puts on screen, by the show. */
const SHOWS = { seq: '#taskStage .arc', rowfix: '#taskStage.units', figcount: '#taskStage .lg-pic em', matrix: '#taskStage .lg-cell.line', latin: '#taskStage .lg-lc.aim', sq: '#taskStage .lg-keep', eq: '#taskStage .lg-swap' };
/** The stages played with three mistakes (every show of every kind), and the ones only opened, pictured and solved. */
const FULL = [['seq', 2], ['seq', 3], ['rowfix', 1], ['rowfix', 2], ['figcount', 3], ['matrix', 3], ['latin', 3], ['sticks', 2], ['sticks', 4], ['sticks', 5], ['sticks', 7]];
const QUICK = [['seq', 5], ['rowfix', 4], ['figcount', 5], ['matrix', 1], ['matrix', 4], ['latin', 4], ['sticks', 1], ['sticks', 3], ['sticks', 8]];

// ---------- run in the page: the task read off the screen and worked out again ----------

/**
 * What the panel shows: `out` - what is wrong with the task, `text` - the task in a line, `show` - which show it is,
 * `ask` - the line that asks it (the text the bubble is to show).
 */
function readTask(type) {
  const all = (s) => [...document.querySelectorAll(s)], out = [];
  const TOP = 20, diffs = (r) => r.slice(1).map((v, i) => v - r[i]);
  const constant = (r) => { const d = diffs(r); return d.length >= 2 && d[0] !== 0 && d.every((x) => x === d[0]); };
  const growing = (r) => { const d = diffs(r), dd = diffs(d); return d.length >= 3 && Math.abs(dd[0]) === 1 && dd.every((x) => x === dd[0]) && d.every((x) => x !== 0 && Math.sign(x) === Math.sign(d[0])); };
  const inTurn = (r) => { const d = diffs(r); return d.length >= 4 && d[0] !== d[1] && d[0] !== 0 && d[1] !== 0 && d.every((x, i) => i < 2 || x === d[i - 2]); };
  const twoRows = (r) => { const a = r.filter((_, i) => i % 2 === 0), b = r.filter((_, i) => i % 2 === 1); return a.length >= 3 && b.length >= 3 && constant(a) && constant(b); };
  const anyRule = (r) => constant(r) || growing(r) || inTurn(r) || twoRows(r);
  if (type === 'seq') {
    const tiles = all('#taskStage .lg-n'), err = tiles.every((t) => t.tagName === 'BUTTON'), row = tiles.map((t) => (t.textContent === '?' ? null : Number(t.textContent)));
    const options = all('#taskOpts .opt').map((b) => Number(b.textContent));
    if (row.filter((v) => v !== null).some((v) => !(Number.isInteger(v) && v >= 0 && v <= TOP))) out.push(`a number of the row is outside 0..${TOP}: ${row.join(' ')}`);
    if (err) {
      // one place, one number: by a constant step or one that grows
      const ways = [];
      for (let at = 0; at < row.length; at++) for (let v = 0; v <= TOP; v++) { if (v === row[at]) continue; const r = [...row]; r[at] = v; if (constant(r) || growing(r)) ways.push(`${at}:${v}`); }
      if (ways.length !== 1) out.push(`the row ${row.join(' ')} can be mended ${ways.length} ways (${ways.join(', ')}), one expected`);
      if (options.length) out.push('a row with a wrong number shows answers to choose from');
      return { out, text: `wrong number in ${row.join(' ')}`, show: 'seq', answer: ways[0] ?? '', ask: 'lq_row_err' };
    }
    const at = row.indexOf(null);
    if (row.filter((v) => v === null).length !== 1) out.push(`the row has ${row.filter((v) => v === null).length} empty places: ${row.join(' ')}`);
    const fit = options.filter((v) => { const r = [...row]; r[at] = v; return anyRule(r); });
    if (options.length !== 4 || new Set(options).size !== 4) out.push(`the answers are ${options.join(', ')}, four different ones expected`);
    if (fit.length !== 1) out.push(`of the answers ${options.join(', ')} ${fit.length} make a row of ${row.map((v) => v ?? '?').join(' ')} (${fit.join(', ')}), one expected`);
    return { out, text: row.map((v) => v ?? '?').join(' '), show: 'seq', answer: String(fit[0] ?? ''), ask: at === row.length - 1 ? 't_pattern' : 'lq_row_gap' };
  }
  const unitOf = (seq) => { for (let p = 1; p <= 4 && seq.length >= 2 * p + 1; p++) if (seq.every((v, i) => i < p || v === seq[i - p])) return p; return 0; };
  const regular = (row) => unitOf(row.map((k) => k.split(' ')[0])) > 0 && unitOf(row.map((k) => k.split(' ')[1])) > 0;
  if (type === 'rowfix') {
    const cells = all('#taskStage .it'), err = cells.every((c) => c.tagName === 'BUTTON'), row = cells.map((c) => c.querySelector('svg')?.dataset.fig ?? '');
    const options = all('#taskOpts .opt').map((b) => b.querySelector('svg')?.dataset.fig ?? '');
    const FIGS = ['red', 'blue', 'yellow', 'green'].flatMap((c) => ['circle', 'triangle', 'square'].map((s) => `${c} ${s}`));
    if (row.length < 7 || row.length > 9) out.push(`the row has ${row.length} figures, 7 to 9 expected`);
    if (err) {
      const ways = [];
      for (let at = 0; at < row.length; at++) for (const f of FIGS) if (f !== row[at] && regular(row.map((k, i) => (i === at ? f : k)))) ways.push(`${at}:${f}`);
      if (ways.length !== 1) out.push(`the row can be mended ${ways.length} ways (${ways.join(', ')}), one expected`);
      return { out, text: `wrong figure in ${row.join(', ')}`, show: 'rowfix', answer: ways[0] ?? '', ask: 'lq_row_err' };
    }
    const at = row.indexOf('');
    const fit = options.filter((f) => regular(row.map((k, i) => (i === at ? f : k))));
    if (options.length !== 3 || new Set(options).size !== 3) out.push(`the answers are ${options.join(', ')}, three different ones expected`);
    if (fit.length !== 1) out.push(`${fit.length} of the answers make the row repeat (${fit.join(', ')}), one expected`);
    return { out, text: row.map((k) => k || '?').join(', '), show: 'rowfix', answer: fit[0] ?? '', ask: 'lq_row_gap' };
  }
  if (type === 'figcount') {
    const svg = document.querySelector('#taskStage svg'), lines = JSON.parse(svg.dataset.lines), ask = svg.dataset.ask, EPS = 1e-9;
    const same = (a, b) => Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS;
    const on = (p, [x1, y1, x2, y2]) => Math.abs((x2 - x1) * (p[1] - y1) - (y2 - y1) * (p[0] - x1)) < EPS
      && p[0] >= Math.min(x1, x2) - EPS && p[0] <= Math.max(x1, x2) + EPS && p[1] >= Math.min(y1, y2) - EPS && p[1] <= Math.max(y1, y2) + EPS;
    const pts = [], add = (p) => { if (!pts.some((q) => same(p, q))) pts.push(p); };
    for (const l of lines) { add([l[0], l[1]]); add([l[2], l[3]]); }
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
      const a = lines[i], b = lines[j], d = (a[2] - a[0]) * (b[3] - b[1]) - (a[3] - a[1]) * (b[2] - b[0]);
      if (Math.abs(d) < EPS) continue;
      const t = ((b[0] - a[0]) * (b[3] - b[1]) - (b[1] - a[1]) * (b[2] - b[0])) / d, p = [a[0] + t * (a[2] - a[0]), a[1] + t * (a[3] - a[1])];
      if (on(p, a) && on(p, b)) add(p);
    }
    const joined = (a, b) => lines.some((l) => on(a, l) && on(b, l));
    let n = 0;
    if (ask === 'tri') {
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) for (let k = j + 1; k < pts.length; k++) {
        const [p, q, r] = [pts[i], pts[j], pts[k]];
        if (Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) > EPS && joined(p, q) && joined(q, r) && joined(p, r)) n++;
      }
    } else {
      for (const p of pts) for (const r of pts) {
        if (!(r[0] > p[0] + EPS && r[1] > p[1] + EPS)) continue;
        const q = pts.find((x) => same(x, [r[0], p[1]])), s = pts.find((x) => same(x, [p[0], r[1]]));
        if (q && s && joined(p, q) && joined(q, r) && joined(r, s) && joined(s, p) && (ask === 'rect' || Math.abs((r[0] - p[0]) - (r[1] - p[1])) < EPS)) n++;
      }
    }
    const options = all('#taskOpts .opt').map((b) => Number(b.textContent));
    if (options.length !== 4 || options.filter((v) => v === n).length !== 1) out.push(`the picture holds ${n} (${ask}), the answers are ${options.join(', ')}`);
    if (svg.querySelectorAll('polygon').length !== n) out.push(`the hint has ${svg.querySelectorAll('polygon').length} figures to fill, the picture holds ${n}`);
    return { out, text: `${svg.dataset.family} ${ask}: ${n}`, show: 'figcount', answer: String(n), ask: `lq_fig_${ask}` };
  }
  if (type === 'matrix') {
    const cells = all('#taskStage .lg-cell').map((c) => c.dataset.cell ?? ''), size = Math.round(Math.sqrt(cells.length)), at = cells.indexOf('');
    const options = all('#taskOpts .opt').map((b) => b.dataset.cell ?? '');
    const parse = (key) => { const m = /^(\w+) (\w+)( small)?\*([123])$/.exec(key); return m ? [m[1], m[2], m[3] ? 's' : 'b', m[4]] : null; };
    const fits = (key) => {
      const t = cells.map((k, i) => parse(i === at ? key : k));
      if (t.some((c) => !c)) return false;
      const idx = [...Array(size).keys()];
      return [0, 1, 2, 3].every((f) => idx.every((r) => idx.every((c) => t[r * size + c][f] === t[r * size][f])) || idx.every((c) => idx.every((r) => t[r * size + c][f] === t[c][f])));
    };
    const fit = options.filter(fits);
    if (size * size !== cells.length || (size !== 2 && size !== 3)) out.push(`the table has ${cells.length} cells`);
    if (cells.filter((k) => k === '').length !== 1) out.push('the table has not one empty cell');
    if (options.length !== 4 || new Set(options).size !== 4) out.push(`the pictures to choose from: ${options.join(' | ')}`);
    if (fit.length !== 1) out.push(`${fit.length} of the pictures fit both rules (${fit.join(' | ')}), one expected`);
    return { out, text: `${size}x${size}, the empty cell ${at}`, show: 'matrix', answer: fit[0] ?? '', ask: 'lq_matrix' };
  }
  if (type === 'latin') {
    const cells = all('#taskStage .lg-lc').map((c) => c.textContent), n = Math.round(Math.sqrt(cells.length)), pics = all('#taskOpts .opt').map((b) => b.textContent);
    const given = cells.map((p) => (p === '' ? null : pics.indexOf(p)));
    const sound = (g) => { for (let k = 0; k < n; k++) { const row = g.slice(k * n, k * n + n).filter((v) => v !== null), col = g.filter((_, i) => i % n === k).filter((v) => v !== null); if (new Set(row).size !== row.length || new Set(col).size !== col.length) return false; } return true; };
    const fillings = (g) => { const i = g.indexOf(null); if (i < 0) return 1; let found = 0; for (let p = 0; p < n && found < 2; p++) { const next = [...g]; next[i] = p; if (sound(next)) found += fillings(next); } return found; };
    if (n * n !== cells.length || pics.length !== n || new Set(pics).size !== n) out.push(`the square has ${cells.length} cells and ${pics.length} pictures`);
    if (given.includes(-1)) out.push('a cell holds a picture the palette lacks');
    if (!sound(given)) out.push('a picture comes twice in a row or a column of the given cells');
    const count = fillings(given);
    if (count !== 1) out.push(`the square has ${count >= 2 ? 'more than one solution' : 'no solution'}`);
    return { out, text: `${n}x${n}, ${given.filter((v) => v === null).length} empty`, show: 'latin', answer: '', ask: 'lq_latin' };
  }
  // the sticks
  const field = document.querySelector('#taskStage .lg-field'), d = field.dataset, on = new Set(all('#taskStage .lg-nest.on').map((x) => x.dataset.slot));
  if (d.family === 'sq') {
    const cols = Number(d.cols), rows = Number(d.rows), used = new Set();
    let squares = 0;
    for (let k = 1; k <= Math.min(cols, rows); k++) for (let y = 0; y + k <= rows; y++) for (let x = 0; x + k <= cols; x++) {
      const sides = [];
      for (let i = 0; i < k; i++) sides.push(`h${x + i}.${y}`, `h${x + i}.${y + k}`, `v${x}.${y + i}`, `v${x + k}.${y + i}`);
      if (sides.every((s) => on.has(s))) { squares++; sides.forEach((s) => used.add(s)); }
    }
    const loose = [...on].filter((s) => !used.has(s)).length, now = Number(document.querySelector('.lg-want .now').textContent), want = Number(document.querySelector('.lg-want .want').textContent);
    if (all('#taskStage .lg-nest').length !== cols * (rows + 1) + rows * (cols + 1)) out.push(`the field ${cols}x${rows} has ${all('#taskStage .lg-nest').length} nests`);
    if (loose) out.push(`${loose} stick(s) of the start are a side of no square`);
    if (now !== squares) out.push(`the screen says ${now} squares now, the sticks make ${squares}`);
    if (want !== Number(d.want) || want === squares || want < 1) out.push(`${want} squares are asked for (${squares} now)`);
    if (all('.lg-moves i').length !== Number(d.n)) out.push(`${all('.lg-moves i').length} marks for ${d.n} stick(s)`);
    if (all('#taskStage .lg-tint').length !== squares) out.push(`${all('#taskStage .lg-tint').length} squares are tinted of ${squares}`);
    return { out, text: `${d.mode} ${d.n} on ${cols}x${rows}: ${squares} -> ${want}`, show: 'sq', answer: '', ask: `lq_sticks_${d.mode}` };
  }
  const SHAPES = { abcdef: 0, bc: 1, abdeg: 2, abcdg: 3, bcfg: 4, acdfg: 5, acdefg: 6, abc: 7, abcdefg: 8, abcdfg: 9 };
  const digits = [0, 1, 2].map((i) => SHAPES[[...'abcdefg'].filter((s) => on.has(`${i}${s}`)).join('')]), plus = on.has('op');
  if (digits.some((x) => x === undefined)) out.push('a place of the equality shows no digit');
  else if ((plus ? digits[0] + digits[1] : digits[0] - digits[1]) === digits[2]) out.push(`the equality ${digits[0]} ${plus ? '+' : '-'} ${digits[1]} = ${digits[2]} is true at the start`);
  if (all('#taskStage .lg-sample .lg-digit').length !== 10) out.push('the sample of the digits is not ten digits');
  if (all('#taskStage .lg-nest').length !== 22) out.push(`the equality has ${all('#taskStage .lg-nest').length} nests, 22 expected`);
  return { out, text: `${digits[0]} ${plus ? '+' : '-'} ${digits[1]} = ${digits[2]}`, show: 'eq', answer: '', ask: 'lq_sticks_eq' };
}

/** The touches `__game.cheat()` would make, learnt with every one of them swallowed: nothing of the task changes. */
function rightTouches() {
  const seen = [];
  const swallow = (e) => { seen.push(e.target); e.stopImmediatePropagation(); };
  document.addEventListener('pointerdown', swallow, true);
  try { window.__game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
  window.__lgRight = seen;
  return seen.length;
}

/** A deliberate mistake in the task on screen, by the show; '' when made, else why not. */
function mistakeIn(show) {
  const all = (s) => [...document.querySelectorAll(s)], tap = (e) => e.dispatchEvent(new PointerEvent('pointerdown'));
  const seen = [];
  const swallow = (e) => { seen.push(e.target); e.stopImmediatePropagation(); };
  document.addEventListener('pointerdown', swallow, true);
  try { window.__game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
  const hit = (list) => list.find((b) => seen.some((t) => b === t || b.contains(t)));
  if (!seen.length) return 'the game did not show which touch is right';
  if (show === 'latin') {
    // the first step of the solution, in its order: the cell touched first and the picture that goes into it. (The
    // first picture of the palette that the solution uses anywhere is not it: another one put into this cell was the
    // right one, and the "mistake" was a right step - 2026-12-01.)
    const holds = (list, t) => list.find((b) => b === t || b.contains(t));
    const cell = holds(all('#taskStage button.lg-lc'), seen[0]), pic = holds(all('#taskOpts .opt'), seen[1]), other = all('#taskOpts .opt').find((b) => b !== pic);
    if (!cell || !pic || !other) return 'no cell and picture to go by';
    tap(cell); tap(other);
    return '';
  }
  if (show === 'sq' || show === 'eq') {
    const d = document.querySelector('#taskStage .lg-field').dataset, nests = all('#taskStage .lg-nest'), id = (e) => e.dataset.slot;
    const way = seen.map((t) => nests.find((b) => b === t || b.contains(t))).filter(Boolean).map(id), on = nests.filter((b) => b.classList.contains('on')).map(id);
    const empty = nests.map(id).filter((s) => !on.includes(s));
    // Whether a layout answers the task, worked out here: the squares asked for with no stick left over, or a true
    // equality of three digits. Any such layout is taken as right, so a mistake is a layout this says no to.
    const SHAPES = { abcdef: 0, bc: 1, abdeg: 2, abcdg: 3, bcfg: 4, acdfg: 5, acdefg: 6, abc: 7, abcdefg: 8, abcdfg: 9 };
    const right = (set) => {
      if (show === 'eq') {
        const n = [0, 1, 2].map((i) => SHAPES[[...'abcdefg'].filter((g) => set.has(`${i}${g}`)).join('')]);
        return n.every((v) => v !== undefined) && (set.has('op') ? n[0] + n[1] : n[0] - n[1]) === n[2];
      }
      const cols = Number(d.cols), rows = Number(d.rows), used = new Set();
      let squares = 0;
      for (let k = 1; k <= Math.min(cols, rows); k++) for (let y = 0; y + k <= rows; y++) for (let x = 0; x + k <= cols; x++) {
        const sides = [];
        for (let i = 0; i < k; i++) sides.push(`h${x + i}.${y}`, `h${x + i}.${y + k}`, `v${x}.${y + i}`, `v${x + k}.${y + i}`);
        if (sides.every((q) => set.has(q))) { squares++; sides.forEach((q) => used.add(q)); }
      }
      return squares === Number(d.want) && [...set].every((q) => used.has(q));
    };
    // As many moves as the right way, the last of them another one: every such way is tried here until one ends in a
    // layout that does not answer the task.
    const ways = [];
    if (d.mode === 'take') for (const o of on) { if (!way.includes(o)) ways.push([...way.slice(0, -1), o]); }
    else if (d.mode === 'add') for (const e of empty) { if (!way.includes(e)) ways.push([...way.slice(0, -1), e]); }
    else {
      // "move": the touches go in pairs, a stick and the nest it goes to
      const from = way.filter((_, i) => i % 2 === 0), to = way.filter((_, i) => i % 2 === 1);
      for (const e of empty) if (!to.includes(e)) ways.push([...way.slice(0, -1), e]);                               // the last stick to another nest
      for (const o of on) if (!from.includes(o)) ways.push([...way.slice(0, -2), o, way.at(-1)]);                    // another stick to the last nest
    }
    const after = (taps) => {
      const set = new Set(on);
      if (d.mode === 'take') taps.forEach((q) => set.delete(q));
      else if (d.mode === 'add') taps.forEach((q) => set.add(q));
      else taps.forEach((q, i) => (i % 2 === 0 ? set.delete(q) : set.add(q)));
      return set;
    };
    if (!right(after(way))) return `the way the game solves it (${way.join(' ')}) does not answer the task as this scenario counts it`;
    const taps = ways.find((w) => !right(after(w)));
    if (!taps) return `no wrong way of ${way.length} touch(es) to make (${ways.length} tried)`;
    for (const q of taps) tap(nests.find((b) => id(b) === q));
    return '';
  }
  // one touch answers: an answer to choose from, or a place of the row itself
  const answers = all('#taskOpts .opt').length ? all('#taskOpts .opt') : all('#taskStage button');
  const right = hit(answers), others = answers.filter((b) => b !== right), other = others.find((b) => !b.classList.contains('no')) ?? others[0];
  if (!right || !other) return 'no other answer to touch';
  tap(other);
  return '';
}

// ---------- the block ----------

export async function logicBlock(x) {
  const { page, g, gameFor, hintRan, shot, calm, checkQuestion, checkHint, tapOn, visible, why, controlsBack, framesDrawn, errors, mode, mute, T } = x;
  const fail = (what) => { throw new Error(`logic: ${what}`); };
  // The pack's own texts (Node strips the types of the module, as for tools/sync_phrases.mjs): what the bubble is to show.
  const { strings: { table: { uk: TEXTS } }, READ } = await import('../src/logic/strings-logic.ts');
  const bubble = () => g(() => ({ shown: !document.querySelector('#bubble').classList.contains('hidden'), text: document.querySelector('#bubbleText').textContent.trim(), key: __game.line }));
  /** The task is read off the bubble: under the cat's «Прочитай та виконай завдання» stands the text of this very task. */
  const asks = async (name, read) => {
    if (read.ask === 't_pattern') return;       // the installation's question, said as it is (checkQuestion)
    const b = await bubble();
    if (!READ.lq_read.includes(read.ask)) errors.push(`question: ${mode} task-${name}: "${read.ask}" is no line of the pack she reads`);
    else if (b.key !== 'lq_read' || b.text !== TEXTS[read.ask]) errors.push(`question: ${mode} task-${name}: the bubble shows "${b.text}" under "${b.key}", not the text of the task "${TEXTS[read.ask]}" (${read.ask}) under lq_read`);
  };
  /**
   * The hint of rung 1 or 2 is read off the bubble too: its text under the cat's line of the rung. Without the voice
   * the bubble keeps the question (checkHint). A recorded line of the installation is said and shown as it is.
   */
  const hints = async (name, read, rung) => {
    const line = HINT_LINES[read.show][rung - 1];
    if (mute || !line) return;
    const b = await bubble();
    if (b.key !== SAID[rung - 1] || b.text !== TEXTS[line]) errors.push(`question: ${mode} hint${rung === 1 ? '1' : ''}-${name}: the bubble shows "${b.text}" under "${b.key}", not the hint "${TEXTS[line]}" (${line}) under ${SAID[rung - 1]}`);
  };
  // the pack: brought by the game itself, as after "Play" (in the run without network it was brought before the network went off)
  const pack = await g(async () => (window.__game.pack ? [await window.__game.pack.ensure(), window.__game.pack.why()] : ['no __game.pack', null]));
  if (pack[0] !== 'ready') fail(`the pack of the logic tasks is not here: ${pack[0]}${pack[1] ? ` (${pack[1]})` : ''}`);
  if (!(await g(() => !!document.querySelector('style#pack-logic')))) fail('the pack is here, its styles are not in the page');
  const kept = () => g(() => JSON.stringify([__game.save.skills, __game.save.stages ?? null]));
  const before = await kept();
  const open = async (type, stage) => {
    await g(([t, s]) => { window.__lg = null; void __game.task(t, s).then((r) => { window.__lg = r; }); }, [type, stage]);
    await page.locator(`#taskStage.t-${type}`).waitFor({ timeout: T(20000) }).catch(() => fail(`${type} ${stage}: its panel did not open`)); /* clock: page-load */
  };
  const ended = async (name, what) => {
    await gameFor(() => window.__lg !== null, null, 30).catch(() => fail(`${name}: ${what}: the task did not end`));
    return g(() => window.__lg);
  };
  const giveaway = async (name, when) => {
    const away = await g((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`), LOGIC_GIVEAWAY);
    if (away.length) errors.push(`hint step 1: ${mode} ${name}: ${when} the screen gives the answer away: ${[...new Set(away)].join(', ')}`);
  };
  /** Rung 2 is on screen and lights nothing; `worked` - the show has come to its end. */
  const solutionShown = async (name, type, read) => {
    const drawn = await gameFor((sel) => !!document.querySelector(sel), SHOWS[read.show], 15).then(() => true, () => false);
    if (!drawn) errors.push(`hint: ${mode} hint-${name}: the solution was not shown after the second rung (no ${SHOWS[read.show]})`);
    if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${name}: the second rung already lights the answer (.pulse)`);
    await shot(`hint-${name}`); await checkHint(type); await hints(name, read, 2);
    const worked = await gameFor(([show, answer]) => {
      const n = (s) => document.querySelectorAll(s).length;
      if (show === 'seq') return n('#taskStage .arc') >= n('#taskStage .lg-n') - 2;
      if (show === 'figcount') return document.querySelector('#taskStage .lg-pic em')?.textContent === answer;
      if (show === 'matrix') return document.querySelector('#taskStage .lg-mx')?.dataset.line === 'col';
      if (show === 'latin') return n('#taskOpts .opt:not(.used)') === 1;
      if (show === 'sq') return n('#taskStage .lg-keep') === Number(document.querySelector('.lg-want .want').textContent) && n('#taskStage .lg-count') === 0;
      if (show === 'eq') return n('#taskStage .lg-swap') >= 1 && n('#taskStage .lg-sample .was') >= 0;
      return true;
    }, [read.show, read.answer], 40).then(() => true, () => false);
    if (!worked) errors.push(`hint: ${mode} hint-${name}: the second rung did not come to its end (${read.text})`);
    if (await g(() => document.querySelectorAll('#task .pulse').length)) errors.push(`hint: ${mode} hint-${name}: the second rung worked out lit the answer (.pulse)`);
  };
  /** Rung 3: exactly one thing is lit, and it is the next right touch (of the square - the picture of the next cell). */
  const answerLit = async (name, read, pic = true) => {
    const lit = await g((show) => {
      const seen = [];
      const swallow = (e) => { seen.push(e.target); e.stopImmediatePropagation(); };
      document.addEventListener('pointerdown', swallow, true);
      try { window.__game.cheat(); } finally { document.removeEventListener('pointerdown', swallow, true); }
      const p = [...document.querySelectorAll('#task .pulse')], want = seen[show === 'latin' ? 1 : 0];
      return { n: p.length, right: !!want && p.length === 1 && (p[0] === want || p[0].contains(want)) };
    }, read.show);
    if (!lit.right) errors.push(`hint step 3: ${mode} ${name}: after the third rung ${lit.n} thing(s) are lit, not the next right touch alone`);
    if (pic) await shot(`hint3-${name}`);
  };
  const told = [], closed = new Set();
  for (const [type, stage] of FULL) {
    const name = `${type}-${stage}`;
    if (!closed.has(type)) {
      // closed with its button: unsolved, nothing recorded
      closed.add(type);
      await open(type, stage);
      await tapOn('#taskClose').catch((e) => fail(`${name}: #taskClose cannot be pressed: ${why(e)}`));
      const shut = await ended(name, 'closed with its button');
      if (shut.solved || shut.wrong !== 0) fail(`${name}: closed with its button: the result ${JSON.stringify(shut)}`);
      if (await visible('#task')) fail(`${name}: closed with its button, the panel is still up`);
      await calm();
    }
    const wayFirst = type === 'sticks' && stage === 4;
    await open(type, stage);
    await calm(); await shot(`task-${name}`);
    const read = await g(readTask, type);
    if (read.out.length) fail(`${name}: ${read.out.join('; ')}`);
    // where the way is said beforehand it takes the bubble as soon as the question has been said: the question is
    // checked there only without the voice (the bubble keeps it), and the way - below, once it has been said
    if (!wayFirst || mute) { await checkQuestion(type); await asks(name, read); }
    if (wayFirst) {
      // her first equalities: the way is said after the question, with no mistake; it puts nothing on screen
      if (!(await hintRan('#taskStage[data-shown="1"]'))) fail(`${name}: the way was not said after the question`);
      await giveaway(name, 'after the way said beforehand');
      await shot(`hint1-${name}`); await checkHint(type); await hints(name, read, 1);
    }
    for (let k = 1; k <= 3; k++) {
      const wrong = await g(mistakeIn, read.show);
      if (wrong) fail(`${name}: no deliberate mistake ${k}: ${wrong}`);
      // the rung this mistake brings: its own, or the next one when the way was said beforehand
      const rung = Math.min(3, wayFirst ? k + 1 : k);
      if (!(await hintRan(`#taskStage[data-shown="${rung}"]`))) fail(`${name}: the hint of mistake ${k} (rung ${rung}) did not run its course`);
      if (rung === 1) { await giveaway(name, 'after the first mistake'); await shot(`hint1-${name}`); await checkHint(type); await hints(name, read, 1); }
      else if (rung === 2) await solutionShown(name, type, read);
      else await answerLit(name, read, k === (wayFirst ? 2 : 3));
    }
    await g(() => __game.cheat());
    const r = await ended(name, 'solved');
    if (!(r.solved && r.wrong === 3 && !('helped' in r))) fail(`${name}: the result ${JSON.stringify(r)}, expected solved after three mistakes with no help`);
    if (await kept() !== before) fail(`${name}: a task opened by __game.task changed the skills or the stages`);
    told.push(`${name} (${read.text})`);
    await calm();
  }
  for (const [type, stage] of QUICK) {
    const name = `${type}-${stage}`;
    await open(type, stage);
    await calm(); await shot(`task-${name}`); await checkQuestion(type);
    const read = await g(readTask, type);
    if (read.out.length) fail(`${name}: ${read.out.join('; ')}`);
    await asks(name, read);
    if (!(await g(rightTouches))) fail(`${name}: the game did not show which touch is right`);
    await g(() => __game.cheat());
    const r = await ended(name, 'solved');
    if (!(r.solved && r.wrong === 0)) fail(`${name}: the result ${JSON.stringify(r)}, expected solved with no mistake`);
    told.push(`${name} (${read.text})`);
    await calm();
  }
  // With a character: the fox's chain is finished (the save of the piece); its game played again is the step of the
  // skill with the lowest share of clean solves - the patterns here, sorting and memory made the stronger ones and
  // left below their top level, so that only the patterns give kinds of the pack.
  {
    const chain = await g(() => ({ done: __game.save.worlds.fairy.quests.fox ?? 0, steps: __game.npcs.find((n) => n.def.id === 'fox').def.steps.length }));
    if (chain.done < chain.steps) fail(`the fox's chain is at ${chain.done} of ${chain.steps}: the block needs it finished`);
    const fixedBefore = await g(() => {
      const s = __game.save, was = s.fixed.pattern;
      s.skills.pattern = { level: 5, streak: 2, tasks: 4, first: 2, errors: 2, settled: true };
      for (const k of ['classify', 'memory']) Object.assign(s.skills[k], { level: 3, streak: 0, tasks: 4, first: 4, errors: 0 });
      s.fixed.pattern = 0;
      delete s.stages;
      return was;
    });
    const typeNow = () => g(() => [...document.querySelector('#taskStage').classList].find((c) => c.startsWith('t-') && c !== 't-stage')?.slice(2) ?? '');
    const now = () => g(() => ({ k: { ...__game.save.skills.pattern }, stages: { ...(__game.save.stages ?? {}) } }));
    const meet = async (what) => {
      // the fox's replay is the patterns' (LEARN-42, ./replay-prep.mjs): weak by their last answers, "odd" and the pairs strong
      await g(prepareReplay, { place: 'fairy:fox', weak: 'pattern', strong: ['classify', 'memory'], before: 'add', types: FOX_TYPES });
      await g(() => __game.talk('fox'));
      await gameFor(() => !!document.querySelector('#task:not(.hidden)'), null, 30).catch(() => fail(`${what}: the fox's game did not open a task`));
      return typeNow();
    };
    const finish = async (what) => { await g(() => __game.cheat()); await controlsBack(30, `logic: ${what}`); };
    const KINDS = ['rowfix', 'matrix', 'sticks'];
    // 1: a kind of the pack, of its first stage, solved cleanly: a step of its stage; the skill's level and run stay
    const first = await meet('the first game');
    if (!KINDS.includes(first)) fail(`the patterns on level 5 with a run of two: the fox's game showed "${first}", none of ${KINDS.join(', ')}`);
    await finish(`"${first}" solved cleanly`);
    let s = await now();
    if (s.k.level !== 5 || s.k.streak !== 2 || s.k.tasks !== 5 || s.k.first !== 3 || JSON.stringify(s.stages) !== JSON.stringify({ [first]: 1 })) {
      fail(`after "${first}" solved cleanly: the patterns are ${JSON.stringify(s.k)}, the stages ${JSON.stringify(s.stages)} - level 5, run 2, 5 tasks, 3 clean and one step of "${first}" expected`);
    }
    // 2: a kind again (two times of three), another one; three wrong answers: no step of its stage, the skill as it was
    const second = await meet('the second game');
    if (!KINDS.includes(second) || second === first) fail(`the second game showed "${second}" after "${first}": another kind of ${KINDS.join(', ')} expected`);
    const read = await g(readTask, second);
    for (let k = 1; k <= 3; k++) { const wrong = await g(mistakeIn, read.show); if (wrong) fail(`"${second}" at the fox: no mistake ${k}: ${wrong}`); await framesDrawn(2); }
    await finish(`"${second}" with three mistakes`);
    s = await now();
    if (s.k.level !== 5 || s.k.streak !== 2 || s.k.tasks !== 6 || s.k.errors !== 5 || s.k.wideMiss !== 1 || JSON.stringify(s.stages) !== JSON.stringify({ [first]: 1 })) {
      fail(`after "${second}" with three mistakes: the patterns are ${JSON.stringify(s.k)}, the stages ${JSON.stringify(s.stages)} - level 5, run 2, 6 tasks, 5 wrong answers, no step of "${second}" expected`);
    }
    const last = await g(() => __game.save.answers?.pattern?.at(-1) ?? null);
    if (last?.t !== second || last.ok !== 0) fail(`the parents' report holds ${JSON.stringify(last)} as the last answer of the patterns, not "${second}" with a mistake`);
    // 3: the usual row
    const third = await meet('the third game');
    if (third !== 'pattern') fail(`the game after two of the pack showed "${third}", not the usual row`);
    await finish('the usual row');
    told.push(`at the fox: ${first}, ${second}, pattern`);
    // the skills and the stages as they were: the blocks after this one read the save of the piece
    await g(([was, fixed]) => { const [skills, stages] = JSON.parse(was); __game.save.skills = skills; if (stages) __game.save.stages = stages; else delete __game.save.stages; __game.save.fixed.pattern = fixed; }, [before, fixedBefore]);
  }
  console.log(`logic: the pack is here; each kind closed with its button (nothing recorded), read off the page and worked out again, its question read off the bubble under the cat's one line, three mistakes (the way said, nothing shown; the solution shown, nothing lit; the next right touch lit alone) and solved; the first equalities say their way beforehand; more stages opened and solved: ${told.join('; ')}`);
}
