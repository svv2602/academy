import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CANCELLED, cancelLine, cancelledByBrowser, failedRequest } from './cancelled.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const source = (f) => readFileSync(join(here, f), 'utf8');

/** A handler of a page "build B" in step 6, its navigation #2 begun at 1000, the clock at 1140; what it did. */
function page({ cutWas = false } = {}) {
  const seen = { failed: [], said: [], cancelled: [], cut: { was: cutWas, excused: 0, text: 'ERR_INTERNET_DISCONNECTED' } };
  const handle = failedRequest({
    name: 'build B', log: { began: 2, beganAt: 1000 }, own: (u) => u.startsWith('http://127.0.0.1:1/'), cut: seen.cut,
    step: () => '6. the start screen of build B takes build C', cancelled: seen.cancelled,
    fail: (m) => seen.failed.push(m), say: (l) => seen.said.push(l), now: () => 1140,
  });
  const request = (url, errorText) => handle({ url: () => url, failure: () => ({ errorText }) });
  return { seen, request };
}

describe('a request the browser cancelled (tools/cancelled.mjs)', () => {
  it('is net::ERR_ABORTED only: any other failure of a request is a failure', () => {
    expect(cancelledByBrowser('net::ERR_ABORTED')).toBe(true);
    for (const why of ['net::ERR_FAILED', 'net::ERR_INTERNET_DISCONNECTED', 'net::ERR_CONNECTION_REFUSED', 'net::ERR_ABORTED ', '', undefined]) {
      expect(cancelledByBrowser(why), String(why)).toBe(false);
    }
  });

  it('is told with its page, its step and the time since the page\'s navigation began', () => {
    expect(cancelLine({ page: 'build B', step: '6. the start screen of build B', url: 'http://127.0.0.1:1/assets/player-x.js', nav: 2, ms: 140 }))
      .toBe('cancelled by the browser (not an error): build B, step "6. the start screen of build B": http://127.0.0.1:1/assets/player-x.js - 140 ms after its navigation #2 began');
    expect(cancelLine({ page: 'build A', step: '1. build A', url: 'u', nav: 0, ms: 0 })).toMatch(/- no navigation of the page seen$/);
  });

  it('a page of tools/update.mjs: a cancelled request is told and kept, not a failure', () => {
    const { seen, request } = page();
    request('http://127.0.0.1:1/assets/player-x.js', 'net::ERR_ABORTED');
    expect(seen.failed).toEqual([]);
    expect(seen.said).toEqual(['cancelled by the browser (not an error): build B, step "6. the start screen of build B takes build C": http://127.0.0.1:1/assets/player-x.js - 140 ms after its navigation #2 began']);
    expect(seen.cancelled).toEqual(seen.said);
  });

  it('a page of tools/update.mjs: any other failure of its own request is a failure; another origin\'s is not ours', () => {
    const { seen, request } = page();
    request('http://127.0.0.1:1/assets/player-x.js', 'net::ERR_FAILED');
    request('http://127.0.0.1:1/index.html', 'net::ERR_INTERNET_DISCONNECTED');
    request('https://elsewhere.example/x.js', 'net::ERR_FAILED');
    expect(seen.failed).toEqual([
      'build B: request failed: http://127.0.0.1:1/assets/player-x.js (net::ERR_FAILED)',
      'build B: request failed: http://127.0.0.1:1/index.html (net::ERR_INTERNET_DISCONNECTED)',
    ]);
    expect(seen.said).toEqual([]);
  });

  it('a page of tools/update.mjs: once the network was cut on purpose, its error is excused and counted', () => {
    const { seen, request } = page({ cutWas: true });
    request('http://127.0.0.1:1/worlds/forest.js', 'net::ERR_INTERNET_DISCONNECTED');
    expect(seen.failed).toEqual([]);
    expect(seen.cut.excused).toBe(1);
  });

  // 2026-12-05: tools/update.mjs failed on a cancel that tools/shot.mjs had let pass from the start - one rule for both
  it('is the rule of tools/shot.mjs and of tools/update.mjs alike', () => {
    expect(source('shot.mjs')).toContain(`if (why === '${CANCELLED}') { cancelled.push(r.url()); return; }`);
    const update = source('update.mjs');
    expect(update).toContain("page.on('requestfailed', failedRequest({");
    expect(update.match(/page\.on\('requestfailed'/g)).toHaveLength(1);
    expect(update, 'tools/update.mjs has its own literal of the cancel').not.toMatch(/['"`]net::ERR_ABORTED['"`]/);
  });
});
