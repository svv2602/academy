// tools/local-plan.mjs: what a run on the author's machine plays for the changed files (--changed) and which parts of
// tools/worlds.mjs it plays (--worlds). The run itself needs a build and Chrome; its choice is checked here.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pick } from './ci-pieces.mjs';
import { GROUPS, PIECES } from './e2e-saves.mjs';
import { HINTS, MAYBE_MOST, advise, blockTexts, isLayout, maybePieces, LOCAL_WORLDS, changedLocally, lanesOf, localOwner, localPlan, partsOf } from './local-plan.mjs';
import { PASSING, WORLDS, WORLD_BLOCKS } from './world-pieces.mjs';
import { BUDGET_WORLDS, EPISODES_PASSES, GREY_PARTS, NO_PROBE_PARTS, PARTS } from './worlds.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('tools/local-plan.mjs: whose file it is', () => {
  it('tells a document, a world and a shared file apart', () => {
    expect(localOwner('docs/20-roadmap.md')).toBe('docs');
    expect(localOwner('CLAUDE.md')).toBe('docs');
    expect(localOwner('.claude/skills/lead/SKILL.md')).toBe('docs');
    expect(localOwner('src/worlds/fairy/index.ts')).toBe('fairy');
    expect(localOwner('src/worlds/sea/strings.ts')).toBe('sea');
    expect(localOwner('worlds-data/forest/models/owl.glb')).toBe('forest');
    expect(localOwner('worlds-test/probe/voice/probe/probe_hi.mp3')).toBe('probe');
    expect(localOwner('src/game/context.ts')).toBe('shared');
    expect(localOwner('src/worlds/index.ts')).toBe('shared');
    expect(localOwner('tools/e2e.mjs')).toBe('shared');
  });

  it('counts a document inside a world\'s folder as a document', () => {
    expect(localOwner('src/worlds/sky/NOTES.md')).toBe('docs');
  });

  it('knows every world of the game and of CI\'s table', () => {
    const inGame = ['fairy', 'forest', 'hub', 'probe', 'reserve', 'sea', 'sky', 'sweet'];
    expect(Object.keys(LOCAL_WORLDS).sort()).toEqual(inGame);
    for (const id of inGame) expect(existsSync(join(root, 'src/worlds', id)), id).toBe(true);
    for (const id of Object.keys(WORLDS)) expect(LOCAL_WORLDS[id], id).toBeTruthy();
  });

  it('names only pieces and parts that exist, and measures every world the part "budget" measures', () => {
    for (const [id, w] of Object.entries(LOCAL_WORLDS)) {
      for (const g of w.groups) expect(PIECES, `${id}: ${g}`).toContain(g);
      for (const part of w.parts) expect(PARTS, `${id}: ${part}`).toContain(part);
      expect(w.groups.length + w.parts.length, id).toBeGreaterThan(0);
    }
    for (const id of BUDGET_WORLDS) expect(LOCAL_WORLDS[id].parts, id).toContain('budget');
  });

  it('plays the episodes of a world by its files: its part of episodes (tools/worlds.mjs EPISODES_PASSES), no other', () => {
    for (const [id, w] of Object.entries(LOCAL_WORLDS)) {
      const own = [...new Set(EPISODES_PASSES.filter((p) => p.world === id).map((p) => p.part))];
      expect(w.parts.filter((part) => EPISODES_PASSES.some((p) => p.part === part)), id).toEqual(own);
    }
  });

  it('plays a world wherever tools/worlds.mjs has a part named after it', () => {
    for (const [id, w] of Object.entries(LOCAL_WORLDS)) {
      const named = PARTS.filter((part) => part === id || part.startsWith(`${id}-`) || part.endsWith(`-${id}`));
      for (const part of named) expect(w.parts, `${id}: ${part}`).toContain(part);
    }
  });
});

