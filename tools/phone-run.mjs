// The walkthrough on the phone in one go (E2E_PHONE, tools/phone.mjs): everything that can be ready is made ready before
// the phone is reached - dist/ built from this very commit (built here when it is not), no change of the sources left
// uncommitted - and then the parts play back to back with nothing in between: the screen of the phone is held on only
// by the wake lock of a tab of ours, and a pause between two runs (2026-12-05: a probe, an edit and a build) let it go
// dark and lock. Each part writes its own journal (shots-e2e/phone-<part>.log); this prints and keeps in
// shots-e2e/phone-run.log, after each part, its result, its seconds, the lines "phone: …", "phone gate: …" and
// "phone requests: …" of a failed request, and the first errors. It stops at once - the parts after not played - on what
// is not the game's: a red line of the gate, our tab gone hidden, a window not the installed game's, the screen off or
// locked.
//   node tools/phone-run.mjs [--parts fairy-ep,episodes,sweet-episodes,tree-final] [--port 5330] [--local <cdpPort>]
// --local: a rehearsal, this machine's Chrome on a debugging port standing for the phone (E2E_PHONE=local:<port>).
// Exit code: 0 - every part passed; 1 - a part failed; 3 - stopped (see above); 2 - bad arguments or sources not ready.
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sourceCommit } from './commit.mjs';
import { PHONE_PORTS_FILE } from './phone.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The parts a run on the phone plays and the command of each (run in the root of the copy). */
export const PHONE_PARTS = {
  'fairy-ep': ['npm', ['run', 'e2e', '--', '--skip-build', '--mode', 'mobile', '--only', 'fairy-ep,fairy-ep2']],   // both pieces of the fairies' episodes
  episodes: [process.execPath, ['tools/worlds.mjs', 'dist', '--only', 'episodes']],
  'sweet-episodes': [process.execPath, ['tools/worlds.mjs', 'dist', '--only', 'sweet-episodes']],
  'tree-final': [process.execPath, ['tools/worlds.mjs', 'dist', '--only', 'tree-final']],
  // «Моя галявина» (PLAY-64): the building by taps on the phone's own cells, the smallest of all the sizes
  glade: ['npm', ['run', 'e2e', '--', '--skip-build', '--mode', 'mobile', '--only', 'glade,glade-gifts,vushko']],
};
// the final chapter at the Tree and the glade too: the content the customer publishes after the walkthrough on the phone
export const DEFAULT_PARTS = ['fairy-ep', 'episodes', 'sweet-episodes', 'tree-final', 'glade'];

/**
 * The commit a build stamped (vite.config.ts: `git rev-parse --short HEAD`, 7 characters or more) found in the text of its
 * scripts, if it is the beginning of `head` (a full number); null when none is.
 */
export function distCommit(texts, head) {
  for (const t of texts) {
    for (const m of t.matchAll(/(?<![0-9a-f])([0-9a-f]{7,40})(?![0-9a-f])/g)) if (head.startsWith(m[1])) return m[1];
  }
  return null;
}

/** Why a part's journal stops the run (not the game's), or null. */
export function stopReason(log) {
  const rules = [
    [/our tab went hidden/, 'our tab went hidden'],
    [/the phone's window is \S+/, null],
    [/to others [1-9]/, 'the gate sent messages to other tabs'],
    [/attached to others all the same [1-9]/, 'the gate attached to other tabs'],
    [/tabs of ours off our origin [1-9]/, 'a tab of ours went off our origin'],
    [/refused [1-9]/, 'the gate refused a call'],
    [/phone: the screen is off/, 'the screen is off'],
    [/phone: the phone is locked/, 'the phone is locked'],
    [/phone: our tab is not on the screen/, 'our tab is not on the screen'],
    [/phone: adb /, 'adb failed'],
    [/phone: the phone mode failed \([^)]*\)/, null],
    // an exception of the mode none of its guards caught (2026-12-05: a crash in tools/phone.mjs left the next part to stop
    // on the ports): still the mode's, not the game's
    [/^\s+at .*\/tools\/phone\.mjs:\d+/m, 'the phone mode crashed (tools/phone.mjs in the stack)'],
  ];
  for (const [re, why] of rules) { const m = log.match(re); if (m) return why ?? m[0]; }
  return null;
}

/** The lines of a part's journal worth keeping: "phone: …", "phone gate: …", failed requests of Pip, the first errors. */
export function summaryOf(log, errors = 12) {
  const lines = log.split('\n');
  const out = lines.filter((l) => /^phone: |^phone gate: |^phone requests: .*failed/.test(l));
  const at = lines.indexOf('ERRORS:');
  if (at >= 0) out.push(...lines.slice(at + 1).filter((l) => l && !l.startsWith('[')).slice(0, errors));
  return out;
}

