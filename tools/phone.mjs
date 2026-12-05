// The walkthrough on a real phone (the customer's «автопрохождение на телефоне», 2026-12-05): tools/shot.mjs drives the
// phone's Chrome over adb (adb forward tcp:<port> localabstract:chrome_devtools_remote) through a gate of its own.
//
// Why a gate. Chrome on Android has one browser context, and the game the customer installed (a WebAPK, its own window)
// lives in it, beside every tab. Playwright's connectOverCDP asks the browser to attach to every target
// (Target.setAutoAttach): the init scripts of the walkthrough (its save, its holds) and its routes (the network cut off
// from other origins) would reach the installed game - its save, its network. The gate stands between Playwright and
// the phone and is closed by default:
//   - the browser-level auto-attach is never passed on: Chrome attaches to no tab by itself;
//   - the walkthrough's own tabs are the ones it creates (Target.createTarget, about:blank or our origin); the gate
//     attaches to each by its id and passes on that one attachment;
//   - a command of the browser level passes only when its method is on a white list (BROWSER_METHODS), with its target
//     or origin checked; a command of a session passes only for a session of ours, and none that clears or acts on all
//     of Chrome (DENIED_IN_SESSION) passes at all;
//   - what the phone tells about other targets is never passed back: Playwright does not know they exist;
//   - should anything get attached to another target all the same (it should not), the gate lets it run and detaches,
//     and counts it: `foreign` in the report.
// Our origin is exactly http://localhost:<port> (the build served to the phone over adb reverse), never «all but».

// 'ws' is imported where the gate starts: the job "plan" reads this module (by tools/worlds.mjs) without npm ci

/** Methods of the browser level (no sessionId) the gate lets through, each with its check. */
export const BROWSER_METHODS = ['Browser.getVersion', 'Target.setDiscoverTargets', 'Target.createTarget', 'Target.closeTarget',
  'Target.getTargets', 'Target.getTargetInfo', 'Target.attachToTarget', 'Target.detachFromTarget', 'Target.activateTarget',
  'Target.getBrowserContexts', 'Browser.grantPermissions', 'Browser.setPermission', 'Browser.resetPermissions',
  'Storage.clearDataForOrigin', 'Browser.getWindowForTarget'];
/** Methods of the browser level the gate answers itself without asking the phone: they would act on all of its Chrome. */
export const BROWSER_ANSWERED = ['Target.setAutoAttach', 'Browser.setDownloadBehavior', 'Browser.close'];
/** Methods never passed in a session of ours either: they clear or change what is not one origin's. */
export const DENIED_IN_SESSION = ['Network.clearBrowserCache', 'Network.clearBrowserCookies', 'Storage.clearCookies',
  'Storage.setCookies', 'Network.setCookies', 'Network.deleteCookies', 'Browser.close', 'Browser.crash',
  'Target.createTarget', 'Target.closeTarget', 'Target.attachToTarget', 'Target.exposeDevToolsProtocol'];
/** The ids the gate sends with itself: far above those of Playwright. */
const OWN_ID = 1_000_000_000;

/** `u` is an address of the origin `origin` exactly (or about:blank, a tab of ours before it goes there). */
export const ofOrigin = (u, origin) => { if (u === 'about:blank' || u === '') return true; try { return new URL(u).origin === origin; } catch { return false; } };
/**
 * The published game (https://svv2602.github.io/academy/): the one other origin the gate may name - whether the installed
 * game is among the other tabs. The others are the customer's own tabs: never printed, only counted.
 */
export const PUBLISHED_ORIGIN = 'https://svv2602.github.io';

/**
 * The requests of Pip's models on a run on the phone, as the build's server saw them (2026-12-05: twice
 * "request failed: models/pip/airship.glb (net::ERR_FAILED)" on the S22 near a reload, never on this machine - a
 * request cut by the reload, or one the server never got or Chrome never took over adb reverse?). With E2E_PHONE set,
 * `noteServed(req, res)` in a server of the build appends one line to PHONE_REQUESTS when the answer ends: when it
 * began, the status, the bytes that reached the socket of all of them, finished or cut off by the client. Over adb
 * reverse the server's client is adb, which takes a small file whole at once: "finished" with the page's "failed" is
 * then the way between adb and Chrome or Chrome itself, and the page's line tells whether its tab was navigating;
 * tools/shot.mjs prints the lines of its own run with the page's navigations and failures, by the same clock.
 */