describe('a next world with a block of its own in a piece of the first world', () => {
  const texts = blockTexts(readFileSync(join(root, 'tools/shot.mjs'), 'utf8'));
  const NEXT = ['forest', 'sea', 'sweet', 'sky', 'reserve'];

  it('is told: every block that names a next world is a block of that world or one that plays shared code there', () => {
    for (const id of NEXT) for (const [name, text] of texts) {
      if (!text.includes(`'${id}'`) || PASSING.includes(name)) continue;
      expect(WORLD_BLOCKS[id] ?? [], `the block ${name} names '${id}'`).toContain(name);
    }
    for (const b of [...Object.values(WORLD_BLOCKS).flat(), ...PASSING]) expect(texts.has(b), b).toBe(true);
  });

  it('is played with them: a change of the world alone calls the pieces of its blocks, in a local run and in CI', () => {
    for (const [id, blocks] of Object.entries(WORLD_BLOCKS)) {
      const file = `src/worlds/${id}/index.ts`, plan = localPlan([file]), walk = pick([file]).walk;
      for (const b of blocks) {
        const pieces = PIECES.filter((p) => GROUPS[p].blocks.includes(b));
        expect(pieces.length, b).toBeGreaterThan(0);
        for (const p of pieces) {
          expect(plan.groups, `${id}: ${b}`).toContain(p);
          for (const size of ['mobile', 'desktop']) expect(walk, `${id}: ${b}`).toContainEqual({ size, group: p });
        }
      }
    }
    expect(localPlan(['src/worlds/sky/index.ts']).groups).toEqual(['pip-board']);
    expect(localPlan(['src/worlds/forest/index.ts']).groups).toEqual(['pip-board', 'pip2']);
  });
});

describe('tools/local-plan.mjs: the plan', () => {
  it('plays nothing for documents', () => {
    const plan = localPlan(['docs/22-finds-next.md', 'README.md']);
    expect(plan.groups).toEqual([]);
    expect(plan.parts).toEqual([]);
    expect(plan.nothing).toBe('only documents changed');
  });

  it('plays nothing when nothing differs, and says that', () => {
    expect(localPlan([]).nothing).toBe('no file differs from origin/dev');
  });

  it('plays every piece of the first world for a file of the first world, and no part of the others', () => {
    const plan = localPlan(['src/worlds/fairy/magic.ts']);
    expect(plan.groups).toEqual(PIECES);
    expect(plan.parts).toEqual([]);
    expect(plan.nothing).toBe('');
  });

  it('plays the parts of a next world for its files, in the order of tools/worlds.mjs, and no piece of the first', () => {
    const plan = localPlan(['src/worlds/sweet/index.ts', 'worlds-data/sweet/models/candy.glb']);
    expect(plan.groups).toEqual([]);
    expect(plan.parts).toEqual(['sweet-grey', 'sweet', 'sweet-seasons', 'budget', 'sweet-episodes']);
    expect(plan.worlds).toEqual(['sweet']);
  });

  it('adds up the parts of several worlds without repeating one', () => {
    const plan = localPlan(['src/worlds/forest/index.ts', 'src/worlds/hub/index.ts', 'src/worlds/probe/index.ts']);
    expect(plan.parts).toEqual(['walk', 'cache', 'transition', 'travel', 'hub', 'hub-grey', 'hub-forest', 'forest', 'forest-seasons', 'budget', 'episodes', 'episodes-2', 'tree-final']);
  });

  it('chooses nothing by a shared file: without a named piece it asks for one', () => {
    const plan = localPlan(['src/game/shop.ts', 'src/ui/strings.ts']);
    expect(plan.groups).toEqual([]);
    expect(plan.parts).toEqual([]);
    expect(plan.shared).toEqual(['src/game/shop.ts', 'src/ui/strings.ts']);
    expect(plan.nothing).toContain('only shared files changed (2) and no piece is named: add --only <pieces>');
  });

  it('plays the named pieces for shared files and tells that the rest is CI\'s', () => {
    const plan = localPlan(['src/game/shop.ts'], ['shop']);
    expect(plan.groups).toEqual(['shop']);
    expect(plan.parts).toEqual([]);
    expect(plan.nothing).toBe('');
    expect(plan.lines.join('\n')).toContain('everything else they can break is played by CI at the gate');
  });

  it('plays the named pieces and the parts of a changed world together', () => {
    const plan = localPlan(['src/game/shop.ts', 'src/worlds/sea/index.ts'], ['shop', 'collect']);
    expect(plan.groups).toEqual(['shop', 'collect']);
    expect(plan.parts).toEqual(['sea', 'sea-seasons', 'budget', 'episodes']);
  });

  it('keeps a named group that is no piece of the world', () => {
    expect(localPlan(['src/game/shop.ts'], ['tasks']).groups).toEqual(['tasks']);
    expect(localPlan(['src/worlds/fairy/index.ts'], ['tasks']).groups).toEqual([...PIECES, 'tasks']);
  });

  it('does not choose by a list it was not given', () => {
    for (const files of [null, undefined, 'src/game/shop.ts', [''], [1]]) {
      const plan = localPlan(files, ['shop']);
      expect(plan.groups).toEqual([]);
      expect(plan.nothing).toBe('the changed files are not known');
    }
  });
});

