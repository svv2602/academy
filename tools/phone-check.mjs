// The gate of tools/phone.mjs tried without a phone: a Chrome of this machine with a debugging port stands for the
// phone's, a tab of another origin opened before the run stands for the game the customer installed (its save in
// localStorage). Playwright then goes through the gate as tools/shot.mjs does on the phone: a tab of ours, the
// walkthrough's init scripts (a save written, a hold), a route that cuts every other origin off, a reload, a second tab
// of ours, closed. After it the other tab must be as it was: its localStorage untouched, the same document (not
// reloaded: its load counter on the server is 1), alive; the gate sent it nothing and never attached to it.
//   node tools/phone-check.mjs             exits 0 with "[phone-check] PASSED", or 1 with what went wrong
// Not a unit test: it needs Chrome (tools/chrome.mjs).

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromePath } from './chrome.mjs';
import { startGate, phoneBrowser, phoneTabs, tabsLine } from './phone.mjs';

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const problems = [];
const loads = { theirs: 0, ours: 0 };

// two origins: "theirs" (the installed game) and "ours" (the build of the walkthrough)
const serve = (name, body) => new Promise((ok) => {
  const s = createServer((req, res) => {
    if (req.url === '/' || req.url.startsWith('/?')) loads[name]++;
    res.writeHead(200, { 'content-type': 'text/html' }).end(body);
  });
  s.listen(0, '127.0.0.1', () => ok(s));
});
const theirs = await serve('theirs', '<!doctype html><title>theirs</title><script>localStorage.setItem("amw-save", "THEIR SAVE"); window.born = Date.now();</script>');
const ours = await serve('ours', '<!doctype html><title>ours</title><p>ours</p>');
const theirsUrl = `http://127.0.0.1:${theirs.address().port}/`;     // another origin than localhost:<port>
const origin = `http://localhost:${ours.address().port}`;

const dir = mkdtempSync(join(tmpdir(), 'phone-check-'));
const cdpPort = 9500 + Math.floor(Math.random() * 400);
const chrome = spawn(chromePath(), ['--headless=new', `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
let gate = null, browser = null;
try {
  let up = null;
  for (let i = 0; i < 50 && !up; i++) { up = await phoneBrowser(cdpPort).catch(() => null); if (!up) await sleep(200); }
  if (!up) throw new Error('Chrome did not open its debugging port');
  // their tab, opened by "a person" (not through the gate)
  await fetch(`http://127.0.0.1:${cdpPort}/json/new?${encodeURIComponent(theirsUrl)}`, { method: 'PUT' });
  await sleep(1000);
  const them = (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).find((t) => t.url.startsWith(theirsUrl));
  if (!them) throw new Error('their tab did not open');
  // reads their tab directly (as a person would look at it), outside the gate
  const look = async () => {
    const ws = new WebSocket(them.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${cdpPort}`));
    await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = () => bad(new Error('their tab is gone')); });
    const r = await new Promise((ok) => { ws.onmessage = (m) => ok(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'JSON.stringify({ save: localStorage.getItem("amw-save"), keys: Object.keys(localStorage).length, born: window.born, hold: sessionStorage.getItem("amw-gift-hold") })', returnByValue: true } })); });
    ws.close();
    return JSON.parse(r.result.result.value);
  };
  const before = await look();

  gate = await startGate(up.ws, origin, { log: (s) => console.log(s) });
  console.log(tabsLine({ model: 'this Mac', browser: up.browser, tabs: await phoneTabs(cdpPort), origin }));
  browser = await chromium.connectOverCDP(gate.endpoint);
  const ctx = browser.contexts()[0];
  if (!ctx) throw new Error('no context through the gate');
  if (ctx.pages().length) problems.push(`Playwright sees ${ctx.pages().length} page(s) it did not open: ${ctx.pages().map((p) => p.url()).join(', ')}`);
  // what the walkthrough does to a context: init scripts and a route that cut off other origins
  await ctx.addInitScript(() => { localStorage.setItem('amw-save', 'THE WALKTHROUGH\'S SAVE'); sessionStorage.setItem('amw-gift-hold', '1'); });
  await ctx.route((u) => new URL(u.href).origin !== origin, (r) => r.abort());
  const page = await ctx.newPage();
  await page.goto(`${origin}/?debug`);
  if ((await page.evaluate(() => localStorage.getItem('amw-save'))) !== 'THE WALKTHROUGH\'S SAVE') problems.push('the init script did not run in our tab');
  await page.reload();
  const blocked = await page.evaluate((u) => fetch(u).then(() => 'reached', () => 'cut off'), theirsUrl);
  if (blocked !== 'cut off') problems.push(`our tab reached another origin: ${blocked}`);
  await page.touchscreen.tap(10, 10).catch(() => {});   // a touch (the phone's way): our tab only
  const second = await ctx.newPage();
  await second.goto(`${origin}/`);
  await second.close();
  if (ctx.pages().some((p) => p.url().startsWith(theirsUrl))) problems.push('Playwright came to see their tab');
  await browser.close();      // over CDP: disconnects (the gate answers Browser.close itself)
  browser = null;
  await sleep(500);

  const after = await look();
  const r = gate.gate.report();
  console.log(`[phone-check] their tab before: ${JSON.stringify(before)}; after: ${JSON.stringify(after)}`);
  console.log(`[phone-check] gate: tabs of ours ${r.ours}, messages to ours ${r.sentToOurs}, to others ${r.sentToOthers}; others seen: ${r.others.join(', ') || 'none'}; attached to others all the same: ${r.foreign.length}; held ${r.held}; refused: ${r.refused.map(([m, w]) => `${m} (${w})`).join('; ') || 'none'}`);
  console.log(`[phone-check] loads: theirs ${loads.theirs}, ours ${loads.ours}`);
  if (after.save !== 'THEIR SAVE' || after.keys !== before.keys || after.hold !== null) problems.push(`their storage changed: ${JSON.stringify(after)}`);
  if (after.born !== before.born || loads.theirs !== 1) problems.push(`their tab was reloaded (loads ${loads.theirs}, born ${before.born} -> ${after.born})`);
  if (r.sentToOthers || r.foreign.length) problems.push(`the gate sent ${r.sentToOthers} message(s) to other tabs, attached to ${r.foreign.length}`);
  if (!r.ours) problems.push('no tab of ours went through the gate');
  const alive = (await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json()).some((t) => t.id === them.id);
  if (!alive) problems.push('their tab is gone');
} catch (e) {
  problems.push(e.stack ?? String(e));
} finally {
  await browser?.close().catch(() => {});
  await gate?.close();
  chrome.kill();
  theirs.close(); ours.close();
  await sleep(300);
  rmSync(dir, { recursive: true, force: true });
}
if (problems.length) { for (const p of problems) console.log(`[phone-check] ${p}`); console.log('[phone-check] FAILED'); process.exit(1); }
console.log('[phone-check] PASSED');
