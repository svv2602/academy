/**
 * A list that scrolls inside its card (class `scroll-area`: the shop's tiles, the parents' skills and report) shows
 * that there is more below: the class `more` while it is not scrolled to its end - its last line fades out
 * (src/style.css `.scroll-area.more`). The layout check of tools/shot.mjs requires it of every area that scrolls
 * (PLAY-67, the lead's word of 2026-12-06: a list of any length, and the adult sees it goes on).
 */
export function scrollCue(el: HTMLElement | null): void {
  if (!el) return;
  const look = () => el.classList.toggle('more', el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  if (el.dataset.cue !== '1') {
    el.dataset.cue = '1';
    el.addEventListener('scroll', look, { passive: true });
    // the size of the card changes with the window (a phone turned) and with fonts coming in late
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(look).observe(el);
  }
  look();
}