describe('tools/local-plan.mjs: --worlds', () => {
  it('reads all, none and a list, the list in the order of tools/worlds.mjs', () => {
    expect(partsOf('all')).toEqual(PARTS);
    expect(partsOf('none')).toEqual([]);
    expect(partsOf('sea, walk,sea')).toEqual(['walk', 'sea']);
  });

  it('refuses a name that is no part, and an empty list', () => {
    expect(() => partsOf('ocean')).toThrow('bad --worlds part "ocean"');
    expect(() => partsOf('all,sea')).toThrow('bad --worlds part "all"');
    expect(() => partsOf(' , ')).toThrow('--worlds needs');
  });
});

describe('tools/local-plan.mjs: the changed files', () => {
  const base = 'a'.repeat(40);
  const git = (answers) => (args) => {
    const key = args[0];
    if (!(key in answers)) throw new Error(`git ${key} failed`);
    return answers[key];
  };

  it('adds up what is committed, what is not and the new files, each once', () => {
    const r = changedLocally(git({ 'merge-base': `${base}\n`, diff: 'src/game/shop.ts\0docs/a.md\0', 'ls-files': 'tools/new.mjs\0src/game/shop.ts\0' }));
    expect(r.files).toEqual(['docs/a.md', 'src/game/shop.ts', 'tools/new.mjs']);
    expect(r.why).toContain('origin/dev (aaaaaaa)');
  });

  it('compares the files here with the ancestor, not one commit with another', () => {
    const asked = [];
    changedLocally((args) => { asked.push(args); return args[0] === 'merge-base' ? base : ''; });
    expect(asked[0]).toEqual(['merge-base', 'origin/dev', 'HEAD']);
    expect(asked[1]).toEqual(['diff', '--name-only', '--no-renames', '-z', base]);
    expect(asked[2]).toEqual(['ls-files', '--others', '--exclude-standard', '-z']);
  });

  it('does not know the files when git fails or has no ancestor', () => {
    expect(changedLocally(git({})).files).toBeNull();
    expect(changedLocally(git({ 'merge-base': 'not a commit' })).files).toBeNull();
    expect(changedLocally(git({ 'merge-base': base })).why).toContain('git failed');
  });
});

