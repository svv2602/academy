// What a run of tools/e2e.mjs on the author's own machine plays for the files that changed (`--changed`), and which
// parts of tools/worlds.mjs its step "worlds" plays (`--worlds`).
// The gate into dev is CI, and CI plays everything a shared file can break (tools/ci-pieces.mjs), on many runners at
// once. One machine plays the same one after another - an hour for the parts of tools/worlds.mjs alone - so here the
// choice is narrower: only what the files name by themselves.
//   documents (docs/**, *.md, .claude/**)   nothing
//   the own files of a world                the pieces or the parts that play that world (LOCAL_WORLDS)
//   any other file - a shared one           nothing by itself: its pieces are named by hand (--only), the rest is CI's;
//                                           a shared file of HINTS has a command advised for it, printed, not played
//   styles or markup (LAYOUT)               the pieces named are played in all four sizes, not the phone's alone
// A part left out here is not a part that passed: the summary of the run says what was left to CI.
// Plain data and pure functions, the question to git apart (changedLocally).
import { ALL_PIECES, GROUPS, PIECES, UPRIGHT_PIECES } from './e2e-saves.mjs';
import { DOCS, GATE, SHARED } from './ci-pieces.mjs';
import { piecesOfWorld } from './world-pieces.mjs';
import { GREY_PARTS, NO_PROBE_PARTS, PARTS } from './worlds.mjs';

/** The folders that are a next world's own: its code and what the build takes for it (worlds-data/<id>/). */
const nextWorld = (id) => [`src/worlds/${id}/`, `worlds-data/${id}/`, ...['models', 'voice', 'story'].map((f) => `public/${f}/${id}/`)];

/**
 * The worlds a local run tells by their files: `files` - the folders that are the world's own, `groups` - the pieces of
 * the first world that play it (`--only`; for a next world those with a block of its own, tools/world-pieces.mjs WORLD_BLOCKS), `parts` - the parts of tools/worlds.mjs that play it.
 * The parts are matched by what each one enters: a world's own walkthrough, its grey build, the way into it from the
 * hub, and "budget", which measures the worlds 2-5.
 */
export const LOCAL_WORLDS = {
  fairy: { files: ['src/worlds/fairy/'], groups: [...PIECES], parts: [] },
  hub: { files: nextWorld('hub'), groups: [], parts: ['travel', 'hub', 'hub-grey', 'hub-forest', 'tree-final'] },
  probe: { files: ['src/worlds/probe/', 'worlds-test/probe/'], groups: [], parts: ['walk', 'cache', 'transition', 'travel'] },
  forest: { files: nextWorld('forest'), groups: piecesOfWorld('forest'), parts: ['hub-forest', 'forest', 'forest-seasons', 'budget', 'episodes', 'episodes-2'] },
  sea: { files: nextWorld('sea'), groups: piecesOfWorld('sea'), parts: ['sea', 'sea-seasons', 'budget', 'episodes'] },
  sweet: { files: nextWorld('sweet'), groups: piecesOfWorld('sweet'), parts: ['sweet-grey', 'sweet', 'sweet-seasons', 'budget', 'sweet-episodes'] },
  sky: { files: nextWorld('sky'), groups: piecesOfWorld('sky'), parts: ['sky-grey', 'sky', 'sky-late', 'sky-seasons', 'sky-seasons-2', 'budget', 'episodes-2', 'tree-final'] },
  reserve: { files: nextWorld('reserve'), groups: piecesOfWorld('reserve'), parts: ['reserve-grey', 'reserve', 'reserve-late', 'budget'] },
};

/** Whose file `path` is for a local run: DOCS, the id of a world of `worlds`, or SHARED. A document inside a world's folder is a document. */
export function localOwner(path, worlds = LOCAL_WORLDS) {
  if (path.startsWith('docs/') || path.startsWith('.claude/') || path.endsWith('.md')) return DOCS;
  for (const [id, w] of Object.entries(worlds)) if (w.files.some((dir) => path.startsWith(dir))) return id;
  return SHARED;
}

const inOrder = (all, chosen) => all.filter((x) => chosen.includes(x));

/**
 * Styles and markup: a change of them breaks the layout of one size and not of another (2026-12-01: «Підкажи» on a
 * phone held upright, «↻» over «Закрити» in the parents' section), so the pieces of such a run are played in all
 * four sizes. The markup is what the code of src/ui/ builds.
 */