let local = null, say = console.log;
const main = async () => {
  const args = process.argv.slice(2);
  let parts = DEFAULT_PARTS, port = 5330;
  const usage = (msg) => { console.error(`[phone-run] ${msg}\nUsage: node tools/phone-run.mjs [--parts ${DEFAULT_PARTS.join(',')}] [--port 5330] [--local <cdpPort>]`); process.exit(2); };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--parts') parts = (args[++i] ?? '').split(',').filter(Boolean);
    else if (args[i] === '--port') port = Number(args[++i]);
    else if (args[i] === '--local') local = Number(args[++i]);
    else usage(`unknown argument ${args[i]}`);
  }
  const unknown = parts.filter((p) => !PHONE_PARTS[p]);
  if (!parts.length || unknown.length) usage(`unknown part(s): ${unknown.join(', ') || '(none)'}; known: ${Object.keys(PHONE_PARTS).join(', ')}`);
  mkdirSync(join(root, 'shots-e2e'), { recursive: true });
  const journal = join(root, 'shots-e2e', 'phone-run.log');
  writeFileSync(journal, '');
  say = (s) => { console.log(`[phone-run] ${s}`); appendFileSync(journal, s + '\n'); };

  // ready before the phone: the sources committed, dist/ of this commit
  const head = sourceCommit(root);
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: root, encoding: 'utf8' }).trim();
  if (dirty) { say(`not started: changes not committed (the build would not be of ${head.slice(0, 8)}):\n${dirty}`); process.exit(2); }
  const scripts = () => existsSync(join(root, 'dist/assets')) ? readdirSync(join(root, 'dist/assets')).filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(root, 'dist/assets', f), 'utf8')) : [];
  let built = distCommit(scripts(), head);
  if (!built) {
    say(`dist of this head ${head.slice(0, 8)}: no - building it before the phone`);
    execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'ignore' });
    built = distCommit(scripts(), head);
    if (!built) { say(`not started: the build does not carry ${head.slice(0, 8)}`); process.exit(2); }
  }
  say(`dist of this head ${head.slice(0, 8)}: yes (${built}); parts: ${parts.join(', ')}; ${local ? `a rehearsal on this machine's Chrome :${local}` : 'the phone over adb'}`);
  rmPhoneRequests();

  // the parts back to back
  const env = { ...process.env, E2E_PHONE: local ? `local:${local}` : 'adb', E2E_PORT: String(port) };
  let failed = 0;
  for (const part of parts) {
    const [cmd, argv] = PHONE_PARTS[part];
    const file = join(root, 'shots-e2e', `phone-${part}.log`);
    const t0 = Date.now(); /* clock: log-time */
    const code = await new Promise((ok) => {
      const out = createWriteStream(file);
      const child = spawn(cmd, argv, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] });
      child.stdout.pipe(out, { end: false }); child.stderr.pipe(out, { end: false });
      child.on('close', (c) => { out.end(); ok(c ?? 1); });
    });
    const log = readFileSync(file, 'utf8');
    const left = leftPorts();
    say(`${part}: ${code === 0 ? 'PASSED' : 'FAILED'} in ${Math.round((Date.now() - t0) / 1000)} s (journal ${file.slice(root.length + 1)})`); /* clock: log-time */
    for (const l of summaryOf(log)) say(`  ${l}`);
    if (left) say(`  ${left}`);
    if (code !== 0) failed++;
    const stop = stopReason(log);
    if (stop) { say(`STOPPED after ${part}: ${stop} - not the game's; the parts after it not played`); done(3); }
  }
  say(failed ? `${failed} of ${parts.length} part(s) failed` : `all ${parts.length} part(s) passed`);
  done(failed ? 1 : 0);
};

/** The end: on the phone, the adb ports as they are left (each part removes its own: both lists empty). */
function done(code) {
  if (!local) {
    const list = (w) => { try { return execFileSync('adb', [w, '--list'], { encoding: 'utf8' }).trim() || 'empty'; } catch (e) { return `not read: ${e.message}`; } };
    say(`adb forward --list: ${list('forward')}; adb reverse --list: ${list('reverse')}`);
  }
  process.exit(code);
}

/**
 * The adb ports a part took and did not remove (killed outright: it removes its own on any other end), by its record
 * (PHONE_PORTS_FILE) - only those, so that the next part does not refuse ports a part of this run left. A line, or null.
 */
function leftPorts() {
  const f = join(root, PHONE_PORTS_FILE);
  if (!existsSync(f)) return null;
  let taken = {};
  try { taken = JSON.parse(readFileSync(f, 'utf8')); } catch { /* a record cut short: nothing named */ }
  const names = [];
  for (const k of ['forward', 'reverse']) for (const p of taken[k] ?? []) {
    try { execFileSync('adb', [k, '--remove', `tcp:${p}`], { stdio: 'ignore' }); names.push(`${k} tcp:${p}`); } catch { names.push(`${k} tcp:${p} (not removed)`); }
  }
  rmSync(f, { force: true });
  return `phone: the ports the part left removed: ${names.join(', ') || 'none named'}`;
}

function rmPhoneRequests() {
  const f = join(root, 'shots-e2e', 'phone-requests.log');
  if (existsSync(f)) writeFileSync(f, '');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