describe('tools/local-plan.mjs: the lanes of --parallel', () => {
  it('keeps the parts that make the same build anew in one lane, in their order', () => {
    const lanes = lanesOf(PARTS);
    expect(lanes).toEqual([
      ['hub-grey', 'sweet-grey', 'sky-grey', 'reserve-grey', 'budget'],
      ['hub-forest'], ['forest'], ['forest-seasons'], ['sea'], ['sea-seasons'], ['sweet'], ['sweet-seasons'], ['sky'], ['sky-late'], ['sky-seasons'], ['sky-seasons-2'], ['reserve'], ['reserve-late'], ['sweet-episodes'], ['episodes'], ['episodes-2'], ['tree-final'], ['glade'],
      ['walk', 'cache', 'transition', 'travel', 'hub'],
    ]);
  });

  it('puts every part into exactly one lane', () => {
    expect(lanesOf(PARTS).flat().sort()).toEqual([...PARTS].sort());
    expect(lanesOf(['sea', 'walk', 'sea']).flat()).toEqual(['sea', 'walk']);
  });

  it('never lets two parts of the probe build, or two of the grey one, run side by side', () => {
    const laneOf = (part) => lanesOf(PARTS).findIndex((lane) => lane.includes(part));
    const probe = PARTS.filter((p) => !NO_PROBE_PARTS.includes(p));
    expect(probe.length).toBeGreaterThan(1);
    expect(new Set(probe.map(laneOf)).size).toBe(1);
    expect(new Set([...GREY_PARTS, 'budget'].map(laneOf)).size).toBe(1);
    expect(laneOf(probe[0])).not.toBe(laneOf(GREY_PARTS[0]));
  });

  it('has no empty lane for the parts that are not asked for', () => {
    expect(lanesOf(['sea', 'budget'])).toEqual([['budget'], ['sea']]);
    expect(lanesOf([])).toEqual([]);
  });
});

// The run itself is not played in a unit test: how it reads the plan is pinned as text.
describe('tools/e2e.mjs and the local plan', () => {
  const src = readFileSync(join(root, 'tools/e2e.mjs'), 'utf8');

  it('a piece asked for alone does not bring the parts of tools/worlds.mjs; the whole world does', () => {
    expect(src).toContain("const worldsParts = opts.worlds ?? (plan ? plan.parts : opts.only.length ? [] : null);\n");
    expect(src).toContain("    if (worldsParts ? worldsParts.length : jobs.some(playsFailures)) {\n");
    expect(src).toContain("    } else if (worldsParts) skip('worlds', noWorlds);\n");
    expect(src).toContain('  const parts = worldsParts ?? PARTS, took = new Map(), bad = [];\n');
  });

  it('plays the parts one after another unless --parallel asks for more, and then by the lanes, each part with ports and a log of its own', () => {
    expect(src).toContain("worlds: null, changed: false, parallel: 1, base: '' };");
    expect(src).toContain('    const lanes = lanesOf(parts);\n');
    // as many lanes at a time as --parallel asks and the memory available holds (tools/game-wait.mjs lanesFor)
    expect(src).toContain('    atOnce = lanesFor(opts.parallel, available);\n');
    expect(src).toContain('    await Promise.all(Array.from({ length: Math.min(atOnce, lanes.length) }, runner));\n');
    expect(src).toContain("E2E_PORT: String(firstPort + 10 * (1 + PARTS.indexOf(part)))");
    expect(src).toContain("const log = aside ? join(resultsDir, `worlds-${part}.log`) : '';");
    // every child is stopped when the run ends, not only the last one started
    expect(src).toContain("process.on('exit', () => { for (const cp of children) killTree(cp, 'SIGKILL'); killTree(server, 'SIGKILL'); });");
  });

  it('--changed plays the phone size unless a size is asked for, and ends at once when there is nothing to play', () => {
    expect(src).toContain("  if (!opts.oneMode && !opts.allSizes) opts.modes = plan.allSizes ? [...ALL_MODES] : ['mobile'];\n");
    expect(src).toContain('  if (plan.nothing) process.exit(changed.files && !plan.shared.length ? 0 : 2);\n');
    expect(src).toContain("const asked = opts.only.length ? opts.only : plan ? [] : [''];");
  });
});

