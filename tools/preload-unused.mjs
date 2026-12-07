// The console warning of Chrome "The resource <url> was preloaded using link preload but not used within a few seconds
// from the window's load event": once a page loads more later (a world, its models), Chrome lists every preload still
// unused again - one per resource each time - so a document whose preloads were never taken gives the same lines over
// and over (2026-12-07, the phone, tools/tree-final.mjs: the 17 modulepreloads of dist/index.html, each 9 times in one
// half, 153 lines; the same part again 3 minutes later - none; not seen on the Mac). The warning stays a failure; this
// keeps one line a resource and a document - its repeats counted on it - and with the first of a document one line of
// what the page knows of its preloads (`preload unused: …`), so that the next time names the cause: each preload's
// entries of the resource timing (two - the preload and a second fetch: not matched; one with the status 0 - cut off),
// the service worker that controls the page, the time of the load and of the first line of the game's code (window.
// amwStartedAt, the start watchdog of index.html).

const UNUSED = /^The resource (\S+) was preloaded using link preload but not used within a few seconds/;

/** The resource of the warning of an unused preload in `text` (a console message), null for any other. */
export const unusedPreloadOf = (text) => text.match(UNUSED)?.[1] ?? null;

/** The file of an address without its folder and query (for a short line). */
const fileOf = (url) => { try { return new URL(url).pathname.split('/').pop() || url; } catch { return url; } };

/**
 * The line of what the page knew (`snap` - `preloadSnapshot` run in the page): each preload - its file and its entries of
 * the resource timing (`<initiator>/<bytes over the network>/<status>@<start>-<end> ms`, none: `no entry`), then the
 * worker, the load and the start of the code.
 */
export function snapshotLine(snap) {
  const links = snap.links.map(({ href, entries }) => `${fileOf(href)} ${entries.length ? entries.map(([who, bytes, status, start, end]) => `${who}/${bytes}/${status ?? '?'}@${start}-${end}`).join(' + ') : 'no entry'}`);
  const sw = snap.sw ? `the service worker ${fileOf(snap.sw)} controls it` : 'no service worker controls it';
  return `preload unused: ${sw}; load at ${snap.load ?? '?'} ms, the game's code began at ${snap.started ?? 'never'} ms; ${links.join('; ')}`;
}

/** Run in the page: its preloads (and `also`, the resource warned of when no link of the page names it) and what it knows of them. */
export function preloadSnapshot(also) {
  const nav = performance.getEntriesByType('navigation')[0];
  const hrefs = [...document.querySelectorAll('link[rel=modulepreload], link[rel=preload]')].map((l) => l.href);
  if (also && !hrefs.includes(also)) hrefs.push(also);
  const ms = (x) => Math.round(x);
  return {
    links: hrefs.map((href) => ({ href, entries: performance.getEntriesByName(href).map((e) => [e.initiatorType, e.transferSize, e.responseStatus ?? null, ms(e.startTime), ms(e.responseEnd)]) })),
    sw: navigator.serviceWorker?.controller?.scriptURL ?? null,
    load: nav && nav.loadEventStart ? ms(nav.loadEventStart) : null,
    started: typeof window.amwStartedAt === 'number' ? ms(window.amwStartedAt) : null,
  };
}

/**
 * The watch of a page's unused preloads: `take(text, line)` gets each console text before its caller does - true when it
 * was one of them and is taken care of: the first of a resource in a document goes to `list` as `line` (the caller's
 * line of that message), a repeat only counts on it (` (repeated N more)`); with the first of a document the line
 * `prefix + "preload unused: …"` follows when the page has answered. A new document of the page (its main frame
 * navigated) starts the count again.
 */
export function preloadWatch(page, list, prefix = '') {
  let lines = new Map(), asked = false;
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) { lines = new Map(); asked = false; } });
  return {
    take(text, line = text) {
      const url = unusedPreloadOf(text);
      if (!url) return false;
      const had = lines.get(url);
      if (had) {
        had.n++;
        list[had.at] = `${had.line} (repeated ${had.n} more)`;
        return true;
      }
      lines.set(url, { at: list.length, line, n: 0 });
      list.push(line);
      if (!asked) {
        asked = true;
        page.evaluate(preloadSnapshot, url).then((snap) => list.push(prefix + snapshotLine(snap)),
          (e) => list.push(`${prefix}preload unused: the page did not tell its preloads (${String(e.message ?? e).split('\n')[0]})`));
      }
      return true;
    },
  };
}
