// The gate in front of the phone's Chrome (tools/phone.mjs): closed by default, only our tabs, nothing for the installed game.
import { describe, expect, it } from 'vitest';
import { BROWSER_ANSWERED, BROWSER_METHODS, DENIED_IN_SESSION, Gate, PHONE_CDP_PORT, gateLine, guardedInit, ofOrigin, originOf, portProblems, screenState, tabsLine } from './phone.mjs';

const ORIGIN = 'http://localhost:5330';
const INSTALLED = 'https://svv2602.github.io/academy/';
/** A gate with one tab of ours attached: its target 'T1', its session 'S1'. */
function withTab() {
  const g = new Gate(ORIGIN);
  g.client({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank' } });
  g.phone({ id: 1, result: { targetId: 'T1' } });
  g.phone({ method: 'Target.attachedToTarget', params: { sessionId: 'S1', targetInfo: { targetId: 'T1', type: 'page', url: 'about:blank' }, waitingForDebugger: false } });
  return g;
}

describe('tools/phone.mjs: the gate', () => {
  it('our origin is exactly http://localhost:<port>', () => {
    expect(() => new Gate('http://localhost:5330')).not.toThrow();
    for (const o of ['https://svv2602.github.io', 'http://127.0.0.1:5330', 'http://localhost', '*', '']) expect(() => new Gate(o), o).toThrow(/exactly/);
    expect(ofOrigin('http://localhost:5330/?debug', ORIGIN)).toBe(true);
    expect(ofOrigin('about:blank', ORIGIN)).toBe(true);
    for (const u of [INSTALLED, 'http://localhost:5331/', 'http://localhost.evil:5330/']) expect(ofOrigin(u, ORIGIN), u).toBe(false);
  });

  it('the browser-level auto-attach never reaches the phone: the gate answers it, Chrome attaches to no tab by itself', () => {
    const g = new Gate(ORIGIN);
    for (const method of BROWSER_ANSWERED) {
      const r = g.client({ id: 7, method, params: { autoAttach: true, waitForDebuggerOnStart: true, flatten: true } });
      expect(r.toPhone, method).toEqual([]);
      expect(r.toClient, method).toEqual([{ id: 7, result: {} }]);
    }
  });

  it('a browser-level method not on the white list is refused, not passed', () => {
    const g = new Gate(ORIGIN);
    for (const method of ['Storage.clearCookies', 'Network.clearBrowserCache', 'Browser.crash', 'Target.exposeDevToolsProtocol', 'Browser.setDownloadBehavior2', 'SystemInfo.getInfo']) {
      const r = g.client({ id: 3, method, params: {} });
      expect(r.toPhone, method).toEqual([]);
      expect(r.toClient[0].error.message, method).toMatch(/refused by the phone gate/);
    }
    expect(BROWSER_METHODS).not.toContain('Target.setAutoAttach');
  });

  it('a tab of ours is one the walkthrough creates; its answer waits for the attachment the gate asks for by its id', () => {
    const g = new Gate(ORIGIN);
    expect(g.client({ id: 1, method: 'Target.createTarget', params: { url: 'about:blank' } }).toPhone).toHaveLength(1);
    const answered = g.phone({ id: 1, result: { targetId: 'T1' } });
    expect(answered.toClient).toEqual([]);
    expect(answered.toPhone).toEqual([expect.objectContaining({ method: 'Target.attachToTarget', params: { targetId: 'T1', flatten: true } })]);
    const att = g.phone({ method: 'Target.attachedToTarget', params: { sessionId: 'S1', targetInfo: { targetId: 'T1', type: 'page', url: 'about:blank' }, waitingForDebugger: false } });
    expect(att.toClient.map((m) => m.method ?? `answer ${m.id}`)).toEqual(['Target.attachedToTarget', 'answer 1']);
    // a tab of another origin, or in another browser context, is not created
    for (const params of [{ url: INSTALLED }, { url: 'http://localhost:5331/' }, { url: 'about:blank', browserContextId: 'X' }]) {
      expect(g.client({ id: 2, method: 'Target.createTarget', params }).toPhone, JSON.stringify(params)).toEqual([]);
    }
  });

  it('the installed game is never told about, never attached, never sent a command', () => {
    const g = withTab();
    const theirs = { targetId: 'GAME', type: 'page', url: INSTALLED };
    for (const method of ['Target.targetCreated', 'Target.targetInfoChanged']) expect(g.phone({ method, params: { targetInfo: theirs } }).toClient, method).toEqual([]);
    expect(g.phone({ method: 'Target.targetDestroyed', params: { targetId: 'GAME' } }).toClient).toEqual([]);
    // the walkthrough cannot reach it by its id or its session
    for (const method of ['Target.attachToTarget', 'Target.closeTarget', 'Target.activateTarget', 'Target.getTargetInfo']) {
      expect(g.client({ id: 9, method, params: { targetId: 'GAME', flatten: true } }).toPhone, method).toEqual([]);
    }
    expect(g.client({ id: 10, sessionId: 'S-GAME', method: 'Runtime.evaluate', params: { expression: 'localStorage.clear()' } }).toPhone).toEqual([]);
    // a list of the targets holds ours only
    g.client({ id: 11, method: 'Target.getTargets', params: {} });
    const list = g.phone({ id: 11, result: { targetInfos: [theirs, { targetId: 'T1', type: 'page', url: ORIGIN + '/' }] } });
    expect(list.toClient[0].result.targetInfos.map((t) => t.targetId)).toEqual(['T1']);
    // attached all the same (it should not be): let run and left at once, not passed on, counted
    const forced = g.phone({ method: 'Target.attachedToTarget', params: { sessionId: 'S-GAME', targetInfo: theirs, waitingForDebugger: true } });
    expect(forced.toClient).toEqual([]);
    expect(forced.toPhone.map((m) => m.method)).toEqual(['Runtime.runIfWaitingForDebugger', 'Target.detachFromTarget']);
    expect(g.phone({ sessionId: 'S-GAME', method: 'Runtime.consoleAPICalled', params: {} }).toClient).toEqual([]);
    const r = g.report();
    expect(r.sentToOthers).toBe(0);
    expect(r.foreign).toEqual(['game']);
    expect(r.others).toEqual(['game']);
  });

  it('in a session of ours: anything of the page, but nothing that clears or acts beyond one origin', () => {
    const g = withTab();
    expect(g.client({ id: 20, sessionId: 'S1', method: 'Runtime.evaluate', params: {} }).toPhone).toHaveLength(1);
    const auto = g.client({ id: 21, sessionId: 'S1', method: 'Target.setAutoAttach', params: { autoAttach: true, flatten: true } }).toPhone;
    expect(auto).toHaveLength(1);
    // the service worker is left out of our tab's auto-attach: Chrome runs it alone (caught and left, its install was lost)
    expect(auto[0].params.filter).toEqual([{ type: 'service_worker', exclude: true }, { type: 'shared_worker', exclude: true }, {}]);
    for (const method of DENIED_IN_SESSION) expect(g.client({ id: 22, sessionId: 'S1', method, params: {} }).toPhone, method).toEqual([]);
    expect(g.client({ id: 23, sessionId: 'S1', method: 'Storage.clearDataForOrigin', params: { origin: 'https://svv2602.github.io', storageTypes: 'all' } }).toPhone).toEqual([]);
    expect(g.client({ id: 24, sessionId: 'S1', method: 'Storage.clearDataForOrigin', params: { origin: ORIGIN, storageTypes: 'all' } }).toPhone).toHaveLength(1);
    expect(g.client({ id: 25, method: 'Storage.clearDataForOrigin', params: { origin: ORIGIN + '/', storageTypes: 'all' } }).toPhone).toEqual([]);
    expect(g.client({ id: 26, method: 'Storage.clearDataForOrigin', params: { origin: ORIGIN, storageTypes: 'all' } }).toPhone).toHaveLength(1);
  });

  it('permissions only for our origin, never for all of Chrome', () => {
    const g = new Gate(ORIGIN);
    for (const method of ['Browser.grantPermissions', 'Browser.setPermission', 'Browser.resetPermissions']) {
      expect(g.client({ id: 1, method, params: { permissions: ['clipboardReadWrite'] } }).toPhone, method).toEqual([]);
      expect(g.client({ id: 2, method, params: { origin: 'https://svv2602.github.io' } }).toPhone, method).toEqual([]);
      expect(g.client({ id: 3, method, params: { origin: ORIGIN } }).toPhone, method).toHaveLength(1);
    }
  });

  it('a child of our tab (a worker) is ours; a popup our page opens on our origin is ours', () => {
    const g = withTab();
    const child = g.phone({ sessionId: 'S1', method: 'Target.attachedToTarget', params: { sessionId: 'S2', targetInfo: { targetId: 'W1', type: 'worker', url: ORIGIN + '/w.js' } } });
    expect(child.toClient).toHaveLength(1);
    expect(g.client({ id: 30, sessionId: 'S2', method: 'Runtime.enable', params: {} }).toPhone).toHaveLength(1);
    const popup = g.phone({ method: 'Target.targetCreated', params: { targetInfo: { targetId: 'T2', type: 'page', url: ORIGIN + '/', openerId: 'T1' } } });
    expect(popup.toPhone.map((m) => m.method)).toEqual(['Target.attachToTarget']);
    const strange = g.phone({ method: 'Target.targetCreated', params: { targetInfo: { targetId: 'T3', type: 'page', url: INSTALLED, openerId: 'T1' } } });
    expect(strange.toPhone).toEqual([]);
  });

  it('the line about the tabs names their origins, not their paths', () => {
    expect(originOf('https://svv2602.github.io/academy/?x=1')).toBe('https://svv2602.github.io');
    expect(originOf('chrome://newtab/')).toBe('chrome://newtab');
    const line = tabsLine({ model: 'SM-S901B', browser: 'Chrome/143', origin: ORIGIN, tabs: [
      { type: 'page', origin: 'https://svv2602.github.io' }, { type: 'page', origin: ORIGIN }, { type: 'service_worker', origin: 'https://svv2602.github.io' }] });
    expect(line).toBe('phone: SM-S901B, Chrome/143; tabs seen 2, ours 1; others 1, never attached; the installed game among them: yes; 1 target(s) not a tab (workers, the browser\'s own), never attached; our origin http://localhost:5330');
  });

  it('an init script of the walkthrough runs on our origin only (the second line), with its argument', () => {
    const run = (content, at) => { const store = {}; new Function('location', 'localStorage', content)({ origin: at }, { setItem: (k, v) => { store[k] = v; } }); return store; };
    const save = guardedInit((s) => { localStorage.setItem('amw-save', s); }, '{"v":5}', ORIGIN);
    expect(run(save.content, ORIGIN)).toEqual({ 'amw-save': '{"v":5}' });
    expect(run(save.content, 'https://svv2602.github.io')).toEqual({});
    expect(run(save.content, 'http://localhost:5331')).toEqual({});
    const text = guardedInit({ content: "localStorage.setItem('x', '1')" }, undefined, ORIGIN);
    expect(run(text.content, 'https://svv2602.github.io')).toEqual({});
    expect(run(text.content, ORIGIN)).toEqual({ x: '1' });
  });

  it('a locked phone or a dark screen is not got round: the run refuses', () => {
    expect(screenState('mWakefulness=Awake', 'isKeyguardShowing=false')).toBe(null);
    expect(screenState('mWakefulness=Asleep', '')).toMatch(/off/);
    expect(screenState('mWakefulness=Awake', 'mShowingLockscreen=true')).toMatch(/locked/);
  });

  it('a session on the browser itself (Playwright\'s newCDPSession) keeps the rules of the browser level', () => {
    const g = withTab();
    expect(g.client({ id: 40, method: 'Target.attachToBrowserTarget', params: {} }).toPhone).toHaveLength(1);
    // Chrome tells of it as an attachment to the target of the browser, then answers: neither is taken for a stranger
    const ev = g.phone({ method: 'Target.attachedToTarget', params: { sessionId: 'B1', targetInfo: { targetId: 'BROWSER', type: 'browser', url: '' }, waitingForDebugger: false } });
    expect(ev).toEqual({ toPhone: [], toClient: [expect.objectContaining({ method: 'Target.attachedToTarget' })] });
    g.phone({ id: 40, result: { sessionId: 'B1' } });
    expect(g.report().foreign).toEqual([]);
    expect(g.client({ id: 41, sessionId: 'B1', method: 'Target.attachToTarget', params: { targetId: 'T1', flatten: true } }).toPhone).toHaveLength(1);
    expect(g.client({ id: 42, sessionId: 'B1', method: 'Target.attachToTarget', params: { targetId: 'GAME', flatten: true } }).toPhone).toEqual([]);
    expect(g.client({ id: 43, sessionId: 'B1', method: 'Target.setAutoAttach', params: { autoAttach: true } })).toEqual({ toPhone: [], toClient: [{ id: 43, sessionId: 'B1', result: {} }] });
    expect(g.client({ id: 44, sessionId: 'B1', method: 'Storage.clearCookies', params: {} }).toPhone).toEqual([]);
    // a browser session inside a browser session is not given
    expect(g.client({ id: 45, sessionId: 'B1', method: 'Target.attachToBrowserTarget', params: {} }).toPhone).toEqual([]);
    const att = g.phone({ sessionId: 'B1', method: 'Target.attachedToTarget', params: { sessionId: 'S9', targetInfo: { targetId: 'T1', type: 'page', url: ORIGIN + '/' } } });
    expect(att.toClient).toHaveLength(1);
    expect(g.client({ id: 46, sessionId: 'S9', method: 'Runtime.evaluate', params: {} }).toPhone).toHaveLength(1);
    const theirs = g.phone({ sessionId: 'B1', method: 'Target.attachedToTarget', params: { sessionId: 'S10', targetInfo: { targetId: 'GAME', type: 'page', url: INSTALLED } } });
    expect(theirs.toClient).toEqual([]);
  });

  it('the service worker of our origin under our tab is let run; a detach of a session of ours that has ended is answered', () => {
    const g = withTab();
    const sw = g.phone({ sessionId: 'S1', method: 'Target.attachedToTarget', params: { sessionId: 'SW1', targetInfo: { targetId: 'W9', type: 'service_worker', url: ORIGIN + '/sw.js' }, waitingForDebugger: true } });
    expect(sw.toClient).toHaveLength(1);
    expect(sw.toPhone).toEqual([expect.objectContaining({ method: 'Runtime.runIfWaitingForDebugger', sessionId: 'SW1' })]);
    g.phone({ method: 'Target.detachedFromTarget', params: { sessionId: 'S1' } });
    expect(g.client({ id: 50, method: 'Target.detachFromTarget', params: { sessionId: 'S1' } })).toEqual({ toPhone: [], toClient: [{ id: 50, result: {} }] });
    expect(g.client({ id: 51, method: 'Target.detachFromTarget', params: { sessionId: 'S-GAME' } }).toClient[0].error).toBeTruthy();
  });

  it('nothing the gate prints names a tab of the customer: numbers only, and whether the installed game is among them', () => {
    const PRIVATE = ['https://mail.example.org/inbox?u=1', 'https://bank.example.com/', 'chrome://history/'];
    const g = withTab(), said = [];
    const keep = (r) => { for (const m of r.toClient) said.push(JSON.stringify(m.error ?? '')); };
    PRIVATE.forEach((url, i) => {
      g.phone({ method: 'Target.targetCreated', params: { targetInfo: { targetId: `P${i}`, type: 'page', url } } });
      g.phone({ method: 'Target.attachedToTarget', params: { sessionId: `PS${i}`, targetInfo: { targetId: `P${i}`, type: 'page', url }, waitingForDebugger: false } });
      keep(g.client({ id: 60 + i, method: 'Target.createTarget', params: { url } }));
      keep(g.client({ id: 70 + i, method: 'Browser.grantPermissions', params: { origin: new URL(url).origin, permissions: [] } }));
      keep(g.client({ id: 80 + i, sessionId: 'S1', method: 'Storage.clearDataForOrigin', params: { origin: new URL(url).origin, storageTypes: 'all' } }));
    });
    g.phone({ method: 'Target.targetCreated', params: { targetInfo: { targetId: 'GAME', type: 'page', url: INSTALLED } } });
    said.push(gateLine(g.report()));
    said.push(tabsLine({ model: 'SM-S901B', browser: 'Chrome/143', origin: ORIGIN, tabs: [...PRIVATE, INSTALLED].map((u) => ({ type: 'page', origin: originOf(u) })) }));
    const text = said.join('\n');
    for (const u of [...PRIVATE, INSTALLED]) expect(text, u).not.toContain(new URL(u).host || u);
    expect(text).not.toMatch(/https?:\/\/(?!localhost:5330)/);
    expect(text).toMatch(/the installed game among them/);
  });

  it('the adb ports: the build within 5300-5399, nothing adb maps already taken or removed', () => {
    expect(PHONE_CDP_PORT).not.toBe(9333);
    expect(portProblems(5330, PHONE_CDP_PORT, 'R58 tcp:9333 localabstract:chrome_devtools_remote', 'host-12 tcp:4400 tcp:4400\nhost-12 tcp:4440 tcp:4440')).toEqual([]);
    expect(portProblems(4183, PHONE_CDP_PORT, '', '')).toEqual([expect.stringMatching(/not in 5300-5399/)]);
    expect(portProblems(5330, PHONE_CDP_PORT, `R58 tcp:${PHONE_CDP_PORT} localabstract:x`, 'host-12 tcp:5330 tcp:5330')).toHaveLength(2);
  });

  it('a way off our origin is refused; a tab of ours that went off it all the same takes no command but a way back, and is counted', () => {
    const g = withTab();
    expect(g.client({ id: 90, sessionId: 'S1', method: 'Page.navigate', params: { url: ORIGIN + '/?debug' } }).toPhone).toHaveLength(1);
    expect(g.client({ id: 91, sessionId: 'S1', method: 'Page.navigate', params: { url: 'about:blank' } }).toPhone).toHaveLength(1);
    for (const url of [INSTALLED, 'http://localhost:5331/', 'data:text/html,x', 'javascript:location="https://svv2602.github.io"']) {
      expect(g.client({ id: 92, sessionId: 'S1', method: 'Page.navigate', params: { url } }).toPhone, url).toEqual([]);
    }
    // gone off it by itself (a redirect, location.href in the page): seen by its frame or by its target
    g.phone({ sessionId: 'S1', method: 'Page.frameNavigated', params: { frame: { id: 'F', url: INSTALLED } } });
    expect(g.report().strayed).toBe(1);
    expect(g.client({ id: 93, sessionId: 'S1', method: 'Runtime.evaluate', params: { expression: 'localStorage.setItem("amw-save", "x")' } }).toPhone).toEqual([]);
    expect(g.client({ id: 94, sessionId: 'S1', method: 'Page.navigate', params: { url: ORIGIN + '/' } }).toPhone).toHaveLength(1);
    g.phone({ sessionId: 'S1', method: 'Page.frameNavigated', params: { frame: { id: 'F', url: ORIGIN + '/' } } });
    expect(g.client({ id: 95, sessionId: 'S1', method: 'Runtime.evaluate', params: {} }).toPhone).toHaveLength(1);
    // a frame inside the page is not the page; the target's own change of address counts too
    g.phone({ sessionId: 'S1', method: 'Page.frameNavigated', params: { frame: { id: 'C', parentId: 'F', url: INSTALLED } } });
    expect(g.report().strayed).toBe(1);
    g.phone({ method: 'Target.targetInfoChanged', params: { targetInfo: { targetId: 'T1', type: 'page', url: 'chrome-error://chromewebdata/' } } });
    expect(g.report().strayed).toBe(2);
    expect(g.client({ id: 96, sessionId: 'S1', method: 'Runtime.evaluate', params: {} }).toPhone).toEqual([]);
    expect(gateLine(g.report())).toMatch(/tabs of ours off our origin 2/);
  });
});