// ---- the layout in every size, and a command advised for a shared file (2026-12-02) ----
describe('tools/local-plan.mjs: styles and markup in every size, and what to play before a claim for a shared file', () => {
  const root2 = resolve(dirname(fileURLToPath(import.meta.url)), '..');

  it('styles and markup: the CSS of src/, index.html, the code of src/ui/ (not its unit tests)', () => {
    for (const f of ['src/style.css', 'src/ui/trade.css', 'src/game/taskviews/cpa.css', 'index.html', 'src/ui/ui.ts', 'src/ui/finds.ts']) expect(isLayout(f), f).toBe(true);
    for (const f of ['src/ui/ui.test.ts', 'src/game/trade.ts', 'tools/shot.mjs', 'public/style.css', 'docs/x.css']) expect(isLayout(f), f).toBe(false);
  });

  it('with styles or markup changed the plan says so and asks for every size; without, the phone size as before', () => {
    const layout = localPlan(['src/style.css'], ['tasks2']);
    // every size, and the phone held upright plays its own piece (tools/e2e-saves.mjs piecesOf)
    expect(layout).toMatchObject({ groups: ['tasks2', 'portrait'], allSizes: true });
    expect(layout.lines.join('\n')).toContain('styles or markup changed (src/style.css): the pieces are played in all four sizes');
    expect(localPlan(['src/game/trade.ts'], ['tasks2']).allSizes).toBe(false);
    // the pieces are still never made up: styles alone and no --only - nothing is played, and the run asks for them
    expect(localPlan(['src/style.css']).groups).toEqual([]);
  });

  it('every row of HINTS names files that are there, pieces and parts that are played, and says why', () => {
    for (const h of HINTS) {
      expect(h.why, JSON.stringify(h.files)).toBeTruthy();
      for (const f of h.files) expect(existsSync(join(root2, f)), f).toBe(true);
      for (const p of h.only ?? []) expect(PIECES, p).toContain(p);
      for (const p of h.parts ?? []) expect(PARTS, p).toContain(p);
      expect((h.only ?? []).length + (h.parts ?? []).length, h.why).toBeGreaterThan(0);
      // a file of a world is no shared file: it is played by its world, not advised
      for (const f of h.files) expect(localOwner(f), f).toBe('shared');
    }
  });

  it('the three red gates of 2026-12-01: each gets one command that would have caught it before the claim', () => {
    // «Підкажи» on a phone held upright: the panel of a task and the shared style
    const help = localPlan(['src/game/taskviews/panel.ts', 'src/style.css']);
    expect(help.advice.command).toBe('npm run e2e -- --only tasks2,tasks3,portrait --all-sizes');
    // the pack of the logic tasks in the cache of the worlds
    const pack = localPlan(['tools/world-files.mjs', 'vite.config.ts', 'src/game/pack-load.ts']);
    expect(pack.advice.command).toBe('npm run e2e -- --worlds walk,cache');
    // «↻» over «Закрити» in the parents' section
    const reset = localPlan(['src/ui/ui.ts', 'src/style.css', 'src/core/update.ts']);
    expect(reset.advice.command).toBe('npm run e2e -- --only parents-code,shop,portrait --all-sizes --worlds cache,transition');
    for (const p of [help, pack, reset]) expect(p.lines.join('\n')).toContain(`CI plays everything; before the claim I advise (`);
  });

  it('the advice is printed, not played; a model brings its own second command; no row - no advice', () => {
    const models = localPlan(['public/models/nature/tree.glb'], ['shop']);
    expect(models.groups).toEqual(['shop']);
    expect(models.advice.command).toBe('npm run e2e -- --only world1,world1b,world2,finale,shop,collect');
    expect(models.lines).toContain('and after a model was added or removed: npm run e2e -- --update-models');
    expect(localPlan(['src/core/save.ts']).advice).toBeNull();
    expect(advise(['src/core/save.ts'])).toBeNull();
    expect(localPlan(['src/core/save.ts']).lines.join('\n')).not.toContain('I advise');
  });
});