export const isLayout = (path) => /^src\/.*\.css$/.test(path) || path === 'index.html' || /^src\/ui\/.*\.ts$/.test(path) && !/\.test\.ts$/.test(path);

/**
 * What to play before a claim for a shared file (the gate plays everything; this is the part of it a change of the
 * file is known to break), learnt from the red gates and the claims of 2026-12-01..02. `files` - paths or folders
 * (ending with "/"); `only` - pieces; `allSizes` - every size; `parts` - parts of tools/worlds.mjs; `note` - a command
 * of its own (it cannot go with the others). Advice only: printed by --changed as one command, never played by itself.
 */
export const HINTS = [
  { files: ['src/ui/ui.ts', 'src/ui/parents-s2.css', 'src/s2/strings-parents.ts'], why: 'the parents\' section', only: ['parents-code'], allSizes: true },
  { files: ['vite.config.ts', 'tools/world-files.mjs', 'tools/vite-worlds.mjs', 'src/core/worldcache.ts', 'src/game/pack.ts', 'src/game/pack-load.ts'], why: 'the list and the caches of the worlds and the packs', parts: ['cache', 'walk'] },
  { files: ['src/core/update.ts', 'tools/update.mjs', 'tools/failures.mjs'], why: 'the update of the game and its failure screens (the steps "update" and "failure screens" go with the mobile size of shop)', only: ['shop'], parts: ['cache', 'transition'] },
  { files: ['src/game/taskviews/'], why: 'the panels of the tasks', only: ['tasks2', 'tasks3'], allSizes: true },
  { files: ['src/ui/book.ts', 'src/ui/wordbook.ts', 'src/ui/cauldron.ts'], why: 'the book and the cauldron, as a whole game fills them (PLAY-67)', only: ['grown', 'finale', 'collect'], allSizes: true },
  { files: ['models-src/', 'public/models/'], why: 'the models', only: ['world1', 'world1b', 'world2', 'finale', 'collect'], note: 'after a model was added or removed: npm run e2e -- --update-models' },
];
/**
 * The text of each block of the walkthrough (tools/shot.mjs): `if (has('<name>')) {` to the line of its indentation and
 * "}" - read by the layout, enough for a guess (the gate does not go by it). A name with several blocks: all their text.
 */
