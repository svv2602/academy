// The block "domino" of the walkthrough («Ланцюжок доміно», src/game/build/domino.ts; the customer 2026-12-13): on the
// plot of «Моя галявина» (?debug&world=glade; online only, as the building - the place is a downloaded world). In order:
//   1. the save of a player of before (the first world done, no domino given): loaded, the first set of ten is hers;
//   2. by the building's levers, on the cleared plot: six dominoes in a snake with a corner (three along +x, the fourth
//      turned to -z, two more after it) and, apart, a chain of two with a gap before a third; the plot's draw calls the
//      same with one domino and with nine (they are copies in the batch of the worlds);
//   3. by her: «Штовхнути» shows at the first domino (the nearest head of a chain), a finger on it - the six fall in
//      order, each a hit after the one before (./src/game/build/domino.ts HIT_S), the last flat, the others leaning; the
//      record of six in the place's state on the device; a while after they all stand again;
//   4. the chain with the gap pushed: two fall, the third stands;
//   5. «Скільки впаде?» (src/worlds/glade/guess.ts): by the chain of two no such button; by the snake of six it stands
//      over «Штовхнути» - a finger on it, the cat asks, a card of three numbers (six, the nine of the plot and a
//      neighbour); ✕ pushes nothing; again, a finger on a smaller number than six: the chain falls by itself, a count over
//      each domino in order, the cat says more fell; the counts gone, all up again.
// The page is taken back to its start screen with the save as the blocks before left it.

