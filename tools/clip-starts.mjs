// What the walkthrough counts of the voice in the page, installed before its first script (tools/shot.mjs `addInitScript`:
// the function goes to the page as text, so it uses nothing from this module).
//   __started  the last eight Audio elements started: whether a spoken line is sounding;
//   __starts   how many times each line was said, by its name; __plays the serial number of every start (on the element: __n);
//   __loud     the clips started with a volume above zero: none of them in a walkthrough without the voice.
// A clip that gives no sign of life in 6 s is asked for once more by the game (src/core/voice.ts playClip, written to
// `voiceLog.trouble` with `then: 'retry'` just before): the line is the same, said once. Counted as two, it made «the
// party: called 2 times, once expected» out of a slow runner (2026-12-23, desktop pip2).
export function countStarts() {
  const play = HTMLMediaElement.prototype.play, started = window.__started = [], starts = window.__starts = {};
  window.__plays = 0;
  window.__loud = [];
  const name = (clip) => clip.split('@')[0];   // a character's clip `<key>@<voice>` (VOICE-10) counts as its line `<key>`
  window.__clip = (a) => name(decodeURIComponent((a.src.match(/voice\/(.+)\.mp3/) ?? [])[1] ?? ''));
  let seen = 0;
  /** Is this start the game's second try of the clip `id`? Every trouble is looked at once. */
  const retry = (id) => {
    const trouble = window.__game?.voice?.trouble ?? [], fresh = trouble.slice(seen);
    seen = trouble.length;
    return fresh.some((t) => t.then === 'retry' && name(t.clip) === id);
  };
  HTMLMediaElement.prototype.play = function () {
    started.push(this); if (started.length > 8) started.shift();
    const id = window.__clip(this);
    if (!retry(id)) starts[id] = (starts[id] ?? 0) + 1;
    this.__n = ++window.__plays;
    if (this.volume > 0 && !this.muted) window.__loud.push(id);
    return play.call(this);
  };
}