export function blockTexts(src) {
  const lines = String(src ?? '').split('\n'), out = new Map();
  for (let k = 0; k < lines.length; k++) {
    const m = /^(\s*)if \(has\('([a-z0-9-]+)'\)\) \{\s*$/.exec(lines[k]);
    if (!m) continue;
    let e = k + 1;
    while (e < lines.length && !lines[e].startsWith(`${m[1]}}`)) e++;
    out.set(m[2], `${out.get(m[2]) ?? ''}${lines.slice(k, e + 1).join('\n')}\n`);
  }
  return out;
}
/** A word of a file's name that names more blocks than this is too common to tell anything ("stars", "game"). */
export const MAYBE_MOST = 5;
/**
 * A guess for a changed file of the game's code (src/game/**, not a test): the blocks of the walkthrough whose name
 * holds a word of the file's name, or whose text does (a word of 4 letters or more, naming at most MAYBE_MOST blocks),
 * and the pieces that play them. { blocks, pieces, words } or null. Printed as "maybe", never played.
 */
export function maybePieces(path, texts, groups = GROUPS) {
  if (!/^src\/game\/.*\.ts$/.test(path) || /\.test\.ts$/.test(path) || !texts?.size) return null;
  const base = path.split('/').pop().replace(/\.ts$/, '');
  const words = base.split(/[-_.]/).filter((w) => w.length >= 4);
  const hits = new Map();
  for (const w of words) {
    const named = [...texts].filter(([name, text]) => name.includes(w) || text.includes(w)).map(([name]) => name);
    if (named.length && named.length <= MAYBE_MOST) hits.set(w, named);
  }
  const blocks = [...new Set([...hits.values()].flat())];
  if (!blocks.length) return null;
  const pieces = PIECES.filter((p) => groups[p]?.blocks.some((b) => blocks.includes(b)));
  return pieces.length ? { blocks: blocks.sort(), pieces, words: [...hits.keys()] } : null;
}

/** The rows of HINTS a file falls under. */
const hintsOf = (path) => HINTS.filter((h) => h.files.some((f) => (f.endsWith('/') ? path.startsWith(f) : path === f)));

/**
 * The command advised before a claim for the shared files `shared` (HINTS), with the pieces named by hand `only`:
 * { command, notes, why } - or null when no row of HINTS names one of them.
 */
export function advise(shared, only = []) {
  const rows = [...new Set(shared.flatMap(hintsOf))];
  if (!rows.length) return null;
  const all = rows.some((h) => h.allSizes) || shared.some(isLayout);
  // every size: the phone held upright plays only its own piece (tools/e2e-saves.mjs piecesOf) - it is named with them
  const named = [...only, ...rows.flatMap((h) => h.only ?? [])];
  const pieces = inOrder(ALL_PIECES, all && named.length ? [...named, ...UPRIGHT_PIECES] : named);
  const parts = inOrder(PARTS, rows.flatMap((h) => h.parts ?? []));
  const args = [pieces.length && `--only ${pieces.join(',')}`, all && '--all-sizes', parts.length && `--worlds ${parts.join(',')}`].filter(Boolean);
  return {
    command: `npm run e2e -- ${args.join(' ')}`,
    notes: [...new Set(rows.map((h) => h.note).filter(Boolean))],
    why: rows.map((h) => h.why).join('; '),
  };
}

/**
 * The plan of a local run for the changed `files` (paths from the root of the repository) and the pieces named by
 * hand (`only`). Returns { groups, parts, worlds, shared, docs, nothing, lines }:
 *   groups  - the pieces of the first world to play, in the order of PIECES: the named ones and, when a file of the
 *             first world changed, all of them;
 *   parts   - the parts of tools/worlds.mjs to play, in the order of PARTS;
 *   worlds  - the ids of the worlds whose own files changed; shared, docs - the other changed files;
 *   nothing - why nothing is played, when neither a piece nor a part is; '' otherwise;
 *   lines   - the plan in words, for the log.
 * A list that is not known (not an array) cannot be chosen by: `nothing` says so, and nothing is played.
 */
export function localPlan(files, only = [], worlds = LOCAL_WORLDS, texts = null) {
  const empty = (nothing) => ({ groups: [], parts: [], worlds: [], shared: [], docs: [], nothing, lines: [`nothing is played: ${nothing}`], allSizes: false, advice: null });
  if (!Array.isArray(files) || files.some((f) => typeof f !== 'string' || !f)) return empty('the changed files are not known');
  const owned = files.map((path) => ({ path, owner: localOwner(path, worlds) }));
  const shared = owned.filter((f) => f.owner === SHARED).map((f) => f.path);
  const docs = owned.filter((f) => f.owner === DOCS).map((f) => f.path);
  const ids = Object.keys(worlds).filter((id) => owned.some((f) => f.owner === id));
  const layoutChanged = files.some(isLayout);
  // the pieces named; with styles or markup changed (every size) the piece of the phone held upright with them, which
  // plays only its own (tools/e2e-saves.mjs piecesOf)
  const named = [...only, ...ids.flatMap((id) => worlds[id].groups)];
  const groups = inOrder(ALL_PIECES, layoutChanged && named.some((g) => PIECES.includes(g)) ? [...named, ...UPRIGHT_PIECES] : named);
  const extra = only.filter((g) => !ALL_PIECES.includes(g));   // a group that is no piece (tasks): played as named
  const parts = inOrder(PARTS, ids.flatMap((id) => worlds[id].parts));
  const lines = [];
  for (const id of ids) {
    const w = worlds[id], n = owned.filter((f) => f.owner === id).length;
    lines.push(`the world ${id}: ${n} file(s) changed - ${[w.groups.length ? `its pieces (${w.groups.join(', ')})` : '', w.parts.length ? `its parts of tools/worlds.mjs (${w.parts.join(', ')})` : ''].filter(Boolean).join(' and ')}`);
  }
  if (only.length) lines.push(`named by hand (--only): ${only.join(', ')}`);
  const layout = files.filter(isLayout);
  if (layout.length) lines.push(`styles or markup changed (${layout.slice(0, 3).join(', ')}${layout.length > 3 ? `, ... ${layout.length - 3} more` : ''}): the pieces are played in all four sizes - the layout of one size breaks apart from the others`);
  const advice = advise(shared, only);
  if (shared.length) {
    lines.push(`shared files: ${shared.length} changed (${shared.slice(0, 5).join(', ')}${shared.length > 5 ? `, ... ${shared.length - 5} more` : ''}) - they name no piece by themselves${only.length ? '' : ': name the pieces with --only'}; everything else they can break is played by CI at the gate`);
    if (advice) {
      lines.push(`CI plays everything; before the claim I advise (${advice.why}): ${advice.command}`);
      for (const n of advice.notes) lines.push(`and ${n}`);
    }
    // a guess by the name of a changed file of the game's code: the blocks that carry its word, and their pieces
    for (const f of shared) {
      const m = maybePieces(f, texts);
      if (m) lines.push(`maybe (${f}: "${m.words.join('", "')}" in the blocks ${m.blocks.join(', ')} of tools/shot.mjs): --only ${m.pieces.join(',')} - a guess by the name, not a rule`);
    }
  }
  if (docs.length) lines.push(`documents: ${docs.length} changed - nothing is played for them`);
  let nothing = '';
  if (!groups.length && !extra.length && !parts.length) {
    nothing = !files.length ? `no file differs from origin/${GATE}`
      : shared.length ? `only shared files changed (${shared.length}) and no piece is named: add --only <pieces>, or run without --changed to play everything`
        : 'only documents changed';
    lines.push(`nothing is played: ${nothing}`);
  }
  return { groups: [...groups, ...extra], parts, worlds: ids, shared, docs, nothing, lines, allSizes: layout.length > 0, advice };
}

/**
 * The parts of tools/worlds.mjs named by `--worlds <value>`: "all", "none", or parts separated by commas, returned in
 * the order of PARTS. Throws with the words for the usage message when a name is not a part.
 */
export function partsOf(value, all = PARTS) {
  const names = String(value ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!names.length) throw new Error(`--worlds needs "all", "none" or parts of tools/worlds.mjs: ${all.join(', ')}`);
  if (names.length === 1 && names[0] === 'all') return [...all];
  if (names.length === 1 && names[0] === 'none') return [];
  const bad = names.filter((n) => !all.includes(n));
  if (bad.length) throw new Error(`bad --worlds part "${bad[0]}": expected "all", "none" or parts of ${all.join(', ')}`);
  return inOrder(all, names);
}

/**
 * The files this copy of the repository changed against the branch the work is merged into (or `against`: the claim a
 * branch stands on, not in dev yet - e2e.mjs --base): what is committed since the common ancestor with it, what is
 * changed and not committed, and the new files git does not ignore.
 * `git(args)` runs git in the repository and returns its output, or throws. Returns { files, why }; `files` is null
 * when they cannot be told (no origin/dev, git failed) - and then nothing is chosen by them.
 * A renamed file counts under both names, a deleted one under its own (--no-renames).
 */
export function changedLocally(git, against = `origin/${GATE}`) {
  try {
    const base = git(['merge-base', against, 'HEAD']).trim();
    if (!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(base)) return { files: null, why: `no common ancestor with ${against}` };
    const list = (out) => out.split('\0').filter(Boolean);
    const files = new Set([
      ...list(git(['diff', '--name-only', '--no-renames', '-z', base])),            // committed and not committed, against the ancestor
      ...list(git(['ls-files', '--others', '--exclude-standard', '-z'])),           // new files not yet added
    ]);
    return { files: [...files].sort(), why: `the common ancestor with ${against} (${base.slice(0, 7)}) .. the files here, the uncommitted ones too` };
  } catch (e) {
    return { files: null, why: `git failed (${String(e?.message ?? e).trim().split('\n').pop().trim()})` };
  }
}

/**
 * The parts of tools/worlds.mjs laid out in lanes for a run that plays several at the same time (`--parallel`): the
 * parts of a lane go one after another, the lanes side by side. Two parts share a lane when they write the same
 * folder: every part of the probe build makes dist-probe/ anew, every part of the grey build (and "budget", which is
 * measured in it) makes dist-grey/ anew. A part that only reads the published dist/ is a lane of its own.
 * The longest lane first: with fewer runners than lanes it must not be the one left for the end.
 */
export function lanesOf(parts, all = PARTS) {
  const own = inOrder(all, parts);
  const grey = own.filter((p) => GREY_PARTS.includes(p) || p === 'budget');
  const probe = own.filter((p) => !NO_PROBE_PARTS.includes(p));
  const alone = own.filter((p) => !grey.includes(p) && !probe.includes(p));
  return [grey, ...alone.map((p) => [p]), probe].filter((lane) => lane.length);
}