export const PHONE_REQUESTS = 'shots-e2e/phone-requests.log';
export const clockOf = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(11, 23);   // local time
export function noteServed(req, res) {
  if (!process.env.E2E_PHONE || !/\/models\/pip\//.test(req.url ?? '')) return;
  const t0 = Date.now(), sock = res.socket, was = sock?.bytesWritten ?? 0; /* clock: log-time */
  res.on('close', () => {
    const sent = (sock?.bytesWritten ?? 0) - was;
    const how = res.writableFinished ? 'finished' : 'cut off by the client';
    const line = `${clockOf(t0)} server: ${req.method} ${req.url} -> ${res.statusCode}, ${sent} bytes reached the socket (the body ${res.getHeader('content-length') ?? '?'}), ${how} after ${Date.now() - t0} ms\n`; /* clock: log-time */
    import('node:fs').then((fs) => { fs.mkdirSync('shots-e2e', { recursive: true }); fs.appendFileSync(PHONE_REQUESTS, line); }).catch(() => {});
  });
}
/** The origin of an address without its path (kept only to compare; never printed for another tab). */
export const originOf = (u) => { if (u === 'about:blank' || u === '') return 'about:blank'; try { const x = new URL(u); return x.origin !== 'null' ? x.origin : `${x.protocol}//${x.host}`; } catch { return String(u).split(/[/?#]/)[0]; } };

/**
 * The gate's decisions, with no socket: `client(msg)` - a message from Playwright, `phone(msg)` - one from the phone.
 * Each returns { toPhone: [...], toClient: [...] }. `report()` - what it let through and what it held.
 */
export class Gate {
  constructor(origin) {
    if (!/^http:\/\/localhost:\d+$/.test(origin)) throw new Error(`phone: our origin must be exactly http://localhost:<port>, not "${origin}"`);
    this.origin = origin;
    this.ours = new Set();          // target ids of ours
    this.sessions = new Map();      // our session id -> its target id
    this.creating = new Map();      // the id of a Target.createTarget of Playwright -> true
    this.attaching = new Set();     // the gate's own ids of Target.attachToTarget
    this.answers = new Map();       // the id of a client's getTargets -> 'filter'
    this.created = new Map();       // target id of ours -> the answer to its Target.createTarget, held till it is attached
    this.nextId = OWN_ID;
    this.sent = new Map();          // target id -> messages sent to it (ours only, by the rules)
    this.refused = [];              // [method, why] held back from the phone
    this.held = 0;                  // messages of the phone about other targets not passed on
    this.foreign = [];              // other targets the phone attached all the same (detached at once)
    this.seen = new Map();          // target id -> its address, of every target the phone told about
    // sessions on the browser itself (Target.attachToBrowserTarget: Playwright's newCDPSession over CDP): the rules of the
    // browser level hold in them as on the connection itself
    this.browserSessions = new Set();
    this.toBrowser = new Set();     // ids of Target.attachToBrowserTarget awaiting their session
    this.gone = new Set();          // sessions of ours that have ended (a detach asked after it is answered here)
    // tabs of ours that went off our origin (a slip of the walkthrough, a redirect): the walkthrough's evaluate would run
    // there - on the published game it would write a test save into the real one. Such a tab takes no command but a way
    // back to our origin; every one is counted (a green run has none)
    this.strayed = new Set();
    this.strays = 0;
  }
  own(target) { this.ours.add(target); }
  count(target) { this.sent.set(target, (this.sent.get(target) ?? 0) + 1); }
  refuse(msg, why) {
    this.refused.push([msg.method, why]);
    return { toPhone: [], toClient: [{ id: msg.id, ...(msg.sessionId ? { sessionId: msg.sessionId } : {}), error: { code: -32000, message: `refused by the phone gate: ${msg.method} - ${why}` } }] };
  }
  ok(msg, result = {}) { return { toPhone: [], toClient: [{ id: msg.id, ...(msg.sessionId ? { sessionId: msg.sessionId } : {}), result }] }; }
  pass(msg) { return { toPhone: [msg], toClient: [] }; }

  client(msg) {
    const p = msg.params ?? {};
    if (msg.sessionId && !this.browserSessions.has(msg.sessionId)) {
      const target = this.sessions.get(msg.sessionId);
      if (!target) return this.refuse(msg, 'not a session of ours');
      if (DENIED_IN_SESSION.includes(msg.method)) return this.refuse(msg, 'acts beyond our tab');
      if (msg.method === 'Page.navigate' && !ofOrigin(p.url ?? '', this.origin)) return this.refuse(msg, 'a way off our origin');
      if (this.strayed.has(target) && !(msg.method === 'Page.navigate' || msg.method === 'Page.stopLoading')) return this.refuse(msg, 'our tab is off our origin');
      if (msg.method === 'Storage.clearDataForOrigin' && p.origin !== this.origin) return this.refuse(msg, 'not our origin');
      if (msg.method === 'Storage.clearDataForStorageKey' && !String(p.storageKey ?? '').startsWith(this.origin)) return this.refuse(msg, 'storage key is not ours');
      this.count(target);
      // the service worker is not attached under our tab: Playwright detaches it at once (it takes service workers from
      // the browser's own auto-attach only, which the gate keeps from Chrome), and a worker so caught and left during its
      // install was lost - its registration gone, the page never controlled (rehearsal 2026-12-05). Chrome runs it alone.
      if (msg.method === 'Target.setAutoAttach') return this.pass({ ...msg, params: { ...p, filter: [{ type: 'service_worker', exclude: true }, { type: 'shared_worker', exclude: true }, {}] } });
      return this.pass(msg);
    }
    if (BROWSER_ANSWERED.includes(msg.method)) return this.ok(msg);
    if (msg.method === 'Target.attachToBrowserTarget' && !msg.sessionId) { this.toBrowser.add(msg.id); return this.pass(msg); }
    if (!BROWSER_METHODS.includes(msg.method)) return this.refuse(msg, 'not on the white list of the browser level');
    switch (msg.method) {
      case 'Target.createTarget':
        if (!ofOrigin(p.url ?? 'about:blank', this.origin)) return this.refuse(msg, 'a tab not of our origin');
        if (p.browserContextId) return this.refuse(msg, 'another browser context');
        this.creating.set(msg.id, true);
        return this.pass(msg);
      case 'Target.getTargetInfo':
        if (p.targetId && !this.ours.has(p.targetId)) return this.refuse(msg, 'not a target of ours');
        return this.pass(msg);
      case 'Target.closeTarget': case 'Target.attachToTarget': case 'Target.activateTarget': case 'Browser.getWindowForTarget':
        if (!this.ours.has(p.targetId)) return this.refuse(msg, 'not a target of ours');
        if (msg.method === 'Target.attachToTarget' && !p.flatten) return this.refuse(msg, 'only a flat session');
        this.count(p.targetId);
        return this.pass(msg);
      case 'Target.detachFromTarget':
        if (this.gone.has(p.sessionId)) return this.ok(msg);    // ours, ended already
        if (!this.sessions.has(p.sessionId) && !this.browserSessions.has(p.sessionId)) return this.refuse(msg, 'not a session of ours');
        return this.pass(msg);
      case 'Target.getTargets':
        this.answers.set(msg.id, 'filter');
        return this.pass(msg);
      case 'Browser.grantPermissions': case 'Browser.setPermission': case 'Browser.resetPermissions':
        if (p.origin !== this.origin || p.browserContextId) return this.refuse(msg, p.origin ? 'not our origin' : 'no origin (all of Chrome)');
        return this.pass(msg);
      case 'Storage.clearDataForOrigin':
        if (p.origin !== this.origin) return this.refuse(msg, 'not our origin');
        return this.pass(msg);
      default:
        return this.pass(msg);   // Browser.getVersion, Target.setDiscoverTargets (its events are filtered), Target.getBrowserContexts
    }
  }

  /** The gate's own command to the phone. */
  mine(method, params, sessionId) {
    const m = { id: this.nextId++, method, params, ...(sessionId ? { sessionId } : {}) };
    if (method === 'Target.attachToTarget') this.attaching.add(m.id);
    return m;
  }

  phone(msg) {
    const out = { toPhone: [], toClient: [] };
    if (msg.id !== undefined) {
      if (msg.id >= OWN_ID) { this.attaching.delete(msg.id); return out; }   // the gate's own: the attachment comes as an event
      if (this.toBrowser.delete(msg.id) && msg.result?.sessionId) this.browserSessions.add(msg.result.sessionId);
      if (this.creating.delete(msg.id) && msg.result?.targetId) {
        // Playwright takes the page as attached already when the answer comes (as Chrome's own auto-attach does it):
        // the answer waits for the attachment the gate asks for now
        const t = msg.result.targetId;
        this.own(t);
        this.created.set(t, msg);
        out.toPhone.push(this.mine('Target.attachToTarget', { targetId: t, flatten: true }));
        this.count(t);
        return out;
      }
      if (this.answers.get(msg.id) === 'filter') {
        this.answers.delete(msg.id);
        if (msg.result?.targetInfos) msg = { ...msg, result: { ...msg.result, targetInfos: msg.result.targetInfos.filter((i) => this.ours.has(i.targetId)) } };
      }
      out.toClient.push(msg);
      return out;
    }
    const p = msg.params ?? {};
    if (msg.sessionId && !this.browserSessions.has(msg.sessionId)) {
      if (!this.sessions.has(msg.sessionId)) { this.held++; return out; }
      // a child of a tab of ours (a worker, a frame, the service worker of our origin): its session is ours too
      if (msg.method === 'Target.attachedToTarget') {
        this.sessions.set(p.sessionId, p.targetInfo.targetId);
        this.own(p.targetInfo.targetId);
        // Playwright lets a service worker run only when it comes from the browser's own auto-attach, which the gate keeps
        // from Chrome: one that comes under our tab and waits would never start (the page never controlled) - let run
        if (p.waitingForDebugger && p.targetInfo.type === 'service_worker') { out.toPhone.push(this.mine('Runtime.runIfWaitingForDebugger', {}, p.sessionId)); this.count(p.targetInfo.targetId); }
      }
      if (msg.method === 'Target.detachedFromTarget' && this.sessions.delete(p.sessionId)) this.gone.add(p.sessionId);
      if (msg.method === 'Page.frameNavigated' && !p.frame?.parentId) this.where(this.sessions.get(msg.sessionId), p.frame?.url ?? '');
      out.toClient.push(msg);
      return out;
    }
    const info = p.targetInfo;
    if (info && info.type !== 'browser') this.seen.set(info.targetId, info.url);
    switch (msg.method) {
      case 'Target.attachedToTarget':
        if (info.type === 'browser' && this.toBrowser.size) {
          // the session on the browser Playwright asked for (Target.attachToBrowserTarget): kept under the browser's rules
          this.browserSessions.add(p.sessionId);
          out.toClient.push(msg);
        } else if (this.ours.has(info.targetId)) {
          this.sessions.set(p.sessionId, info.targetId);
          // Playwright pauses a new page till it is set up (Runtime.runIfWaitingForDebugger), as with its own auto-attach
          out.toClient.push({ ...msg, params: { ...p, waitingForDebugger: p.waitingForDebugger ?? false } });
          const answer = this.created.get(info.targetId);
          if (answer) { this.created.delete(info.targetId); out.toClient.push(answer); }
        } else {
          // never asked for: let it run if it waits, and leave it - counted
          this.foreign.push(originOf(info.url) === PUBLISHED_ORIGIN ? 'game' : 'other');
          if (p.waitingForDebugger) out.toPhone.push(this.mine('Runtime.runIfWaitingForDebugger', {}, p.sessionId));
          out.toPhone.push(this.mine('Target.detachFromTarget', { sessionId: p.sessionId }));
        }
        return out;
      case 'Target.detachedFromTarget':
        if (this.sessions.has(p.sessionId)) { this.sessions.delete(p.sessionId); this.gone.add(p.sessionId); out.toClient.push(msg); }
        else if (this.browserSessions.delete(p.sessionId)) { this.gone.add(p.sessionId); out.toClient.push(msg); }
        else this.held++;
        return out;
      case 'Target.targetCreated': case 'Target.targetInfoChanged':
        if (msg.method === 'Target.targetInfoChanged' && this.ours.has(info.targetId) && info.type === 'page') this.where(info.targetId, info.url);
        // a popup of a tab of ours is ours (opened by our page); anything else is not passed on
        if (msg.method === 'Target.targetCreated' && info.openerId && this.ours.has(info.openerId) && ofOrigin(info.url, this.origin)) {
          this.own(info.targetId);
          out.toPhone.push(this.mine('Target.attachToTarget', { targetId: info.targetId, flatten: true }));
          this.count(info.targetId);
        }
        if (this.ours.has(info.targetId)) out.toClient.push(msg); else this.held++;
        return out;
      case 'Target.targetDestroyed': case 'Target.targetCrashed':
        if (this.ours.has(p.targetId)) out.toClient.push(msg); else this.held++;
        return out;
      default:
        this.held++;
        return out;
    }
  }

  /** A tab of ours is at `url` now: off our origin it is marked strayed (and counted once a time), back on it is not. */
  where(target, url) {
    if (!target) return;
    if (ofOrigin(url, this.origin)) this.strayed.delete(target);
    else if (!this.strayed.has(target)) { this.strayed.add(target); this.strays++; }
  }

  /** What the gate did, for the log: our tabs, the messages to each, the other tabs never touched, what it refused. */
  report() {
    const others = [...this.seen].filter(([t]) => !this.ours.has(t)).map(([, u]) => (originOf(u) === PUBLISHED_ORIGIN ? 'game' : 'other'));
    return {
      ours: this.ours.size, sentToOurs: [...this.sent.values()].reduce((a, b) => a + b, 0),
      sentToOthers: [...this.sent].filter(([t]) => !this.ours.has(t)).reduce((a, [, n]) => a + n, 0),
      others, foreign: this.foreign, held: this.held, refused: this.refused, strayed: this.strays,
    };
  }
}

/**
 * Starts the gate on a local port in front of the phone's browser socket `upstream` (ws://…/devtools/browser/…).
 * Returns { endpoint, gate, close }: Playwright connects to `endpoint` (chromium.connectOverCDP).
 */
/**
 * What E2E_PHONE_TRACE writes (and the journal of recent events keeps): the metrics of a window, the sessions opened and
 * ended, and every call of DOM and CSS - the walkthrough's font check makes them, and the window went off right after it
 * three times in three runs on the S22 (2026-12-05), with no session ended the third time.
 */
export const TRACED = /^(Emulation\.\w+|Page\.setDeviceMetricsOverride|Browser\.setWindowBounds|Target\.(attachToTarget|detachFromTarget)|(DOM|CSS)\.\w+)$/;
export async function startGate(upstream, origin, { log = () => {}, onDetach = () => {}, onShot = null, onFault = (e) => log(`phone: the phone mode failed (${e.message})`), lag = 0 } = {}) {
  const { WebSocketServer, WebSocket } = await import('ws');
  const gate = new Gate(origin);
  // what went on in our tabs lately, by the clock: sessions begun and ended, navigations, the window's metrics - printed
  // when the window goes off (2026-12-05: it went off three times, and the journal could only guess why)
  const recent = (gate.recent = []);
  const note = (s) => { recent.push(`${clockOf(Date.now())} ${s}`); if (recent.length > 200) recent.shift(); }; /* clock: log-time */
  const tail = (id) => `…${String(id ?? 'browser').slice(-6)}`;
  const pathOf = (u) => { try { const x = new URL(u); return x.origin === origin ? x.pathname + x.search : originOf(u) === 'about:blank' ? 'about:blank' : 'another origin'; } catch { return 'about:blank'; } };
  const notePhone = (msg) => {
    const p = msg.params ?? {};
    if (msg.method === 'Target.attachedToTarget' && gate.sessions.has(p.sessionId)) note(`phone: session ${tail(p.sessionId)} attached to a ${p.targetInfo?.type} of ours${msg.sessionId ? ` under ${tail(msg.sessionId)}` : ''}`);
    else if (msg.method === 'Target.detachedFromTarget' && gate.sessions.has(p.sessionId)) note(`phone: session ${tail(p.sessionId)} ended`);
    else if (msg.method === 'Page.frameNavigated' && !p.frame?.parentId && gate.sessions.has(msg.sessionId)) note(`phone: session ${tail(msg.sessionId)} navigated to ${pathOf(p.frame?.url ?? '')}`);
    else if (msg.method === 'Target.targetDestroyed' && gate.ours.has(p.targetId)) note('phone: a target of ours destroyed');
  };
  // a failure of the gate itself is said and ends the run with its own line, never a silent crash of the process
  const guarded = (what, f) => (...a) => { try { return f(...a); } catch (e) { onFault(new Error(`${what}: ${e.message}`)); } };
  const server = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await new Promise((ok) => server.once('listening', ok));
  server.on('connection', (client) => {
    const phone = new WebSocket(upstream, { perMessageDeflate: false, maxPayload: 256 * 1024 * 1024 });
    const queue = [];
    const toPhone = (m) => { const s = JSON.stringify(m); if (phone.readyState === WebSocket.OPEN) phone.send(s); else queue.push(s); };
    const apply = (r) => { for (const m of r.toPhone) toPhone(m); for (const m of r.toClient) client.send(JSON.stringify(m)); };
    phone.on('open', () => { for (const s of queue.splice(0)) phone.send(s); });
    const shots = new Set();   // "<session>:<id>" of the pictures of a tab of ours asked and not yet answered
    const fromPhone = guarded('a message of the phone', (data) => {
      const msg = JSON.parse(String(data));
      notePhone(msg);
      // a picture of a tab of ours answered: on the S22 the picture takes the window's override off (Playwright asks it with
      // a clip, and Chrome puts back the metrics of the session that asked - one without the override). The answer is held
      // till `onShot` has read the window and put it right, so the walkthrough goes on only in the window of the game
      const shot = msg.id !== undefined && msg.sessionId ? `${msg.sessionId}:${msg.id}` : null;
      if (shot && shots.delete(shot) && onShot) {
        note(`phone: a picture answered in session ${tail(msg.sessionId)}`);
        Promise.resolve().then(onShot).catch((e) => onFault(new Error(`after a picture: ${e.message}`))).then(guarded('a picture passed on', () => apply(gate.phone(msg))));
        return;
      }
      // a session of a tab of ours ended (Playwright's, or one a walkthrough opened and detached): told after it is passed on
      const ended = msg.method === 'Target.detachedFromTarget' && gate.sessions.has(msg.params?.sessionId) ? gate.sessions.get(msg.params.sessionId) : null;
      apply(gate.phone(msg));
      if (ended) onDetach(ended);
    });
    // `lag` (a rehearsal, E2E_PHONE_LAG): every message of the phone passed on `lag` ms after it came, in order - the
    // way over wireless adb is that slow (2026-12-05: the S22 answered in 11-93 ms), this machine's Chrome is not
    let line = Promise.resolve();
    phone.on('message', (data) => {
      if (!lag) return fromPhone(data);
      const due = Date.now() + lag; /* clock: log-time */
      line = line.then(() => new Promise((ok) => setTimeout(ok, due - Date.now()))).then(() => fromPhone(data), () => {}); /* clock: log-time */
    });
    phone.on('close', () => client.close());
    phone.on('error', (e) => { log(`phone gate: the phone's socket: ${e.message}`); client.close(); });
    client.on('message', guarded('a message of the walkthrough', (data) => {
      const msg = JSON.parse(String(data));
      const r = gate.client(msg);
      if (msg.method === 'Page.captureScreenshot' && msg.sessionId && gate.sessions.has(msg.sessionId) && !r.toClient.length) shots.add(`${msg.sessionId}:${msg.id}`);
      // every call of the walkthrough but Runtime's (the many reads of the page) - what Playwright itself sends too
      if (msg.method && !msg.method.startsWith('Runtime.')) note(`walkthrough: ${msg.method} in session ${tail(msg.sessionId)}${msg.method === 'Emulation.setDeviceMetricsOverride' ? ` ${msg.params?.width}x${msg.params?.height}` : ''}${r.toClient.some((m) => m.error) ? ' - refused' : ''}`);
      // E2E_PHONE_TRACE: who sets or clears the window of a tab, opens or ends a session, and when (2026-12-05: nothing
      // of Playwright's touched it on this machine; a session opened and detached by the walkthrough came before it went off)
      if (process.env.E2E_PHONE_TRACE && TRACED.test(msg.method ?? '')) log(`phone trace: ${new Date().toISOString().slice(11, 23)} ${msg.method} session …${(msg.sessionId ?? 'browser').slice(-6)} ${JSON.stringify(msg.params ?? {}).slice(0, 160)}`);
      if (r.toClient.some((m) => m.error)) log(`phone gate: refused ${msg.method}: ${r.toClient[0].error.message}`);
      apply(r);
    }));
    client.on('close', () => phone.close());
  });
  return { endpoint: `ws://127.0.0.1:${server.address().port}/devtools/browser/gate`, gate, note, close: () => new Promise((ok) => server.close(() => ok())) };
}

/** The phone's browser: its socket and what it is (http://localhost:<cdp port>/json/version). */
export async function phoneBrowser(cdpPort) {
  const v = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json();
  if (!v.webSocketDebuggerUrl) throw new Error(`phone: no browser socket at port ${cdpPort} (${JSON.stringify(v)})`);
  return { ws: v.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${cdpPort}`), browser: v.Browser, agent: v['User-Agent'] ?? '' };
}

/** The tabs the phone has now (http://localhost:<cdp port>/json): { type, origin } of each, without paths. */
export async function phoneTabs(cdpPort) {
  const list = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json();
  return list.map((t) => ({ type: t.type, origin: originOf(t.url) }));
}

/** What the gate passed, as a line: numbers only - no address of another tab (the customer's own tabs). */
export function gateLine(r) {
  const game = r.others.includes('game') || r.foreign.includes('game');
  return `phone gate: tabs of ours ${r.ours}, messages to ours ${r.sentToOurs}, to others ${r.sentToOthers}; other targets told about ${r.others.length}${game ? ' (the installed game among them)' : ''}; attached to others all the same ${r.foreign.length}; tabs of ours off our origin ${r.strayed ?? 0}; held ${r.held}; refused ${r.refused.length}${r.refused.length ? `: ${r.refused.map(([m, w]) => `${m} (${w})`).join('; ')}` : ''}`;
}

/** The line about the tabs at the start of a run on the phone. */
export function tabsLine({ model, browser, tabs, origin }) {
  const pages = tabs.filter((t) => t.type === 'page'), rest = tabs.length - pages.length;
  const others = pages.filter((t) => t.origin !== origin);
  const game = tabs.some((t) => t.origin === PUBLISHED_ORIGIN) ? 'yes' : 'no';
  return `phone: ${model}, ${browser}; tabs seen ${pages.length}, ours ${pages.length - others.length}; others ${others.length}, never attached; the installed game among them: ${game}${rest ? `; ${rest} target(s) not a tab (workers, the browser's own), never attached` : ''}; our origin ${origin}`;
}

// ---- the walkthrough's side (tools/shot.mjs with E2E_PHONE): the phone over adb, the gate, our tabs made phone-like ----

/**
 * An init script of the walkthrough as the phone gets it: it runs only on our origin. The gate already keeps every other
 * tab out of Playwright's sight; this is the second line, should one ever be in it.
 */
export function guardedInit(script, arg, origin) {
  const body = typeof script === 'function' ? `(${script.toString()})(${arg === undefined ? '' : JSON.stringify(arg)})` : String(script?.content ?? script);
  return { content: `if (location.origin === ${JSON.stringify(origin)}) { ${body} }` };
}

/** Runs `adb` with `args`; its trimmed output, or throws with its error. */
async function adb(args) {
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync('adb', args, { encoding: 'utf8', timeout: 20000, maxBuffer: 64 << 20 });   // a phone's dumpsys passes 1 MB
  if (r.error || r.status !== 0) throw new Error(`phone: adb ${args.join(' ')}: ${(r.error?.message ?? r.stderr ?? '').trim()}`);
  return r.stdout.trim();
}

/** The phone's screen is on and not locked (the lock is never got round: the customer unlocks it). */
export function screenState(power, windows) {
  if (/mWakefulness=(Asleep|Dozing)/.test(power)) return 'the screen is off';
  if (/(isKeyguardShowing|mShowingLockscreen|mDreamingLockscreen|KeyguardShowing)=true/.test(windows)) return 'the phone is locked';
  return null;
}

/**
 * The phone ready for one walkthrough of the build at `url` (http://localhost:<port>/…): adb forwards the phone's
 * DevTools to `cdpPort` and lets the phone reach `url`'s port; the gate; Playwright through it. `size` - the window the
 * game gets ({ width, height } in CSS px; the device's own pixel ratio). Returns { browser, ctx, line, prepare, close }:
 * `prepare(page)` makes a page of ours the phone's (its size, real touches, the screen held awake); `close()` closes our
 * tabs, the gate and the adb ports and returns the gate's report line.
 */
/**
 * The ports of a run on the phone: the build's (adb reverse) within PHONE_PORTS, the phone's DevTools on PHONE_CDP_PORT
 * (adb forward). A port that adb already maps is someone else's: the run refuses rather than take or remove it.
 */
export const PHONE_PORTS = [5300, 5399], PHONE_CDP_PORT = 9335;
/**
 * The adb ports a process of a run took and has not removed yet: { forward: [...], reverse: [...] } - written when it
 * takes them, gone when it removes them. A process killed outright (SIGKILL) cannot remove them itself: tools/phone-run.mjs
 * removes what this file names before the next part (2026-12-05: a part that crashed left both, and the next one refused
 * to take ports already mapped).
 */
export const PHONE_PORTS_FILE = 'shots-e2e/phone-ports.json';
/** The adb ports a run may set: [] when it may, else what is wrong. `forwards`, `reverses` - `adb forward/reverse --list`. */
export function portProblems(port, cdpPort, forwards, reverses) {
  const out = [];
  if (!(port >= PHONE_PORTS[0] && port <= PHONE_PORTS[1])) out.push(`the build's port ${port} is not in ${PHONE_PORTS.join('-')} (E2E_PORT)`);
  if (new RegExp(`\\btcp:${cdpPort}\\b`).test(forwards)) out.push(`adb already forwards tcp:${cdpPort} - not ours to take or remove`);
  if (new RegExp(`\\btcp:${port}\\b`).test(reverses)) out.push(`adb already reverses tcp:${port} - not ours to take or remove`);
  return out;
}

export async function connectPhone({ url, size, cdpPort = PHONE_CDP_PORT, local = false, log = console.log, onHidden = () => {}, onSize = () => {}, onFault = () => {}, override = true, where = () => '' }) {
  const { chromium } = await import('playwright-core');
  const { spawnSync } = await import('node:child_process');
  const fs = await import('node:fs');
  const origin = new URL(url).origin, port = new URL(url).port;
  /** The window of a document of ours past its head, [width, height]; null on any other (about:blank, still loading). */
  const SIZED = `(location.origin === ${JSON.stringify(origin)} && document.readyState !== 'loading' ? [innerWidth, innerHeight] : null)`;
  // `local`: a rehearsal with this machine's Chrome on `cdpPort` standing for the phone (no adb)
  const model = local ? 'this machine (a rehearsal)' : await adb(['shell', 'getprop', 'ro.product.model']);
  let freePorts = () => {};
  if (!local) {
    const state = screenState(await adb(['shell', 'dumpsys', 'power']), await adb(['shell', 'dumpsys', 'window', 'policy']).catch(() => ''));
    if (state) throw new Error(`phone: ${state} - unlock it and keep it on for the run`);
    const busy = portProblems(Number(port), cdpPort, await adb(['forward', '--list']), await adb(['reverse', '--list']));
    if (busy.length) throw new Error(`phone: ${busy.join('; ')}`);
    // the ports this process takes are removed by it on any end - close(), an exception, a signal - and only they
    const taken = { forward: [], reverse: [] };
    const record = () => { fs.mkdirSync('shots-e2e', { recursive: true }); fs.writeFileSync(PHONE_PORTS_FILE, JSON.stringify(taken)); };
    freePorts = () => {
      for (const [k, list] of Object.entries(taken)) for (const p of list.splice(0)) spawnSync('adb', [k, '--remove', `tcp:${p}`], { timeout: 20000 });
      fs.rmSync(PHONE_PORTS_FILE, { force: true });
      process.off('exit', freePorts);
      for (const [sig, f] of onSignal) process.off(sig, f);
    };
    const onSignal = ['SIGINT', 'SIGTERM', 'SIGHUP'].map((sig) => [sig, () => { freePorts(); process.exit(128 + ({ SIGHUP: 1, SIGINT: 2, SIGTERM: 15 })[sig]); }]);
    process.on('exit', freePorts);
    for (const [sig, f] of onSignal) process.on(sig, f);
    await adb(['forward', `tcp:${cdpPort}`, 'localabstract:chrome_devtools_remote']);
    taken.forward.push(cdpPort); record();
    await adb(['reverse', `tcp:${port}`, `tcp:${port}`]);
    taken.reverse.push(port); record();
  }
  const up = await phoneBrowser(cdpPort);
  const line = tabsLine({ model, browser: up.browser, tabs: await phoneTabs(cdpPort), origin });
  log(line);
  // a session of a tab of ours ended: each tab's window read again and sent if it is not ours ("restored after detach").
  // E2E_PHONE_DETACH_CLEARS (a rehearsal): this machine's Chrome keeps the override then, so the rehearsal clears it
  // first, as the S22 seemed to (2026-12-05) - or the rehearsal could never see the window restored
  const detachClears = local && process.env.E2E_PHONE_DETACH_CLEARS === '1';
  // a failure of the mode itself (not the game's): said once, with its own line, and the run told to stop
  let faulted = false;
  const fault = (what, e) => {
    if (faulted) return;
    faulted = true;
    log(`phone: the phone mode failed (${what}): ${e?.message ?? e}`);
    onFault(`${what}: ${e?.message ?? e}`);
  };
  const onDetach = async () => {
    // a closing page's own session ends too: once it is closed it is left alone (a call to its session would be refused)
    await new Promise((ok) => setTimeout(ok, 300));
    for (const [page, tab] of [...mine.entries()]) {
      // (a tab still being made the phone's is left alone: its own first fit comes when it is ready - 2026-12-05 the S22
      // ended the session of the closed probe tab while the first page was half made, and the mode crashed)
      if (page.isClosed() || !tab.ready) continue;
      if (detachClears) await tab.cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
      if (override) tab.fit('restored after detach, ');
    }
  };
  // E2E_PHONE_LAG=<ms> (a rehearsal only): this machine's Chrome answers as slowly as the phone over wireless adb
  const lag = local ? Number(process.env.E2E_PHONE_LAG || 0) : 0;
  // a picture of a tab of ours taken (its answer held by the gate till this ends): each ready tab's window read, at once and
  // 150 ms later, and put right if it is not ours - cleared first ("sent #N after a picture (cleared first)").
  // E2E_PHONE_SHOT_CLEARS=1 (a rehearsal): this machine's Chrome keeps the override, so the rehearsal clears it first
  const shotClears = local && process.env.E2E_PHONE_SHOT_CLEARS === '1';
  const onShot = async () => {
    if (!override) return;
    for (const [page, tab] of [...mine.entries()]) {
      if (page.isClosed() || !tab.ready) continue;
      if (shotClears) await tab.cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
      await tab.fit('', 'after a picture', true);
      await new Promise((ok) => setTimeout(ok, 150));
      await tab.fit('', 'after a picture', true);
    }
  };
  const gate = await startGate(up.ws, origin, { log, onDetach: () => { onDetach().catch((e) => fault('after a session of ours ended', e)); }, onShot, onFault: (e) => fault('the gate', e), lag });
  const browser = await chromium.connectOverCDP(gate.endpoint);
  const ctx = browser.contexts()[0];
  if (!ctx) throw new Error('phone: no browser context through the gate');
  // the second line: every init script of the walkthrough runs on our origin only
  const addCtx = ctx.addInitScript.bind(ctx);
  ctx.addInitScript = (script, arg) => addCtx(guardedInit(script, arg, origin));
  let cleared = false;
  const mine = new Map();     // our page -> its DevTools session
  let sent = 0;               // the window overrides sent, numbered in the journal
  const prepare = async (page) => {

    const addPage = page.addInitScript.bind(page);
    page.addInitScript = (script, arg) => addPage(guardedInit(script, arg, origin));
    const cdp = await ctx.newCDPSession(page);
    let want = { width: size.width, height: size.height }, fit = null;
    const tab = { cdp, ready: false, fit: (why, after, hard) => (fit ? fit(why, after, hard) : Promise.resolve()), want: () => want };
    mine.set(page, tab);
    if (!cleared) { cleared = true; await cdp.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }); }
    // the window of the installed game: the size in CSS px at the phone's own pixel ratio (read before any override: the
    // S22 2.8125). What the S22 showed (the probes of the window, 2026-12-05): one override a tab holds through reloads,
    // gotos and sends again; fullscreen does not change the window; about:blank and a page still loading have Chrome's
    // default width of a page without <meta viewport> (980), so the window is judged only on a document of ours past its
    // head. In a run it went off all the same (784x297, the size of a cleared override) - after the walkthrough's font
    // check had opened a DevTools session of its own and detached it: on the phone no part of a walkthrough opens one
    // (sessionOf), and after any session of a tab of ours ends the window is read again and sent if it is not ours.
    // A send at a time (goto, domcontentloaded and load ask at once), and after it a wait of up to 2 s for the window.
    const dpr = (await cdp.send('Runtime.evaluate', { expression: 'devicePixelRatio', returnByValue: true }).catch(() => null))?.result?.value || 0;
    const read = async () => (await cdp.send('Runtime.evaluate', { expression: SIZED, returnByValue: true }).catch(() => null))?.result?.value;
    const right = (v) => v && v[0] === want.width && v[1] === want.height;
    let fitting = Promise.resolve();
    const sendOverride = () => cdp.send('Emulation.setDeviceMetricsOverride', {
      width: want.width, height: want.height, deviceScaleFactor: dpr, mobile: true,
      screenOrientation: want.width > want.height ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 },
    }).catch(() => {});
    const settle = async () => { let now = await read(); for (let i = 0; i < 20 && !right(now); i++) { await new Promise((ok) => setTimeout(ok, 100)); now = await read(); } return now; };
    // `hard`: cleared first - the same override sent again over a window that lost it is taken as no change (the S22 after a
    // picture, 2026-12-05: "send again" left 784x297); a plain send that does not take in 2 s is followed by a hard one
    const fitOnce = async (why = '', after = '', hard = false) => {
      const v = await read();
      if (!v || right(v)) return;
      const n = ++sent;
      if (hard) await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
      await sendOverride();
      let now = await settle();
      if (!right(now) && !hard) { hard = true; await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {}); await sendOverride(); now = await settle(); }
      // every send in the journal, with the window before and after it: a window that will not take is read, not guessed
      log(`phone: window: ${why}sent #${n}${after ? ` ${after}` : ''}${hard ? ' (cleared first)' : ''} at ${where() || 'the start'}, before ${v.join('x')}, after ${now ? now.join('x') : 'not a document of ours'}`);
    };
    fit = (why, after, hard) => (fitting = fitting.then(() => fitOnce(why, after, hard), () => fitOnce(why, after, hard)));
    tab.ready = true;
    if (override && local) page.on('framenavigated', (f) => { if (f === page.mainFrame()) cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {}); });
    if (override) page.on('domcontentloaded', () => fit());
    if (override) page.on('load', () => fit());
    if (override) for (const k of ['goto', 'reload']) { const was = page[k].bind(page); page[k] = async (...a) => { const r = await was(...a); await fit(); return r; }; }
    page.setViewportSize = async (s) => { want = { width: s.width, height: s.height }; await fit(); };
    page.viewportSize = () => ({ ...want });
    if (override) await fit();
    // a tab of a Chrome that is not on the screen (the installed game or the home screen in front) draws no frames, and
    // every wait of the walkthrough would run out: Chrome is brought to the front once (am start of Chrome itself - the
    // installed game is not touched), and our tab is still hidden - the run stops at once, saying why
    const shown = async () => (await cdp.send('Runtime.evaluate', { expression: 'document.visibilityState', returnByValue: true }).catch(() => null))?.result?.value;
    if ((await shown()) !== 'visible' && !local) {
      await adb(['shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main']).catch(() => {});
      await new Promise((ok) => setTimeout(ok, 3000));
    }
    const seen = await shown();
    if (seen !== 'visible') throw new Error(`phone: our tab is not on the screen (document.visibilityState ${seen ?? 'unknown'}): bring Chrome to the front on the phone and start again`);
    // a real touch: Playwright's own needs a context made with hasTouch, which the phone's one is not
    const touch = async (x, y) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    page.touchscreen.tap = touch;
    page.tap = async (sel, opts = {}) => {
      const el = page.locator(sel).first();
      await el.waitFor({ state: 'visible', timeout: opts.timeout });
      const b = await el.boundingBox();
      if (!b) throw new Error(`page.tap: ${sel} has no box`);
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      const top = await page.evaluate(([s, x, y]) => { const t = document.elementFromPoint(x, y), e = document.querySelector(s); return !t ? 'nothing' : e && (e === t || e.contains(t)) ? '' : (t.id || t.localName); }, [sel, x, y]);
      if (top) throw new Error(`page.tap: ${sel} - <${top}> intercepts pointer events at ${Math.round(x)},${Math.round(y)}`);
      await touch(x, y);
    };
    // the screen held awake while the walkthrough plays: asked again after every load (a wake lock ends with its page)
    const awake = () => cdp.send('Runtime.evaluate', { expression: "navigator.wakeLock?.request('screen').then(() => 1, () => 0)", awaitPromise: true, userGesture: true }).catch(() => {});
    page.on('load', awake);
    page.on('close', () => mine.delete(page));
  };
  // every tab the walkthrough opens is made the phone's before it is used
  const newPage = ctx.newPage.bind(ctx);
  ctx.newPage = async () => { const p = await newPage(); await prepare(p); return p; };
  // The watch of the screen: the phone taken in hand, another app brought in front - the newest tab of ours goes hidden
  // and the run would only run out of time. Read every 2 s by the real getter of Document (a block of the walkthrough
  // pretends a hidden page on the document itself), hidden twice in a row - `onHidden`, once.
  const REAL = "Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState').get.call(document)";
  let hiddenFor = 0, wrongFor = 0, told = false;
  const watch = setInterval(() => look().catch((e) => fault('the watch of the screen', e)), 2000);
  async function look() {
    const tab = [...mine.values()].at(-1);
    if (!tab?.ready || told || faulted) return;
    const r = (await tab.cdp.send('Runtime.evaluate', { expression: `[${REAL}, ${SIZED}]`, returnByValue: true }).catch(() => null))?.result?.value;
    if (!r) return;
    const v = [r[0], ...(r[1] ?? [])];
    hiddenFor = v[0] === 'hidden' ? hiddenFor + 1 : 0;
    if (hiddenFor >= 2) { told = true; onHidden(); return; }
    // the window not the installed game's three reads in a row: the run stops, saying the size (rather than layout lines of
    // a window the game never has). Only a check: the window is put right by the loads and the ends of sessions, so a way
    // it goes off that those miss stops the run instead of being mended unseen
    const w = tab.want();
    if (!r[1]) return;      // not a document of ours with its head read: no window to judge (see fit)
    wrongFor = v[1] === w.width && v[2] === w.height ? 0 : wrongFor + 1;
    if (!override) wrongFor = 0;
    if (wrongFor >= 3) {
      told = true;
      // what went on in our tabs before it, so that the stop names a cause rather than leaves a guess
      log(`phone: the last events of our tabs before the window went off (${gate.gate.recent.length}):`);
      for (const e of gate.gate.recent) log(`phone:   ${e}`);
      onSize(`${v[1]}x${v[2]}`, `${w.width}x${w.height}`);
    }
  }
  const close = async () => {
    clearInterval(watch);
    // nothing of the walkthrough stays on the phone: our origin's storage, workers and caches cleared again
    const live = [...mine.values()].at(-1)?.cdp;
    if (live) await live.send('Storage.clearDataForOrigin', { origin, storageTypes: 'all' }).catch(() => {});
    for (const p of [...mine.keys()]) await p.close().catch(() => {});
    await browser.close().catch(() => {});
    await gate.close();
    freePorts();
    const r = gate.gate.report();
    return gateLine(r);
  };
  // the one DevTools session of a tab of ours for every part of a walkthrough that asks for one (DOM, CSS, Network, the
  // lifecycle): on the phone no part opens a session of its own nor detaches one (see the window above)
  const sessionOf = async (page) => mine.get(page)?.cdp ?? page.context().newCDPSession(page);
  // the walkthrough's font check is done (DOM, CSS in the tab's own session): the window read a second later and put right
  // if it is not ours - one send, "window: sent #N after the font check" (2026-12-05: on the S22 the window went off right
  // after it in each of three runs). E2E_PHONE_FONT_CLEARS=1 (a rehearsal): this machine's Chrome keeps the override, so
  // the rehearsal clears it here first, as the S22 did
  const fontClears = local && process.env.E2E_PHONE_FONT_CLEARS === '1';
  const afterFontCheck = async (page) => {
    const tab = mine.get(page);
    if (!tab?.ready || !override || page.isClosed()) return;
    if (fontClears) await tab.cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
    await new Promise((ok) => setTimeout(ok, 1000));
    await tab.fit('', 'after the font check');
  };
  return { browser, ctx, line, prepare, close, sessionOf, afterFontCheck, gate: gate.gate };
}