// ---- the first user's two remarks (2026-12-02): a guess of the pieces, and the base to compare with ----
describe('tools/local-plan.mjs: "maybe" pieces for a file of the game, and --base', () => {
  const root3 = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const texts = blockTexts(readFileSync(join(root3, 'tools/shot.mjs'), 'utf8'));
  const git = (answers) => (args) => { if (!(args[0] in answers)) throw new Error(`git ${args[0]} failed`); return answers[args[0]]; };

  it('reads the blocks of the walkthrough by their layout: every block of the pieces is there', () => {
    expect(texts.size).toBeGreaterThan(40);
    expect(texts.get('mystery')).toContain("if (has('mystery')) {");
  });

  it('src/game/mystery-stars.ts: the blocks that carry "mystery" (the word "stars" names too many to tell) and their pieces', () => {
    const m = maybePieces('src/game/mystery-stars.ts', texts);
    expect(m.words).toEqual(['mystery']);
    expect(m.blocks).toContain('mystery');
    expect(m.blocks).toContain('stand');
    expect(m.blocks.length).toBeLessThanOrEqual(MAYBE_MOST);
    expect(m.pieces).toContain('seasons');   // the block mystery, world1's until 2026-12-13
    expect(m.pieces).toContain('world2b');   // the stand (its mysterious star), world2's until 2026-12-08
  });

  it('a guess only for the code of src/game/, never for a test, a file of another place or a word with no block', () => {
    for (const f of ['src/game/mystery-stars.test.ts', 'src/core/save.ts', 'tools/shot.mjs', 'src/game/zzzz-qqqq.ts']) expect(maybePieces(f, texts), f).toBeNull();
    expect(maybePieces('src/game/mystery-stars.ts', new Map())).toBeNull();
  });

  it('the plan prints the guess as "maybe", next to the shared file, and plays nothing for it', () => {
    const plan = localPlan(['src/game/mystery-stars.ts'], [], undefined, texts);
    expect(plan.groups).toEqual([]);
    expect(plan.lines.find((l) => l.startsWith('maybe (src/game/mystery-stars.ts: "mystery" in the blocks '))).toMatch(/: --only [\w,-]*world2[\w,-]*seasons[\w,-]* - a guess by the name, not a rule$/);
    expect(localPlan(['src/game/mystery-stars.ts']).lines.join('\n')).not.toContain('maybe (');
  });

  it('--base: the files are counted from the common ancestor with the commit named, and the line says which', () => {
    const asked = [];
    const r = changedLocally((args) => { asked.push(args.join(' ')); return args[0] === 'merge-base' ? 'b'.repeat(40) : args[0] === 'diff' ? 'src/game/mystery-stars.ts\0' : ''; }, '4a7efb5c');
    expect(asked[0]).toBe('merge-base 4a7efb5c HEAD');
    expect(r.files).toEqual(['src/game/mystery-stars.ts']);
    expect(r.why).toContain('the common ancestor with 4a7efb5c (bbbbbbb)');
    expect(changedLocally(git({ 'merge-base': 'x' }), 'nowhere').why).toBe('no common ancestor with nowhere');
  });

  it('tools/e2e.mjs: --base goes with --changed, is said in the help, and reaches the comparison', () => {
    const src = readFileSync(join(root3, 'tools/e2e.mjs'), 'utf8');
    expect(src).toContain("if (opts.base && !opts.changed) usage('--base goes with --changed only');");
    expect(src).toContain('  --base <commit>         with --changed: compare with this commit');
    expect(src).toContain('opts.base || undefined);');
    expect(src).toContain("blockTexts(readFileSync(join(root, 'tools', 'shot.mjs'), 'utf8'))");
  });
});