export async function dominoBlock(x) {
  const { page, g, gameUntil, shot, calm, tapOn, T, touch, checkLayout } = x;
  const fail = (what) => { throw new Error(`domino: ${what}`); };
  const base = page.url(), withPlot = base + (base.includes('?') ? '&' : '?') + 'world=glade';
  const tapAt = async (px, py) => { if (touch) await page.touchscreen.tap(px, py); else await page.mouse.click(px, py); }; /* clock: input-event */
  const center = (sel) => g((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const open = async () => {
    await page.goto(withPlot); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
    await g(() => { __game.ach.hold(); });
    await g(() => { const s = document.createElement('style'); s.textContent = '#tuneBtn, #tune { display: none !important; }'; document.head.append(s); });
    await tapOn('#play');
    if (!(await gameUntil(() => !__game.busy && !!__game.build?.state().origin && __game.build.state().inScene, null, 60))) fail('the plot did not come');
    return (await g(() => __game.build.state())).origin;
  };
  // the draw calls of the first plot alone (its group drawn by itself from the game's camera)
  const plotCalls = () => g(() => {
    const R = __game.renderer, o = __game.build.state().origin;
    const grp = __game.scene.children.find((c) => c.name === 'build' && Math.abs(c.position.x - o.x) < 0.01 && Math.abs(c.position.z - o.z) < 0.01);
    R.info.autoReset = false; R.info.reset(); R.render(grp, __game.camera); const n = R.info.render.calls; R.info.autoReset = true;
    return n;
  });
  let saved0 = null;
  try {
    saved0 = await g(() => JSON.stringify(__game.save));
    // 1. a player of before: no domino given, the plot and the record cleared
    await g(() => {
      const s = __game.save;
      if (s.worlds?.glade) { delete s.worlds.glade.build; delete s.worlds.glade.edges; delete s.worlds.glade.beds; delete s.worlds.glade.chain; }
      if (s.parts) delete s.parts.domino;
      localStorage.setItem('amw-save', JSON.stringify(s));
    });
    const o = await open();
    const given = await g(() => __game.save.parts?.domino ?? 0);
    if (given !== 10) fail(`loaded with the glade open, the first set of dominoes is ${given}, 10 expected`);

    // 2. the chains by the levers: a snake of six with a corner, and two then a gap then one
    const SNAKE = [[1, 6, 1], [2, 6, 1], [3, 6, 1], [4, 6, 2], [4, 5, 2], [4, 4, 2]];
    const GAP = [[6, 1, 0], [6, 2, 0], [6, 4, 0]];
    await g(() => __game.build.open());
    if (!(await gameUntil(() => __game.build.isOpen, null, 10))) fail('the building did not open');
    const one = await g(([x, z, r]) => __game.build.put(x, z, 'domino', r), SNAKE[0]);
    if (!one) fail('a domino was not put on an empty cell');
    // on the ground only: nothing on it
    if (await g(() => __game.build.put(1, 6, 'floor'))) fail('a floor was put on a domino');
    await g(() => __game.build.close());
    if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10))) fail('the building did not close');
    await calm();
    const callsOne = await plotCalls();
    await g(() => __game.build.open());
    if (!(await gameUntil(() => __game.build.isOpen, null, 10))) fail('the building did not open again');
    const put = await g((list) => list.map(([x, z, r]) => __game.build.put(x, z, 'domino', r)), [...SNAKE.slice(1), ...GAP]);
    if (!put.every(Boolean)) fail(`not every domino was put: ${JSON.stringify(put)}`);
    await g(() => __game.build.close());
    if (!(await gameUntil(() => !__game.build.isOpen && !__game.busy, null, 10))) fail('the building did not close');
    await calm();
    const callsAll = await plotCalls();
    if (callsAll !== callsOne) fail(`the plot draws ${callsAll} calls with nine dominoes, ${callsOne} with one: they are copies of the batch`);
    const st0 = await g(() => __game.domino.state());
    if (st0.stones !== 9 || !st0.heads.includes('1,6') || !st0.heads.includes('6,1') || !st0.heads.includes('6,4')) fail(`the plot's dominoes: ${JSON.stringify(st0)}`);
    await shot('domino-standing');

    // 3. «Штовхнути» at the first of the snake, by her finger
    const cell = (cx, cz) => ({ x: o.x + cx - 4 + 0.5, z: o.z + cz - 4 + 0.5 });
    const head = cell(1, 6);
    await g((p) => { __game.teleport(p.x - 1.1, p.z); }, head); await calm();
    if (!(await gameUntil(() => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && b.textContent.includes('Штовхнути'); }, null, 10))) fail(`no «Штовхнути» by the first domino: ${await g(() => document.getElementById('btnAct')?.textContent)}`);
    const btn = await center('#btnAct');
    await tapAt(btn.x, btn.y);
    if (!(await gameUntil(() => __game.domino.state().running !== null, null, 5))) fail('the tap on «Штовхнути» pushed nothing');
    // half way: a picture of the chain falling
    await gameUntil(() => (__game.domino.state().running?.started.length ?? 0) >= 4, null, 10);
    await shot('domino-falling');
    if (!(await gameUntil(() => __game.domino.state().running?.phase === 'down', null, 15))) fail(`the chain did not come down: ${JSON.stringify(await g(() => __game.domino.state()))}`);
    const down = await g(() => __game.domino.state().running);
    const want = SNAKE.map(([x, z]) => `${x},${z}`);
    if (down.chain.join(' ') !== want.join(' ')) fail(`the chain fell ${down.chain.join(' ')}, ${want.join(' ')} expected (the corner turned it)`);
    const gaps = down.started.slice(1).map((t, i) => t - down.started[i]);
    if (gaps.some((d) => Math.abs(d - gaps[0]) > 0.02) || gaps[0] < 0.15 || gaps[0] > 0.5) fail(`the dominoes started to fall at ${down.started.map((t) => t.toFixed(2)).join(', ')} s: a hit apart expected`);
    const a = want.map((k) => down.angles[k]);
    if (!(a[5] > 1.4) || a.slice(0, 5).some((v) => !(v > 0.7 && v < 1.4))) fail(`the angles down: ${a.map((v) => v.toFixed(2)).join(', ')} - the last flat, the others leaning`);
    await shot('domino-down');
    const best = await g(() => JSON.parse(localStorage.getItem('amw-save') || '{}').worlds?.glade?.chain?.best ?? null);
    if (best !== 6) fail(`the record on the device is ${best}, 6 expected`);
    if (!(await gameUntil(() => __game.domino.state().running === null, null, 10))) fail('the dominoes did not stand up again');
    const back = await g(() => __game.domino.state());
    if (back.stones !== 9) fail(`after the run ${back.stones} dominoes stand`);

    // 4. a gap ends a chain: two fall, the third stands
    const pushed = await g(() => __game.domino.push(6, 1));
    if (!pushed) fail('the chain with a gap was not pushed');
    if (!(await gameUntil(() => __game.domino.state().running?.phase === 'down', null, 10))) fail('the short chain did not come down');
    const short = await g(() => __game.domino.state().running);
    if (short.chain.join(' ') !== '6,1 6,2' || short.angles['6,4'] !== undefined) fail(`the chain with a gap fell ${short.chain.join(' ')}`);
    if (!(await gameUntil(() => __game.domino.state().running === null, null, 10))) fail('the short chain did not stand up again');

    // 5. «Скільки впаде?» - first where the chain is short, then at the head of the snake
    const offered = () => g(() => { const b = document.getElementById('btnGuess'); return !!b && getComputedStyle(b).display !== 'none'; });
    const pushShown = () => { const b = document.getElementById('btnAct'); return !!b && !b.classList.contains('hidden') && b.textContent.includes('Штовхнути'); };
    const short2 = cell(6, 1);
    await g((p) => { __game.teleport(p.x + 1.1, p.z); }, short2); await calm();
    if (!(await gameUntil(pushShown, null, 10))) fail('no «Штовхнути» by the chain of two');
    if (await offered()) fail('«Скільки впаде?» stands by a chain of two');
    await g((p) => { __game.teleport(p.x - 1.1, p.z); }, head); await calm();
    if (!(await gameUntil(() => { const b = document.getElementById('btnGuess'); return !!b && getComputedStyle(b).display !== 'none'; }, null, 10))) fail('no «Скільки впаде?» by the chain of six');
    await checkLayout('domino-guess-button', true);
    await shot('domino-guess-button');
    const askCard = async () => {
      // (back with the next frame after a card closed)
      if (!(await gameUntil(() => { const b = document.getElementById('btnGuess'); return !!b && b.getBoundingClientRect().width > 0; }, null, 5))) fail('«Скільки впаде?» did not come back');
      const at = await center('#btnGuess');
      await tapAt(at.x, at.y);
      if (!(await gameUntil(() => !!document.getElementById('guessCard'), null, 5))) fail('the tap on «Скільки впаде?» showed no card');
    };
    await askCard();
    const card = await g(() => ({ numbers: [...document.querySelectorAll('#guessCard .tr-play')].map((b) => Number(b.dataset.n)), line: __game.line }));
    if (card.numbers.join(',') !== '5,6,9') fail(`the numbers of the card are ${card.numbers.join(', ')}, 5, 6, 9 expected`);
    if (card.line !== 'glade_domino_ask') fail(`with the card up the line is ${card.line}`);
    await checkLayout('domino-guess-card', true);
    await shot('domino-guess-card');
    await tapOn('#guessNo');
    if (!(await gameUntil(() => !document.getElementById('guessCard') && !__game.busy, null, 5))) fail('✕ did not close the card');
    if (await g(() => __game.domino.state().running)) fail('✕ pushed the chain');
    await askCard();
    await tapOn('#guess_5');
    if (!(await gameUntil(() => __game.domino.state().running !== null, null, 5))) fail('the number picked pushed nothing');
    if (!(await gameUntil(() => document.querySelectorAll('#dominoCounts span').length >= 4, null, 10))) fail('no count over the falling dominoes');
    await shot('domino-guess-falling');
    if (!(await gameUntil(() => __game.domino.state().running?.phase === 'down', null, 15))) fail('the guessed chain did not come down');
    const counted = await g(() => [...document.querySelectorAll('#dominoCounts span')].map((s) => s.textContent).join(' '));
    if (counted !== '1 2 3 4 5 6') fail(`the counts over the dominoes: ${counted}`);
    if (!(await gameUntil(() => __game.line === 'glade_domino_more', null, 15))) fail(`no word that more fell: the line is ${await g(() => __game.line)}`);
    if (!(await gameUntil(() => __game.domino.state().running === null && document.querySelectorAll('#dominoCounts span').length === 0, null, 10))) fail('the dominoes or the counts did not go back');
    console.log(`domino: the first set of 10 given on load; one domino and nine draw the plot in ${callsOne} calls; «Штовхнути» by her finger at the first of the snake: six fell in order through the corner, ${gaps[0].toFixed(2)} s apart, the last flat, the others leaning, the record 6 on the device, all up again; a gap ends a chain (two of three); «Скільки впаде?» by six and not by two: 5, 6, 9, ✕ pushes nothing, 5 picked - counted 1 to 6, «more fell»`);
  } finally {
    if (saved0) await g((t) => { const s = __game.save; for (const k of Object.keys(s)) delete s[k]; Object.assign(s, JSON.parse(t)); localStorage.setItem('amw-save', t); }, saved0);
    await page.goto(base); await page.waitForSelector('#play', { state: 'visible', timeout: T(90000) }); /* clock: page-load */
  }
}
