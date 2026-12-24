/* 2048 Forge rules, income, prestige, soft-lock, golden ingots, and saves. */
(function () {
  const E = GF.engine;
  const B = GF.balance;
  const S = GF.storage;

  function gridFrom(rows, index) {
    const board = {
      id: 1, index: index || 0, size: rows[0].length, tiles: [],
      mode: index ? 'left' : 'manual', cycleIndex: 0, collapsed: false,
      upgrades: { spawn: 0, slide: 0, smart: 0, size: 0, golden: 0, tier: 0, hands: 0, bellows: 0, keen: 0 },
      spawnAcc: 0, slideAcc: 0, heat: 0, heatAcc: 0, stuck: 0, slides: 0,
      highestExp: 1, nextId: 1, stats: { merges: 0 }
    };
    let id = 1;
    for (let r = 0; r < rows.length; r++) {
      for (let c = 0; c < rows[r].length; c++) {
        const v = rows[r][c];
        if (!v) continue;
        board.tiles.push({ id: id++, r: r, c: c, exp: Math.abs(v), golden: v < 0 });
      }
    }
    board.nextId = id;
    E.recomputeHighest(board);
    return board;
  }

  function row0(board) {
    const g = [];
    for (let c = 0; c < board.size; c++) g.push(0);
    board.tiles.forEach(function (t) { if (t.r === 0) g[t.c] = t.golden ? -t.exp : t.exp; });
    return g;
  }

  function fresh(seed) { return E.createGame(mulberry32(seed || 1), 0); }

  (function classicLeft() {
    const cases = [
      [[1, 1, 0, 0], [2, 0, 0, 0]],
      [[1, 1, 1, 1], [2, 2, 0, 0]],
      [[1, 1, 1, 0], [2, 1, 0, 0]],
      [[1, 0, 0, 1], [2, 0, 0, 0]],
      [[2, 1, 1, 0], [2, 2, 0, 0]],
      [[1, 2, 1, 1], [1, 2, 2, 0]],
      [[2, 3, 4, 5], [2, 3, 4, 5]]
    ];
    cases.forEach(function (pair, i) {
      const b = gridFrom([pair[0]], 1);
      const before = JSON.stringify(b.tiles);
      const result = E.applyMove(b, 'left', true);
      assertEqual(JSON.stringify(row0(b)), JSON.stringify(pair[1]), 'case ' + i);
      if (i === cases.length - 1) {
        assert(!result.changed, 'still board');
        assertEqual(JSON.stringify(b.tiles), before, 'failed move does not rewrite');
      }
      assert(E.sane(b), 'sane ' + i);
    });
  })();

  (function goldenSticks() {
    const b = gridFrom([[-1, 1, 0, 0]], 1);
    E.applyMove(b, 'left', false);
    assertEqual(b.tiles.length, 1);
    assertEqual(b.tiles[0].exp, 2);
    assert(b.tiles[0].golden === true, 'gold sticks');
  })();

  (function handKilnDoesNotRunItself() {
    const state = fresh(2);
    const before = state.boards[0].tiles.length;
    E.simulate(state, 30, mulberry32(2), { budgetMs: 2000 });
    assertEqual(state.boards.length, 1, 'only the hand kiln');
    assertEqual(state.boards[0].tiles.length, before, 'no auto spawn');
    assert(state.flux > 0, 'idle tiles still mint a little');
  })();

  (function incomeIdentities() {
    const state = fresh(1);
    const kiln = state.boards[0];
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 1, golden: false }
    ];
    kiln.heat = 0;
    E.recomputeHighest(kiln);
    /* two 2s: sum 4 + bonus 1 = 5, idle activity 0.15 → 0.75/s */
    assertClose(E.totalIncome(state), 0.75, 1e-9, 'idle hand kiln');
    kiln.heat = B.heatCap(kiln);
    assertClose(B.activityMult(kiln), 2.5, 1e-9, 'full heat is 2.5×');
    assertClose(E.totalIncome(state), 12.5, 1e-6, 'worked kiln');
    state.aetherUpgrades.amp = 1;
    assertClose(E.totalIncome(state), 12.5 * 1.05, 1e-6, 'amplifier');
  })();

  (function titheIsACutNotADoubleCount() {
    const state = fresh(3);
    state.flux = 1e9;
    const board = E.unlockBoard(state, mulberry32(1));
    assert(board && board.index === 1, 'apprentice unlocks for Flux alone');
    const report = E.incomeReport(state);
    assertClose(report.perSecond, report.own0 + report.auto + report.tithe, 1e-6, 'total adds the cut once');
    assert(report.tithe > 0 && report.tithe < report.auto, 'tithe is a fraction of the lines');
    const kilnOwn = report.own0;
    const apprentice = report.parts.filter(function (p) { return p.index === 1; })[0];
    assert(apprentice.perSecond > apprentice.core.perSecond, 'apprentice copies kiln income');
    assertClose(apprentice.perSecond, apprentice.core.perSecond + 0.4 * kilnOwn, 1e-6, 'apprentice copy is 40%');
  })();

  (function downwellPaysSixteenAgain() {
    const state = fresh(4);
    state.flux = 1e12;
    E.unlockBoard(state, mulberry32(1));
    E.unlockBoard(state, mulberry32(1));
    const well = state.boards[2];
    well.tiles = [
      { id: 1, r: 0, c: 0, exp: 3, golden: false },
      { id: 2, r: 0, c: 1, exp: 3, golden: false }
    ];
    well.nextId = 3;
    const before = state.flux;
    E.manual(state, well, 'left', mulberry32(2));
    assert(state.flux >= before + 16, 'a merge to 16 pays the tile value a second time');
  })();

  (function buyAllSpreadsRepeatableGlobals() {
    const state = fresh(8);
    state.aetherUpgrades.buyAll = 1;
    state.flux = 500000;
    const before = state.flux;
    const bought = E.buyAllGlobals(state);
    assert(bought > 2, 'buy all purchases several globals');
    assert(state.flux >= 0 && state.flux <= before, 'buy all never spends more than the player has');
    assert(state.flux < before, 'buy all spends Flux');
    assert((state.global.conduit || 0) >= 1, 'conduit gets a share');
    assert((state.global.ledger || 0) === 1, 'affordable one-time ledger is bought');
    const conduit = state.global.conduit || 0;
    const gears = state.global.gears || 0;
    assert(conduit + gears >= 2, 'repeatable spending is not dumped into a single upgrade only');
  })();

  (function spawnEvolutionRaisesTheFloor() {
    const state = fresh(6);
    const line = state.boards[0];
    let table = B.spawnChances(line, state);
    assertEqual(table.floor, 1, 'level 0 still spawns 2s');
    assert(table.odds[0].p > 0, '2s still have a chance');
    line.upgrades.evolve = 8;
    table = B.spawnChances(line, state);
    assertEqual(table.floor, 2, 'level 8 stops 2s');
    assert(!table.odds.some(function (row) { return row.exp === 1 && row.p > 0; }), 'no 2s remain');
    line.upgrades.evolve = 16;
    table = B.spawnChances(line, state);
    assertEqual(table.floor, 3, 'level 16 stops 4s');
    line.index = 6;
    line.highestExp = 5;
    line.upgrades.evolve = 0;
    table = B.spawnChances(line, state);
    const four = table.odds.filter(function (row) { return row.exp === 2; })[0];
    const eight = table.odds.filter(function (row) { return row.exp === 3; })[0];
    assert(four && four.p >= 0.39, 'Heavy Ingots still favors 4s');
    assert(eight && eight.p >= 0.17, 'Heavy Ingots still adds 8s later');
    line.upgrades.evolve = 8;
    table = B.spawnChances(line, state);
    assertEqual(table.floor, 2, 'evolved Heavy Ingots no longer spawns 2s');
    const heavyEight = table.odds.filter(function (row) { return row.exp === 3; })[0];
    assert(heavyEight && heavyEight.p >= 0.39, 'Heavy Ingots boost moves up with the floor');
  })();

  (function wideFloorStaysLargest() {
    assertEqual(B.startSize(4), 5, 'wide floor starts at 5');
    assertEqual(B.maxSize(4), 9, 'wide floor can reach 9');
    assertEqual(B.maxSize(1), 8, 'other lines stop at 8');
    assertEqual(B.startSize(12), 4, 'bulk crucible no longer starts at 6');
    assert(B.maxSize(4) > B.maxSize(12), 'wide floor ends larger than bulk');
  })();

  (function manualBurstAndNoAutoUpgrade() {
    const state = fresh(4);
    const kiln = state.boards[0];
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 1, golden: false }
    ];
    kiln.nextId = 3;
    const before = state.flux;
    const result = E.manual(state, kiln, 'left', mulberry32(1));
    assert(result.changed, 'merge');
    assert(result.burst > 0, 'hand kiln pays a burst');
    assert(state.flux > before, 'burst is flux');
    assertEqual(kiln.heat, 1, 'heat rises');
    assert(!E.buyUpgrade(state, kiln, 'spawn'), 'the hand kiln cannot buy a slide engine');
  })();

  (function heatDoesNotBankIdleTime() {
    const state = fresh(2);
    const kiln = state.boards[0];
    E.simulate(state, 8, mulberry32(2), { budgetMs: 2000 });
    assertEqual(kiln.heat, 0, 'idle kiln stays cold');
    assertEqual(kiln.heatAcc || 0, 0, 'a cold kiln does not bank decay time');
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 1, golden: false }
    ];
    kiln.nextId = 3;
    E.manual(state, kiln, 'left', mulberry32(1));
    assertEqual(kiln.heat, 1, 'the slide heats the kiln');
    E.simulate(state, 1, mulberry32(2), { budgetMs: 2000 });
    assertEqual(kiln.heat, 1, 'heat lasts through the first second');
    E.simulate(state, 2.4, mulberry32(2), { budgetMs: 2000 });
    assertEqual(kiln.heat, 0, 'heat falls after the decay interval');
  })();

  (function softLockRemovesAboutAThirdAtRandom() {
    const state = fresh(5);
    const kiln = state.boards[0];
    kiln.tiles = [];
    let id = 1;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) kiln.tiles.push({ id: id, r: r, c: c, exp: id++, golden: false });
    }
    kiln.nextId = id;
    E.recomputeHighest(kiln);
    assert(!E.canMove(kiln), 'unique full board is stuck');
    const removed = E.softLock(state, kiln, mulberry32(9));
    assertEqual(removed.length, 5, '16 tiles lose floor(16/3) = 5');
    assertEqual(kiln.tiles.length, 11, 'eleven tiles remain');
    assert(E.sane(kiln), 'sane after a jam');
    const keptHigh = kiln.tiles.some(function (t) { return t.exp === 16; });
    assert(keptHigh || removed.some(function (t) { return t.exp === 16; }), 'the old champion may survive');
    state.aetherUpgrades.insurance = 1;
    kiln.tiles = [];
    id = 1;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) kiln.tiles.push({ id: id, r: r, c: c, exp: ((id - 1) % 8) + 1, golden: false });
    }
    kiln.nextId = 17;
    const insured = E.softLock(state, kiln, mulberry32(9));
    assertEqual(insured.length, 4, 'level 1 cover removes floor(16 × 0.3) = 4');
    state.aetherUpgrades.insurance = 15;
    kiln.tiles = [];
    id = 1;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) kiln.tiles.push({ id: id, r: r, c: c, exp: ((id - 1) % 8) + 1, golden: false });
    }
    const late = E.softLock(state, kiln, mulberry32(4));
    assertEqual(late.length, 1, 'level 15 removes floor(16 × 1/3 × 0.2) = 1');
    assertClose(B.jamCover({ aetherUpgrades: { insurance: 15 } }), 0.8, 1e-9, 'cover caps at 80%');
    kiln.tiles = [];
    E.softLock(state, kiln, mulberry32(1));
    assertEqual(kiln.tiles.length, 1, 'an empty board is seeded');
    assertEqual(kiln.tiles[0].exp, 1, 'the seed is a 2');
    const result = E.manual(state, kiln, 'left', mulberry32(3));
    assert(result.softLock || result.changed || E.canMove(kiln), 'a stuck kiln can be struck');
  })();

  (function aetherIsACubeRootOfLifetime() {
    const state = fresh(1);
    state.totalFlux = B.AETHER_DIV;
    let info = E.aetherBreakdown(state);
    assertEqual(info.total, 1, 'one aether at the divisor');
    state.totalFlux = B.AETHER_DIV * 8;
    info = E.aetherBreakdown(state);
    assertEqual(info.total, 2, 'eight times the flux is two aether');
    const paid = E.prestige(state, mulberry32(1));
    assertEqual(paid.total, 2);
    assertEqual(state.aether, 2);
    assertEqual(state.totalAether, 2);
    assertEqual(state.boards.length, 1);
    assertEqual(state.boards[0].index, 0);
    assertEqual(state.global.conduit, 0, 'run upgrades reset');
    state.totalFlux = B.AETHER_DIV * 8;
    assertEqual(E.aetherBreakdown(state).total, 0, 'the same lifetime does not pay twice');
    state.aetherUpgrades.echo = 1;
    state.prestiges = 1;
    const ach = Object.keys(state.achievements || {}).length;
    assertClose(B.permanentMult(state), 1.01 * 1.02 * (1 + 0.01 * ach), 1e-9, 'memory is 1% of prestige count, plus Remnants and achievements');
  })();

  (function bulkLeverAndBuyMax() {
    const state = fresh(1);
    state.boards.push({
      id: 2, index: 1, size: 4, tiles: [{ id: 1, r: 0, c: 0, exp: 1, golden: false }],
      mode: 'cycle', cycleIndex: 0, collapsed: false,
      upgrades: { spawn: 0, slide: 0, smart: 0, size: 0, golden: 0, tier: 0, hands: 0, bellows: 0, keen: 0 },
      spawnAcc: 0, slideAcc: 0, heat: 0, heatAcc: 0, stuck: 0, slides: 0, highestExp: 1, nextId: 2, stats: { merges: 0 }
    });
    state.flux = 1e12;
    assertEqual(E.buyMax(state, state.boards[1], 'spawn'), 0, 'buy max is locked');
    state.aether = 80;
    assert(E.buyAether(state, 'bulkMax'), 'buy the lever');
    const n = E.buyMax(state, state.boards[1], 'spawn');
    assert(n > 1, 'buy max spends');
    assertEqual(E.buyMax(state, state.boards[1], 'golden'), 0, 'only the speed category');
  })();

  (function goldenIngot() {
    const rng = mulberry32(11);
    const state = fresh(8);
    assertClose(B.goldenMean(state), 300, 1e-9, 'base ingot mean is 300 seconds');
    state.goldenGap = 1;
    state.goldenAcc = 0.95;
    state.boards[0].tiles = [{ id: 1, r: 0, c: 0, exp: 6, golden: false }];
    E.recomputeHighest(state.boards[0]);
    E.simulate(state, 0.2, rng, { budgetMs: 2000 });
    assert(state.goldenWindow > 0, 'an ingot appears');
    assert(state.goldenX >= 0.08 && state.goldenX <= 0.92, 'the ingot has a fall lane');
    const result = E.clickGolden(state, mulberry32(4));
    assert(result && result.type, 'clicking pays');
    assertEqual(state.goldenWindow, 0, 'the ingot is gone');
    assertEqual(state.stats.goldenClicked, 1, 'click counted');
    state.goldenGap = 1;
    state.goldenAcc = 0.99;
    E.simulate(state, 0.2, rng, { budgetMs: 2000 });
    assert(state.goldenWindow > 0, 'another ingot appears');
    const fluxBefore = state.flux;
    state.goldenWindow = 0.01;
    E.simulate(state, 0.05, rng, { budgetMs: 2000 });
    assertEqual(state.stats.goldenMissed, 1, 'an unclicked fall is a miss');
    assertEqual(state.goldenWindow, 0, 'a missed ingot is gone');
    assert(state.flux >= fluxBefore, 'income may continue after a miss');
    state.aetherUpgrades.dragon = 1;
    state.goldenLive = true;
    state.goldenWindow = 0.01;
    const bankFlux = state.flux;
    E.simulate(state, 0.05, mulberry32(2), { budgetMs: 2000 });
    assertEqual(state.stats.goldenMissed, 2, 'banked miss still counts');
    assert(state.flux > bankFlux || (state.buffs && state.buffs.length) || state.boards[0].heat > 0 || state.goldenGap < 30, 'Banked Ingots pays a partial reward');
  })();

  (function offlineIsWeakerThanLive() {
    function run(offline) {
      const rng = mulberry32(21);
      const state = E.createGame(rng, 0);
      state.boards[0].tiles = [{ id: 1, r: 0, c: 0, exp: 5, golden: false }];
      state.boards[0].nextId = 2;
      state.boards[0].heat = 0;
      E.recomputeHighest(state.boards[0]);
      state.flux = 0;
      state.totalFlux = 0;
      state.runFlux = 0;
      state.goldenGap = 1e9;
      E.simulate(state, 100, rng, { offline: offline, budgetMs: 2000 });
      return state.flux;
    }
    const live = run(false);
    const away = run(true);
    assert(live > 10, 'live income');
    assert(away > 0, 'offline still pays');
    assert(away < live * 0.35, 'offline starts near 20% (' + away + ' vs ' + live + ')');
  })();

  (function oldSaveIsRetired() {
    const mem = S.memory();
    mem.setItem('gridforge-save-v1', JSON.stringify({ version: 1, flux: 10, boards: [{ tiles: [] }] }));
    let retired = false;
    try { S.load(mem); } catch (err) { retired = err.message === 'retired'; }
    assert(retired, 'GRIDFORGE save is retired');
    assertEqual(mem.getItem('gridforge-save-v1'), null, 'old key removed');
    assert(mem.getItem(S.CORRUPT), 'raw backup kept');
    const state = fresh(1);
    state.flux = 42;
    assert(S.save(state, mem));
    const loaded = S.load(mem);
    assertClose(loaded.flux, 42, 1e-6);
    const exported = S.exportString(state);
    assert(exported.indexOf('FORGE3:') === 0, 'new prefix');
    let threw = false;
    try { S.importString('GRIDFORGE1:eyJ2ZXJzaW9uIjoxfQ=='); } catch (err) { threw = true; }
    assert(threw, 'old export string is refused');
  })();

  (function simulationStaysSane() {
    const rng = mulberry32(42);
    const state = E.createGame(rng, 0);
    state.flux = 1e15;
    while (state.boards.length < 4) {
      E.unlockBoard(state, rng);
    }
    E.simulate(state, 40, rng, { budgetMs: 3000 });
    state.boards.forEach(function (b) { assert(E.sane(b), 'sane board ' + b.index); });
    assert(isFinite(state.flux), 'flux finite');
  })();

  (function keystonesPersistBakedDoesNot() {
    const state = fresh(6);
    state.totalFlux = B.AETHER_DIV * 8;
    state.keystones = 4;
    state.keystoneUps = { lumpOven: 2 };
    state.stats.keystonesEarned = 4;
    state.boards[0].baked = 500;
    const paid = E.prestige(state, mulberry32(6));
    assert(paid && paid.total === 2, 'prestige pays');
    assertEqual(state.keystones, 4, 'keystones stay');
    assertEqual(state.keystoneUps.lumpOven, 2, 'keystone purchases stay');
    assertEqual(state.stats.keystonesEarned, 4, 'lifetime keystone count stays');
    assertEqual(state.boards[0].baked || 0, 0, 'baked board income ends with the run');
    assertEqual(B.KEYSTONE_NAME, 'Keystones', 'display name lives in one constant');
    const mem = S.memory();
    assert(S.save(state, mem), 'save the persistent currencies');
    const loaded = S.load(mem);
    assertEqual(loaded.keystones, 4, 'keystones reload');
    assertEqual(loaded.keystoneUps.lumpOven, 2, 'keystone purchases reload');
    assertEqual(loaded.stats.keystonesEarned, 4, 'lifetime keystone count reloads');
    assertEqual(loaded.boards[0].baked || 0, 0, 'baked income is not in the new run');
  })();

  (function boardTools() {
    const HOUR = 3600000;
    const t0 = 1700000000000;
    const state = fresh(3);
    state.aetherUpgrades.undo = 1;
    state.aetherUpgrades.swap = 1;
    state.aetherUpgrades.erase = 1;
    const kiln = state.boards[0];
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 1, golden: false },
      { id: 3, r: 1, c: 0, exp: 2, golden: false }
    ];
    kiln.nextId = 4;
    kiln.heat = 0;
    const flux0 = state.flux;
    const moved = E.manual(state, kiln, 'left', mulberry32(3));
    assert(moved.changed, 'slide merges');
    assert(state.flux > flux0, 'the merge pays Flux');
    const paid = state.flux - flux0;
    const after = kiln.tiles.map(function (t) { return t.exp + '@' + t.r + ',' + t.c; }).join(' ');
    assert(E.undoMove(state, kiln, t0).ok, 'undo the slide');
    assertEqual(state.flux, flux0, 'Flux from the move is returned');
    assertEqual(kiln.heat, 0, 'heat from the slide is returned');
    const back = kiln.tiles.map(function (t) { return t.exp + '@' + t.r + ',' + t.c; }).sort().join(' ');
    assertEqual(back, '1@0,0 1@0,1 2@1,0', 'tiles are back where they were');
    assert(after !== back, 'the move had changed the board');
    assertEqual(paid > 0, true, 'payout was real');
    assertEqual(E.undoMove(state, kiln, t0).reason, 'empty', 'no second undo without a new move');
    assertEqual((state.cooldowns.undo || 0) > 0, true, 'the successful undo spent its charge');
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 3, exp: 1, golden: false }
    ];
    E.manual(state, kiln, 'left', mulberry32(9));
    assertEqual(E.undoMove(state, kiln, t0 + HOUR).reason, 'cooldown', 'undo rests for 24 hours at level 1');
    assert(E.undoMove(state, kiln, t0 + 24 * HOUR).ok, 'undo is ready again after 24 hours');
    state.aetherUpgrades.undo = 2;
    state.cooldowns.undo = t0;
    assertEqual(E.toolReady(state, 'undo', t0 + 12 * HOUR), true, 'level 2 rests 12 hours');

    state.cooldowns.swap = 0;
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 3, golden: false },
      { id: 2, r: 0, c: 2, exp: 5, golden: true }
    ];
    assert(E.armTool(state, kiln, 'swap', t0).armed, 'arm swap');
    assert(E.pickTile(state, kiln, 1, t0).pending, 'first tile');
    assertEqual(E.manual(state, kiln, 'left', mulberry32(1)).paused, true, 'arrows wait during a selection');
    assert(E.armTool(state, kiln, 'swap', t0).cancelled, 'clicking swap again cancels');
    assertEqual(state.cooldowns.swap || 0, 0, 'a cancel spends no charge');
    assert(E.armTool(state, kiln, 'swap', t0).armed, 'arm swap again');
    E.pickTile(state, kiln, 1, t0);
    assert(E.pickTile(state, kiln, 2, t0).ok, 'second tile swaps');
    const swapped = {};
    kiln.tiles.forEach(function (t) { swapped[t.id] = t.c; });
    assertEqual(swapped[1], 2, 'tile 1 moved');
    assertEqual(swapped[2], 0, 'tile 2 moved');
    assertEqual(state.cooldowns.swap, t0, 'swap spent its charge');
    assertEqual(E.armTool(state, kiln, 'swap', t0 + 1000).reason, 'cooldown', 'swap then rests');

    state.cooldowns.erase = 0;
    kiln.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 1, golden: false },
      { id: 3, r: 1, c: 1, exp: 4, golden: false }
    ];
    assert(E.armTool(state, kiln, 'erase', t0 + 30 * HOUR).armed, 'arm erase');
    const erased = E.eraseValue(state, kiln, 1, t0 + 30 * HOUR);
    assert(erased.ok && erased.removed === 2, 'both 2s are removed');
    assertEqual(kiln.tiles.length, 1, 'the 16 stays');
    assertEqual(kiln.tiles[0].exp, 4, 'remaining tile is the 16');
    assertEqual(state.cooldowns.erase, t0 + 30 * HOUR, 'erase spent its charge');
    kiln.tiles = [{ id: 1, r: 0, c: 0, exp: 1, golden: false }];
    state.cooldowns.erase = 0;
    E.armTool(state, kiln, 'erase', t0 + 60 * HOUR);
    assert(E.eraseValue(state, kiln, 1, t0 + 60 * HOUR).ok, 'erasing the last tile');
    assertEqual(kiln.tiles.length, 1, 'an empty board is seeded');
    assertEqual(kiln.tiles[0].exp, 1, 'the seed is a 2');

    const mem = S.memory();
    state.cooldowns.undo = t0 + 3 * HOUR;
    assert(S.save(state, mem));
    const loaded = S.load(mem);
    assertEqual(loaded.cooldowns.undo, t0 + 3 * HOUR, 'cooldown reloads');
    assertEqual(loaded.cooldowns.swap, t0, 'swap cooldown reloads');
    assertEqual(E.toolReady(loaded, 'undo', t0 + 3 * HOUR + 1000), false, 'a reloaded cooldown still blocks');
    assert(loaded.boards[0].moveHist, 'the last move reloads');
    const histTiles = loaded.boards[0].moveHist.tiles.length;
    assert(E.undoMove(loaded, loaded.boards[0], t0 + 3 * HOUR + 24 * HOUR).ok, 'undo works after reload');
    assert(loaded.boards[0].tiles.length !== histTiles || loaded.boards[0].moveHist === null, 'history was consumed');
  })();

  (function autoPausesWhileChoosing() {
    const state = fresh(4);
    state.aetherUpgrades.swap = 1;
    const line = E.createBoard(state, 1, mulberry32(4));
    line.mode = 'auto';
    line.upgrades.auto = 6;
    line.upgrades.slide = 40;
    line.upgrades.spawn = 40;
    line.tiles = [
      { id: 1, r: 0, c: 0, exp: 1, golden: false },
      { id: 2, r: 0, c: 1, exp: 2, golden: false }
    ];
    line.nextId = 3;
    line.slideAcc = 0;
    line.spawnAcc = 0;
    state.boards.push(line);
    const still = '1@0,0 2@0,1';
    E.armTool(state, line, 'swap', 5000);
    E.simulate(state, 20, mulberry32(4), { budgetMs: 2000 });
    const held = line.tiles.map(function (t) { return t.exp + '@' + t.r + ',' + t.c; }).sort().join(' ');
    assertEqual(held, still, 'auto does not slide or spawn during a selection');
    E.cancelTool(state);
    E.simulate(state, 20, mulberry32(5), { budgetMs: 2000 });
    const later = line.tiles.map(function (t) { return t.exp + '@' + t.r + ',' + t.c; }).sort().join(' ');
    assert(later !== still, 'auto resumes after the selection ends');
  })();

  (function keepAGlobalPersistsAndApplies() {
    const state = fresh(7);
    assertEqual(E.keystonesUnlocked(state), false, 'fresh forge has not unlocked keystones');
    state.totalFlux = B.AETHER_DIV * 8;
    state.aetherUpgrades.keep = 2;
    state.global.ledger = 1;
    state.global.conduit = 4;
    state.global.sparkManual = 1;
    state.keystoneUps = { lumpOven: 1 };
    E.setKeepKeys(state, ['conduit', 'ledger', 'sparkManual']);
    assertEqual(state.keepKeys.join(','), 'conduit,ledger', 'keep level 2 stores two keys');
    const paid = E.prestige(state, mulberry32(7));
    assert(paid && paid.total === 2, 'prestige pays');
    assertEqual(state.global.conduit, 4, 'chosen conduit stays');
    assertEqual(state.global.ledger, 1, 'chosen ledger stays');
    assertEqual(state.global.sparkManual, 0, 'an unchosen global resets');
    assertEqual(state.keystoneUps.lumpOven, 1, 'keystone purchases still stay');
    assertEqual(state.keepKeys.join(','), 'conduit,ledger', 'the keep choice survives prestige');
    const mem = S.memory();
    assert(S.save(state, mem), 'save keep keys');
    const loaded = S.load(mem);
    assertEqual((loaded.keepKeys || []).join(','), 'conduit,ledger', 'keep keys reload');
    loaded.totalFlux = B.AETHER_DIV * 27;
    const again = E.prestige(loaded, mulberry32(8));
    assert(again && again.total > 0, 'second prestige pays');
    assertEqual(loaded.global.conduit, 4, 'saved keep choice still applies');
    assertEqual(loaded.global.ledger, 1, 'second kept global still applies');
    assertEqual(E.keystonesUnlocked(loaded), true, 'keystone purchases keep the currency unlocked');
  })();

  (function achievementsReachFiftyAndPersist() {
    const list = GF.registry.achievements || [];
    assert(list.length >= 50, 'at least 50 achievements');
    const ids = {};
    list.forEach(function (a) {
      assert(!ids[a.id], 'achievement ids stay unique');
      ids[a.id] = 1;
      assert(GF.registry.icons.ART[a.icon], 'achievement icon exists for ' + a.id);
    });
    ['first-buy', 'first-merge', 'prestige', 'full-house'].forEach(function (id) {
      assert(ids[id], 'existing achievement ' + id + ' stays');
    });
    const state = fresh(9);
    state.achievements = { 'first-merge': 1, prestige: 1 };
    state.stats.totalMerges = 1;
    state.prestiges = 1;
    E.grantAchievements(state);
    assert(state.achievements['first-merge'], 'an older unlocked achievement stays');
    const beforeCount = Object.keys(state.achievements).length;
    const before = B.permanentMult(state);
    state.achievements['tile-128'] = 1;
    assertClose(B.permanentMult(state) / before, (1 + 0.01 * (beforeCount + 1)) / (1 + 0.01 * beforeCount), 1e-9, 'each achievement adds about 1%');
    state.keystones = 4;
    state.remnants = { rimTally: 1 };
    state.totalFlux = B.AETHER_DIV * 8;
    E.prestige(state, mulberry32(9));
    assert(state.achievements['first-merge'] && state.achievements.prestige, 'achievements survive prestige');
    assertEqual(state.keystones, 4, 'keystones survive prestige');
    assert(state.remnants.rimTally, 'Remnants survive prestige');
    const mem = S.memory();
    assert(S.save(state, mem), 'save achievements');
    const loaded = S.load(mem);
    assert(loaded.achievements['first-merge'], 'saved achievements reload');
  })();

  (function loreStagesRemnantsAndSaves() {
    const state = fresh(4);
    GF.lore.note(state, 'start');
    assert(state.lore.found.ash, 'opening the forge finds the ash fragment');
    state.stats.totalMerges = 1;
    GF.lore.note(state, 'merge', { kiln: true });
    assert(state.lore.found.law, 'the first merge finds the Law of Pairs');
    GF.lore.note(state, 'jam');
    assert(state.lore.found.jam, 'a jam finds its fragment');
    const jam = GF.lore.fragmentById('jam');
    assert(jam.text.indexOf('quarter') === -1, 'jam lore does not state a conflicting fraction');
    assert(GF.lore.upgradeLine('insurance') === '', 'Jam Insurance stays out of the lore');
    state.prestiges = 0;
    state.totalFlux = B.AETHER_DIV * 8;
    state.keystones = 3;
    const paid = E.prestige(state, mulberry32(4));
    assert(paid && paid.total > 0, 'prestige pays');
    assertEqual(state.keystones, 3, 'keystones stay after prestige');
    assert(state.remnants.rimTally, 'the first prestige uncovers a Remnant');
    assert(state.lore.found['ash-memory'], 'the first prestige opens Part Four');
    assert(!state.lore.found.singularity, 'Part Six stays closed before the end');
    const mem = S.memory();
    assert(S.save(state, mem), 'save lore');
    const loaded = S.load(mem);
    assert(loaded.remnants.rimTally, 'Remnants reload');
    assert(loaded.lore.found.law, 'found fragments reload');
    assertEqual(loaded.keystones, 3, 'keystones reload');
    const old = fresh(5);
    delete old.lore;
    delete old.remnants;
    const mem2 = S.memory();
    assert(S.save(old, mem2), 'save without lore fields');
    const revived = S.load(mem2);
    assert(revived.lore && revived.remnants, 'an older save gains empty lore fields');
  })();

  (function tileImagesMigrateAndReload() {
    const state = fresh(3);
    state.aetherUpgrades.palette = 5;
    state.settings.theme = 'custom';
    state.settings.tileImages = [
      { exp: 3, src: 'data:image/png;base64,aaa', pixel: true },
      { exp: 5, src: 'data:image/jpeg;base64,bbb', pixel: false }
    ];
    const mem = S.memory();
    assert(S.save(state, mem), 'save mapped tile images');
    const loaded = S.load(mem);
    assertEqual(loaded.settings.tileImages.length, 2, 'mapped images reload');
    assertEqual(loaded.settings.tileImages[0].exp, 3, 'first image keeps its tile number');
    assertEqual(loaded.settings.tileImages[1].exp, 5, 'second image keeps its tile number');
    assertEqual(loaded.settings.tileImages[0].pixel, true, 'pixel flag reloads');
    const legacy = JSON.parse(mem.getItem(S.KEY));
    legacy.settings.tileImages = ['data:image/png;base64,ccc', 'data:image/jpeg;base64,ddd'];
    mem.setItem(S.KEY, JSON.stringify(legacy));
    const migrated = S.load(mem);
    assertEqual(migrated.settings.tileImages[0].exp, 1, 'legacy first image maps to tile 2');
    assertEqual(migrated.settings.tileImages[1].exp, 2, 'legacy second image maps to tile 4');
    assertEqual(migrated.settings.tileImages[0].src.indexOf('data:image/'), 0, 'legacy image data stays');
  })();

  console.log('  assertions held');
})();
