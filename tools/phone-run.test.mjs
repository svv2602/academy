// The run on the phone in one go (tools/phone-run.mjs): the build of this head found, what stops it, what it keeps.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PARTS, PHONE_PARTS, distCommit, stopReason, summaryOf } from './phone-run.mjs';

const HEAD = 'd156d218a1b2c3d4e5f60718293a4b5c6d7e8f90';
const GATE = 'phone gate: tabs of ours 2, messages to ours 1438, to others 0; other targets told about 0; attached to others all the same 0; tabs of ours off our origin 0; held 0; refused 0';

describe('the run on the phone in one go', () => {
  it('knows each part it plays by default', () => {
    for (const p of DEFAULT_PARTS) expect(PHONE_PARTS[p], p).toBeTruthy();
  });
  it('finds the commit a build stamped, 7 or 8 characters, only of this head', () => {
    expect(distCommit(['x="1.0";const c="d156d21";'], HEAD)).toBe('d156d21');
    expect(distCommit(['a', 'b="d156d218"'], HEAD)).toBe('d156d218');
    expect(distCommit(['d="pCommit">d156d218</s', '${wn(e,`d156d218`)'], HEAD)).toBe('d156d218');   // as the build carries it
    expect(distCommit(['x="ad156d218"'], HEAD)).toBeNull();
    expect(distCommit(['const c="6293b588";'], HEAD)).toBeNull();
    expect(distCommit([], HEAD)).toBeNull();
  });
  it('stops on what is not the game: the gate, a hidden tab, the window, the screen; not on a red of the game', () => {
    expect(stopReason(`${GATE}\nlayout: mobile 00-start: …`)).toBeNull();
    expect(stopReason(GATE.replace('to others 0', 'to others 3'))).toMatch(/other tabs/);
    expect(stopReason(GATE.replace('all the same 0', 'all the same 1'))).toMatch(/attached/);
    expect(stopReason(GATE.replace('off our origin 0', 'off our origin 1'))).toMatch(/off our origin/);
    expect(stopReason(GATE.replace('refused 0', 'refused 2'))).toMatch(/refused/);
    expect(stopReason('phone: our tab went hidden at drawing, 40 s')).toMatch(/hidden/);
    expect(stopReason("phone: the phone's window is 784x297, not 832x384, at drawing, 6 s")).toBe("the phone's window is 784x297,");
    expect(stopReason('Error: phone: the screen is off - unlock it')).toMatch(/screen is off/);
    expect(stopReason('Error: phone: adb shell dumpsys power: spawnSync adb ENOBUFS')).toMatch(/adb/);
    expect(stopReason('phone: the phone mode failed (after a session of ours ended): x is not defined')).toBe('phone: the phone mode failed (after a session of ours ended)');
    expect(stopReason("ReferenceError: Cannot access 'fit' before initialization\n    at Object.fit (file:///w/tools/phone.mjs:429:41)")).toMatch(/crashed/);
    expect(stopReason('    at main (file:///w/tools/shot.mjs:10:1)')).toBeNull();
  });
  it('keeps the phone lines, failed requests of Pip and the first errors', () => {
    const log = ['phone: SM-S906B, …', 'block x: 3s', GATE, 'phone requests: 14:08:05.482 page: asks /models/pip/airship.glb', 'phone requests: 14:08:06.000 page: /models/pip/airship.glb failed: net::ERR_FAILED', 'ERRORS:', 'layout: mobile 00-start: a', '[e2e] walkthrough …'].join('\n');
    expect(summaryOf(log)).toEqual(['phone: SM-S906B, …', GATE, 'phone requests: 14:08:06.000 page: /models/pip/airship.glb failed: net::ERR_FAILED', 'layout: mobile 00-start: a']);
  });
});
