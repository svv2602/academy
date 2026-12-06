// A request the browser itself cancelled is not a failure of the game: tools/shot.mjs has said so from the start (its
// list `cancelled`, printed at the end as "cancelled (not an error)"), tools/update.mjs since 2026-12-06.

/**
 * The browser's own word for a request it dropped because nothing needed it any more: the page navigated or reloaded
 * while the request was on its way, a sound was stopped or replaced while still loading, a page closed in the middle of
 * the service worker's precache. Chrome also drops a page's modulepreload of its own scripts around a navigation of a
 * page its service worker controls: 2026-12-05, CI 47475314495, player-*.js and say-later-*.js of a page of the step
 * "update", which lived on and passed every check after it. The request does not tell whether its page lived: a page
 * that did not fails at the next wait for it, as before.
 */
export const CANCELLED = 'net::ERR_ABORTED';

/** Whether a failed request (its `failure().errorText`) is one the browser cancelled itself. */
export const cancelledByBrowser = (errorText) => errorText === CANCELLED;

/**
 * The line of a request the browser cancelled: its page, the step of the scenario, its address, and how long after the
 * page's last navigation began (`nav` - the number of that navigation, 0 when none was seen; `ms` - since it began).
 */
export function cancelLine({ page, step, url, nav, ms }) {
  const when = nav ? `${ms} ms after its navigation #${nav} began` : 'no navigation of the page seen';
  return `cancelled by the browser (not an error): ${page}, step "${step}": ${url} - ${when}`;
}

/**
 * The handler of `requestfailed` of a page of tools/update.mjs. A request of another origin is not ours; one failed with
 * `cut.text` after the scenario cut the network on purpose (`cut.was`) is excused and counted; one the browser cancelled
 * is told (`say`) and kept in `cancelled`; any other is a failure (`fail`). `name` - the page, `log` - its navigations
 * (`began`, the number of the last one, `beganAt`, when it began by `now()`), `step()` - the step under way.
 */
export function failedRequest({ name, log, own, cut, step, cancelled, fail, say, now }) {
  return (r) => {
    if (!own(r.url())) return;
    const why = r.failure()?.errorText ?? '';
    if (cut.was && why.includes(cut.text)) { cut.excused++; return; }
    if (cancelledByBrowser(why)) {
      const line = cancelLine({ page: name, step: step(), url: r.url(), nav: log.began ?? 0, ms: log.began ? now() - log.beganAt : 0 });
      cancelled.push(line);
      say(line);
      return;
    }
    fail(`${name}: request failed: ${r.url()} (${why})`);
  };
}
