/* 2048 Forge rules. No DOM. Income, merges, prestige, and time all live here. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});
  const DIRS = ['up', 'right', 'down', 'left'];

  function B() { return GF.balance; }

  function emptyUpgrades() {
    return { spawn: 0, slide: 0, auto: 0, size: 0, golden: 0, stoke: 0, hands: 0, bellows: 0, keen: 0, evolve: 0 };
  }

  function emptyAether() {
    const out = {};
    const list = (GF.registry && GF.registry.prestige) || [];
    for (let i = 0; i < list.length; i++) out[list[i].key] = 0;
    return out;
  }

  function emptyGlobal() {
    const out = {};
    const list = (GF.registry && GF.registry.global) || [];
    for (let i = 0; i < list.length; i++) out[list[i].key] = 0;
    return out;
  }

  function emptyStats() {
    return {
      highestExpEver: 1, totalMerges: 0, manualMoves: 0, goldensSpawned: 0,
      softLocks: 0, salvageFlux: 0, spawns: 0, runs: 1,
      goldenClicked: 0, goldenMissed: 0, keystonesEarned: 0, upgradesBought: 0
    };
  }

  function makeGrid(board) {
    const n = board.size;
    const g = new Array(n);
    for (let r = 0; r < n; r++) g[r] = new Array(n).fill(null);
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (t.r >= 0 && t.c >= 0 && t.r < n && t.c < n) g[t.r][t.c] = t;
    }
    return g;
  }

  function orderedCoords(n, dir, i) {
    const coords = new Array(n);
    for (let k = 0; k < n; k++) {
      if (dir === 'left') coords[k] = [i, k];
      else if (dir === 'right') coords[k] = [i, n - 1 - k];
      else if (dir === 'up') coords[k] = [k, i];
      else coords[k] = [n - 1 - k, i];
    }
    return coords;
  }

  function recomputeHighest(board) {
    let m = 0;
    for (let i = 0; i < board.tiles.length; i++) {
      if (board.tiles[i].exp > m) m = board.tiles[i].exp;
    }
    board.highestExp = m;
    return m;
  }

  function noteHighest(state, board) {
    if (board.highestExp > (state.runHighest || 0)) state.runHighest = board.highestExp;
    if (board.highestExp > state.stats.highestExpEver) state.stats.highestExpEver = board.highestExp;
  }

  function maxExp(state) {
    let m = 0;
    for (let i = 0; i < state.boards.length; i++) {
      if (state.boards[i].highestExp > m) m = state.boards[i].highestExp;
    }
    return m;
  }

  function sane(board) {
    const seen = new Set();
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (t.r < 0 || t.c < 0 || t.r >= board.size || t.c >= board.size) return false;
      if (!(t.exp >= 1) || !isFinite(t.exp)) return false;
      const k = t.r + ',' + t.c;
      if (seen.has(k)) return false;
      seen.add(k);
    }
    return true;
  }

  function canMove(board) {
    const n = board.size;
    const count = board.tiles.length;
    if (count === 0) return false;
    if (count < n * n) return true;
    const g = makeGrid(board);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!g[r][c]) return true;
        const e = g[r][c].exp;
        if (c + 1 < n && g[r][c + 1] && g[r][c + 1].exp === e) return true;
        if (r + 1 < n && g[r + 1][c] && g[r + 1][c].exp === e) return true;
      }
    }
    return false;
  }

  function applyMove(board, dir, collect) {
    const n = board.size;
    const g = makeGrid(board);
    const nextTiles = [];
    const events = [];
    let merges = 0;
    let mergeValue = 0;
    let highMergeValue = 0;
    let mergeExp = 1;
    let changed = false;

    for (let i = 0; i < n; i++) {
      const coords = orderedCoords(n, dir, i);
      const line = [];
      for (let k = 0; k < n; k++) {
        const cell = g[coords[k][0]][coords[k][1]];
        if (cell) line.push(cell);
      }
      let place = 0;
      for (let t = 0; t < line.length; t++) {
        const cur = line[t];
        const nxt = line[t + 1];
        const dest = coords[place];
        if (nxt && nxt.exp === cur.exp) {
          const exp = cur.exp + 1;
          const golden = !!(cur.golden || nxt.golden);
          const value = Math.pow(2, exp);
          merges += 1;
          mergeValue += value;
          if (exp >= 4) highMergeValue += value;
          if (exp > mergeExp) mergeExp = exp;
          changed = true;
          if (collect) {
            events.push({
              kind: 'merge', id: cur.id, fromR: cur.r, fromC: cur.c,
              toR: dest[0], toC: dest[1], exp: exp, golden: golden,
              absorbedId: nxt.id, value: value
            });
          }
          nextTiles.push({ id: cur.id, r: dest[0], c: dest[1], exp: exp, golden: golden });
          t += 1;
          place += 1;
        } else {
          if (cur.r !== dest[0] || cur.c !== dest[1]) {
            changed = true;
            if (collect) {
              events.push({
                kind: 'slide', id: cur.id, fromR: cur.r, fromC: cur.c,
                toR: dest[0], toC: dest[1], exp: cur.exp, golden: !!cur.golden
              });
            }
          }
          nextTiles.push({ id: cur.id, r: dest[0], c: dest[1], exp: cur.exp, golden: !!cur.golden });
          place += 1;
        }
      }
    }

    if (nextTiles.length !== board.tiles.length) changed = true;
    if (!changed) {
      return { changed: false, events: [], merges: 0, mergeValue: 0, highMergeValue: 0, mergeExp: 1, salvaged: [], spawn: null };
    }
    board.tiles = nextTiles;
    recomputeHighest(board);
    return { changed: true, events: events, merges: merges, mergeValue: mergeValue, highMergeValue: highMergeValue, mergeExp: mergeExp, salvaged: [], spawn: null };
  }

  function cornered(board) {
    const n = board.size;
    let best = null;
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      if (!best || t.exp > best.exp) best = t;
    }
    if (!best) return false;
    const edgeR = best.r === 0 || best.r === n - 1;
    const edgeC = best.c === 0 || best.c === n - 1;
    return edgeR && edgeC;
  }

  function scoreMove(board, dir, level, fast) {
    const clone = cloneBoard(board);
    const result = applyMove(clone, dir, false);
    if (!result.changed) return null;
    const empty = clone.size * clone.size - clone.tiles.length;
    let score;
    if (level <= 1) score = result.merges * 1000 + result.mergeValue;
    else if (level === 2) score = result.mergeValue * 10 + result.merges * 80 + empty * 2;
    else {
      const n = clone.size;
      let corner = 0;
      let max = null;
      const grid = [];
      for (let r = 0; r < n; r++) grid.push(new Array(n).fill(0));
      for (let i = 0; i < clone.tiles.length; i++) {
        const t = clone.tiles[i];
        grid[t.r][t.c] = t.exp;
        const edge = Math.min(t.r, n - 1 - t.r) + Math.min(t.c, n - 1 - t.c);
        corner += t.exp * (n * 2 - edge);
        if (!max || t.exp > max.exp) max = t;
      }
      if (max && max.r === n - 1 && max.c === 0) corner += max.exp * 80;
      let mono = 0;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (c + 1 < n) mono -= Math.abs(grid[r][c] - grid[r][c + 1]);
          if (r + 1 < n) mono -= Math.abs(grid[r][c] - grid[r + 1][c]);
        }
      }
      score = result.mergeValue * 8 + result.merges * 40 + empty * 28 + corner + mono * 4;
      if (level >= 4 && !fast) {
        let follow = 0;
        const weight = level >= 6 ? 0.7 : 0.45;
        for (let i = 0; i < DIRS.length; i++) {
          const c2 = cloneBoard(clone);
          const r2 = applyMove(c2, DIRS[i], false);
          if (!r2.changed) continue;
          const s2 = r2.mergeValue * 10 + r2.merges * 40;
          if (s2 > follow) follow = s2;
        }
        score += follow * weight;
      }
    }
    return { dir: dir, score: score };
  }

  function cloneBoard(board) {
    return {
      index: board.index,
      size: board.size,
      tiles: board.tiles.map(function (t) {
        return { id: t.id, r: t.r, c: t.c, exp: t.exp, golden: !!t.golden };
      }),
      upgrades: board.upgrades,
      highestExp: board.highestExp
    };
  }

  function bestDir(board, fast, autoLv) {
    const level = autoLv || board.upgrades.auto || 1;
    const use = level <= 2 ? 1 : level === 3 ? 2 : level === 4 ? 3 : level >= 6 ? 6 : 4;
    let best = null;
    for (let i = 0; i < DIRS.length; i++) {
      const scored = scoreMove(board, DIRS[i], use, fast);
      if (!scored) continue;
      if (!best || scored.score > best.score) best = scored;
    }
    return best ? best.dir : 'down';
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  /**
   * No legal moves: remove about one third of the tiles at random.
   * Jam Insurance lowers that fraction. Crown Works uses the same rule.
   * An emptied board is seeded with a single 2.
   */
  function softLock(state, board, rng) {
    const tiles = board.tiles.slice();
    if (!tiles.length) {
      board.tiles.push({ id: board.nextId++, r: 0, c: 0, exp: 1, golden: false });
      recomputeHighest(board);
      return [];
    }
    const frac = B().jamRemoveFraction(state || {});
    let killN = Math.floor(tiles.length * frac + 1e-9);
    if (killN < 1) killN = 1;
    if (killN > tiles.length) killN = tiles.length;
    const shuffled = shuffle(tiles, rng);
    const removed = shuffled.slice(0, killN);
    board.tiles = shuffled.slice(killN);
    if (!board.tiles.length) {
      board.tiles.push({ id: board.nextId++, r: 0, c: 0, exp: 1, golden: false });
    }
    recomputeHighest(board);
    return removed;
  }

  function pay(state, amount) {
    if (!amount || !isFinite(amount)) return;
    state.flux += amount;
    state.totalFlux += amount;
    state.runFlux += amount;
  }

  function refund(state, board, removed) {
    if (!removed || !removed.length) return 0;
    let face = 0;
    for (let i = 0; i < removed.length; i++) face += Math.pow(2, removed[i].exp);
    const gain = face * B().jamRefund(state);
    pay(state, gain);
    state.stats.softLocks += 1;
    state.stats.salvageFlux += gain;
    if (GF.lore) GF.lore.note(state, 'jam');
    return gain;
  }

  function checkFill(state, board) {
    const full = board.tiles.length >= board.size * board.size && board.size > 0;
    if (!full) {
      board.wasFull = false;
      return null;
    }
    if (board.wasFull) return null;
    if (board.fillAt && state.timePlayed - board.fillAt < 90) {
      board.wasFull = true;
      return null;
    }
    board.wasFull = true;
    board.fillAt = state.timePlayed || 0;
    let sum = 0;
    for (let i = 0; i < board.tiles.length; i++) sum += Math.pow(2, board.tiles[i].exp);
    const oven = (state.keystoneUps && state.keystoneUps.lumpOven) || 0;
    board.baked = (board.baked || 0) + sum * (1 + 0.08 * oven);
    const gained = 1 + Math.floor((board.highestExp || 0) / 11);
    state.keystones = (state.keystones || 0) + gained;
    state.stats.keystonesEarned = (state.stats.keystonesEarned || 0) + gained;
    if (GF.lore) GF.lore.note(state, 'keystone');
    return { lumps: gained, baked: sum };
  }

  function otherBoardIncome(state) {
    let sum = 0;
    const report = incomeReport(state);
    for (let i = 0; i < report.parts.length; i++) {
      if (report.parts[i].index !== 0) sum += report.parts[i].perSecond;
    }
    return sum;
  }

  function twistMergePay(state, board, result, rng) {
    if (!result.merges) return 0;
    const twist = B().def(board.index).twist;
    let extra = 0;
    if (twist === 'echo') extra += result.mergeValue * 0.5;
    if (twist === 'downwell') extra += result.highMergeValue || 0;
    if (twist === 'heavy') extra += result.mergeValue * 0.5;
    if (board.index === 0) {
      extra += result.mergeValue * B().burstMult(board, state);
      extra += B().kilnShare(state) * otherBoardIncome(state) * result.merges;
    }
    if (board.index > 0 && state.global && state.global['skim' + board.index]) extra += result.mergeValue * 0.15;
    pay(state, extra);
    if (twist === 'split' && rng) {
      for (let i = 0; i < result.merges; i++) {
        if (rng() < 0.35) {
          const exp = Math.max(1, (result.mergeExp || 2) - 1);
          rollSpawnBonus(state, board, rng, exp);
        }
      }
    }
    return extra;
  }

  function rollSpawnBonus(state, board, rng, exp) {
    const golden = rng() < B().goldenChance(board.upgrades.golden || 0, board.index);
    return spawnTile(state, board, rng, exp, golden);
  }

  function spawnTile(state, board, rng, exp, golden) {
    const n = board.size;
    if (board.tiles.length >= n * n) return null;
    const g = makeGrid(board);
    const empties = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) if (!g[r][c]) empties.push([r, c]);
    }
    if (!empties.length) return null;
    const spot = empties[Math.floor(rng() * empties.length)];
    const tile = { id: board.nextId++, r: spot[0], c: spot[1], exp: exp, golden: !!golden };
    board.tiles.push(tile);
    state.stats.spawns += 1;
    if (golden) state.stats.goldensSpawned += 1;
    if (exp > board.highestExp) board.highestExp = exp;
    noteHighest(state, board);
    return tile;
  }

  function rollSpawn(state, board, rng) {
    const chances = B().spawnChances(board, state);
    let roll = rng();
    let exp = chances.floor || 1;
    const odds = chances.odds || [];
    for (let i = 0; i < odds.length; i++) {
      roll -= odds[i].p;
      if (roll < 0) {
        exp = odds[i].exp;
        break;
      }
    }
    if ((board.charges || 0) > 0 && (board.upgrades.stoke || 0) > 0) {
      const bump = 1 + Math.floor((board.upgrades.stoke || 0) / 4);
      exp = Math.min(24, exp + bump);
      board.charges -= 1;
    }
    const golden = rng() < B().goldenChance(board.upgrades.golden || 0, board.index);
    const tile = spawnTile(state, board, rng, exp, golden);
    if (tile) tile.fresh = true;
    checkFill(state, board);
    return tile;
  }

  function picking(state, board) {
    return !!(state && state.toolPick && board && state.toolPick.boardId === board.id);
  }

  function toolNow(now) { return now == null ? Date.now() : now; }

  function captureMove(state, board) {
    return {
      tiles: board.tiles.map(function (t) {
        return { id: t.id, r: t.r, c: t.c, exp: t.exp, golden: !!t.golden };
      }),
      nextId: board.nextId,
      flux: state.flux,
      runFlux: state.runFlux,
      totalFlux: state.totalFlux,
      heat: board.heat || 0,
      merges: state.stats.totalMerges || 0,
      moves: state.stats.manualMoves || 0,
      keystones: state.keystones || 0,
      earned: (state.stats.keystonesEarned || 0),
      baked: board.baked || 0,
      spawns: state.stats.spawns || 0,
      charges: board.charges || 0,
      wasFull: !!board.wasFull
    };
  }

  function commitMove(state, board, before) {
    if (!before) return;
    board.moveHist = {
      tiles: before.tiles,
      nextId: before.nextId,
      fluxGain: state.flux - before.flux,
      runGain: state.runFlux - before.runFlux,
      lifeGain: state.totalFlux - before.totalFlux,
      heatDelta: (board.heat || 0) - before.heat,
      mergeDelta: (state.stats.totalMerges || 0) - before.merges,
      moveDelta: (state.stats.manualMoves || 0) - before.moves,
      keystoneGain: (state.keystones || 0) - before.keystones,
      earnedGain: (state.stats.keystonesEarned || 0) - before.earned,
      bakedDelta: (board.baked || 0) - before.baked,
      spawnDelta: (state.stats.spawns || 0) - before.spawns,
      chargesDelta: (board.charges || 0) - before.charges,
      wasFull: before.wasFull
    };
  }

  function spawnInto(state, board, rng) {
    if (picking(state, board)) return { spawn: null, salvaged: [], paused: true };
    const before = captureMove(state, board);
    const spawned = spawnIntoBody(state, board, rng);
    if ((spawned.spawn) || (spawned.salvaged && spawned.salvaged.length)) commitMove(state, board, before);
    return spawned;
  }

  function spawnIntoBody(state, board, rng) {
    if (board.tiles.length >= board.size * board.size) {
      if (!canMove(board)) {
        const removed = softLock(state, board, rng);
        refund(state, board, removed);
        const spawned = rollSpawn(state, board, rng);
        return { spawn: spawned, salvaged: removed, paused: !spawned };
      }
      return { spawn: null, salvaged: [], paused: true };
    }
    const spawned = rollSpawn(state, board, rng);
    return { spawn: spawned, salvaged: [], paused: false };
  }

  function slideOnce(state, board, rng, collect, fast) {
    if (picking(state, board)) {
      return { changed: false, events: [], merges: 0, mergeValue: 0, salvaged: [], spawn: null, paused: true };
    }
    const before = captureMove(state, board);
    const result = slideOnceBody(state, board, rng, collect, fast);
    if (result.changed || (result.salvaged && result.salvaged.length)) commitMove(state, board, before);
    return result;
  }

  function slideOnceBody(state, board, rng, collect, fast) {
    const attempts = [];
    const autoLv = board.upgrades.auto || 0;
    if (board.mode === 'auto' && autoLv <= 1) {
      for (let i = 0; i < 4; i++) attempts.push(DIRS[(board.cycleIndex + i) % 4]);
      board.cycleIndex = (board.cycleIndex + 1) % 4;
    } else if (board.mode === 'auto') {
      const best = bestDir(board, fast, autoLv);
      attempts.push(best);
      for (let i = 0; i < DIRS.length; i++) if (DIRS[i] !== best) attempts.push(DIRS[i]);
    } else {
      const fixed = DIRS.indexOf(board.mode) >= 0 ? board.mode : 'down';
      attempts.push(fixed);
      if (board.stuck >= 4) {
        for (let i = 0; i < DIRS.length; i++) if (DIRS[i] !== fixed) attempts.push(DIRS[i]);
      }
    }
    for (let i = 0; i < attempts.length; i++) {
      const result = applyMove(board, attempts[i], !!collect);
      if (result.changed) {
        board.stuck = 0;
        board.slides = (board.slides || 0) + 1;
        if (result.merges) state.stats.totalMerges += result.merges;
        noteHighest(state, board);
        twistMergePay(state, board, result, rng);
        const twist = B().def(board.index).twist;
        const again = (twist === 'cascade' && board.slides % 4 === 0);
        if (again) {
          const dir2 = board.mode === 'auto' ? bestDir(board, fast) : attempts[0];
          const extra = applyMove(board, dir2, false);
          if (extra.changed) {
            if (extra.merges) state.stats.totalMerges += extra.merges;
            noteHighest(state, board);
            twistMergePay(state, board, extra, rng);
            result.cascade = true;
          }
        }
        result.dir = attempts[i];
        checkFill(state, board);
        return result;
      }
      if (board.mode !== 'auto' && board.stuck < 4) break;
    }
    board.stuck += 1;
    if (!canMove(board) || board.stuck >= 8) {
      const removed = softLock(state, board, rng);
      refund(state, board, removed);
      board.stuck = 0;
      return { changed: removed.length > 0, events: [], merges: 0, mergeValue: 0, salvaged: removed, spawn: null };
    }
    return { changed: false, events: [], merges: 0, mergeValue: 0, salvaged: [], spawn: null };
  }

  function resolveJam(state, board, rng) {
    if (canMove(board)) return null;
    const removed = softLock(state, board, rng);
    refund(state, board, removed);
    return removed;
  }

  function manual(state, board, dir, rng) {
    if (!board || DIRS.indexOf(dir) < 0) {
      return { changed: false, events: [], merges: 0, mergeValue: 0, salvaged: [], spawn: null };
    }
    if (picking(state, board)) {
      return { changed: false, events: [], merges: 0, mergeValue: 0, salvaged: [], spawn: null, paused: true };
    }
    const before = captureMove(state, board);
    state.stats.manualMoves += 1;
    const jammed = resolveJam(state, board, rng);
    if (jammed) {
      commitMove(state, board, before);
      grantAchievements(state);
      return { changed: true, events: [], merges: 0, mergeValue: 0, salvaged: jammed, spawn: null, softLock: true };
    }
    const result = applyMove(board, dir, true);
    result.dir = dir;
    if (!result.changed) return result;
    if (board.index === 0) {
      const wasCold = !(board.heat > 0);
      board.heat = Math.min(B().heatCap(board), (board.heat || 0) + 1);
      if (wasCold) board.heatAcc = 0;
    }
    if (result.merges) state.stats.totalMerges += result.merges;
    if (result.merges && GF.lore) {
      GF.lore.note(state, 'merge', { kiln: board.index === 0, merges: result.merges });
      if (board.index === 0 && (board.heat || 0) >= 3) GF.lore.note(state, 'heat');
    }
    noteHighest(state, board);
    result.burst = twistMergePay(state, board, result, rng);
    const spawned = spawnInto(state, board, rng);
    result.spawn = spawned.spawn;
    result.salvaged = spawned.salvaged || [];
    if (result.changed || (result.salvaged && result.salvaged.length)) commitMove(state, board, before);
    grantAchievements(state);
    return result;
  }

  function boardCore(state, board) {
    const spark = state.aetherUpgrades.spark || 0;
    const gMult = B().goldenValueMult(spark, board.index);
    let sum = 0;
    let highestExp = 0;
    let goldens = 0;
    for (let i = 0; i < board.tiles.length; i++) {
      const t = board.tiles[i];
      const v = Math.pow(2, t.exp);
      sum += t.golden ? v * gMult : v;
      if (t.exp > highestExp) highestExp = t.exp;
      if (t.golden) goldens += 1;
    }
    const face = highestExp > 0 ? Math.pow(2, highestExp) : 0;
    let bonus = face * highestExp * B().bonusCoeff(board.index);
    bonus *= 1 + B().bursarRate(state) * ((state.global && state.global.bursar) || 0);
    const goldenBoard = 1 + goldens * (B().def(board.index).twist === 'gilded' ? 0.08 : 0.04);
    let mult = B().boardProdScale(board.index) * B().activityMult(board) * B().permanentMult(state) * goldenBoard;
    if (B().def(board.index).twist === 'corner' && cornered(board)) mult *= 1.75;
    if (B().def(board.index).twist === 'furnace' && board.highestExp >= 11) mult *= 1.5;
    if (B().frenzyOn(state)) mult *= 7;
    const perSecond = (sum + bonus) * mult + (board.baked || 0);
    return {
      sum: sum, highestExp: highestExp, highest: face, highestBonus: bonus,
      goldens: goldens, goldenBoard: goldenBoard, mult: mult, perSecond: perSecond
    };
  }

  function incomeReport(state) {
    const parts = [];
    let crownExp = 0;
    let crownIndex = -1;
    for (let i = 0; i < state.boards.length; i++) {
      if (B().def(state.boards[i].index).twist === 'crown') {
        crownIndex = state.boards[i].index;
        crownExp = state.boards[i].highestExp || 0;
      }
    }
    const crownMult = crownIndex >= 0 ? B().crownBoost(crownExp) : 1;
    let auto = 0;
    let titheBase = 0;
    let own0 = 0;
    for (let i = 0; i < state.boards.length; i++) {
      const board = state.boards[i];
      const core = boardCore(state, board);
      let perSecond = core.perSecond;
      if (crownIndex >= 0 && board.index !== crownIndex) perSecond *= crownMult;
      parts.push({ index: board.index, name: B().def(board.index).name, perSecond: perSecond, core: core });
      if (board.index === 0) own0 = perSecond;
    }
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].index === 1) {
        parts[i].perSecond += B().apprenticeShare * own0;
      }
      if (parts[i].index === 0) continue;
      auto += parts[i].perSecond;
      titheBase += B().def(parts[i].index).twist === 'tithe' ? parts[i].perSecond * 2 : parts[i].perSecond;
    }
    const rate = B().titheRate(state);
    const tithe = titheBase * rate;
    return {
      parts: parts,
      own0: own0,
      auto: auto,
      tithe: tithe,
      titheRate: rate,
      crownMult: crownMult,
      perSecond: own0 + auto + tithe
    };
  }

  function totalIncome(state) {
    return incomeReport(state).perSecond;
  }

  function boardIncome(state, board) {
    const report = incomeReport(state);
    const core = boardCore(state, board);
    let shown = core.perSecond;
    for (let i = 0; i < report.parts.length; i++) {
      if (report.parts[i].index === board.index) shown = report.parts[i].perSecond;
    }
    if (board.index === 0) {
      return {
        sum: core.sum,
        highestExp: core.highestExp,
        highest: core.highest,
        highestBonus: core.highestBonus,
        goldens: core.goldens,
        perSecond: shown + report.tithe,
        own: shown,
        tithe: report.tithe,
        mult: core.mult
      };
    }
    return {
      sum: core.sum,
      highestExp: core.highestExp,
      highest: core.highest,
      highestBonus: core.highestBonus,
      goldens: core.goldens,
      perSecond: shown,
      mult: core.mult
    };
  }

  function rollGap(state, rng) {
    const mean = B().goldenMean(state);
    state.goldenGap = mean * (0.7 + rng() * 0.6);
    state.goldenAcc = 0;
  }

  function spawnIngot(state, rng) {
    state.goldenFall = B().bannerSeconds(state);
    state.goldenWindow = state.goldenFall;
    state.goldenLive = true;
    state.goldenX = 0.08 + rng() * 0.84;
  }

  function applyLucky(state, seconds, power) {
    const amt = totalIncome(state) * seconds * power;
    pay(state, amt);
    return amt;
  }

  function loreFragmentHook(state, rng) {
    /* Reserved for the lore chunk. No fragment is granted yet. */
    return null;
  }

  function applyGolden(state, type, rng, power) {
    const now = state.timePlayed || 0;
    power = power == null ? 1 : power;
    let amount = 0;
    if (type === 'frenzy') state.buffs.push({ type: 'frenzy', until: now + 77 * power });
    else if (type === 'hands') {
      state.buffs.push({ type: 'hands', until: now + 33 * power });
      const kiln = state.boards[0];
      if (kiln && power >= 0.5) kiln.heat = B().heatCap(kiln);
    } else if (type === 'lucky') {
      amount = applyLucky(state, 1200, power);
    } else if (type === 'surge') {
      for (let i = 0; i < state.boards.length; i++) {
        const b = state.boards[i];
        if (b.index === 0) continue;
        if (power < 1 && rng() > power) continue;
        const floor = B().spawnFloor(b);
        const exp = Math.max(floor, rng() < 0.34 ? floor + 2 : floor + 1);
        spawnTile(state, b, rng, exp, rng() < B().goldenChance(b.upgrades.golden || 0, b.index));
      }
    } else if (type === 'click') {
      state.buffs.push({ type: 'click', until: now + 15 * power });
    } else if (type === 'vein') {
      const income = totalIncome(state);
      const raw = (state.flux || 0) * 0.08;
      amount = Math.max(income * 90, Math.min(income * 1200, raw || income * 90)) * power;
      pay(state, amount);
    } else if (type === 'twin') {
      state.goldenChain = power >= 1;
    } else if (type === 'roar') {
      state.buffs.push({ type: 'frenzy', until: now + 30 * power });
      const kiln = state.boards[0];
      if (kiln && power >= 0.5) kiln.heat = B().heatCap(kiln);
      amount = applyLucky(state, 600, power);
    }
    return { type: type, amount: amount, power: power, name: B().ingotOutcome(type).name };
  }

  function missIngot(state, rng) {
    state.goldenWindow = 0;
    state.goldenLive = false;
    state.stats.goldenMissed += 1;
    const power = B().bankedPower(state);
    let banked = null;
    if (power > 0) banked = applyGolden(state, B().rollIngot(rng), rng, power);
    rollGap(state, rng);
    return banked;
  }

  function clickGolden(state, rng) {
    if (!(state.goldenWindow > 0)) return null;
    state.goldenWindow = 0;
    state.goldenLive = false;
    state.stats.goldenClicked += 1;
    const type = B().rollIngot(rng);
    const result = applyGolden(state, type, rng, 1);
    loreFragmentHook(state, rng);
    if (GF.lore) GF.lore.note(state, 'ingot');
    grantAchievements(state);
    rollGap(state, rng);
    if (state.goldenChain) {
      state.goldenChain = false;
      state.goldenGap = 12 + rng() * 8;
    }
    return result;
  }

  function expireBuffs(state) {
    const now = state.timePlayed || 0;
    if (!state.buffs) state.buffs = [];
    state.buffs = state.buffs.filter(function (b) { return b.until > now; });
  }

  function simulate(state, seconds, rng, opts) {
    opts = opts || {};
    rng = rng || Math.random;
    let wall = Math.max(0, seconds || 0);
    let capped = false;
    if (opts.offline) {
      const cap = B().offlineCap(state);
      if (wall > cap) {
        wall = cap;
        capped = true;
      }
      wall *= B().offlineEff(state);
    }
    const budget = opts.budgetMs != null ? opts.budgetMs : (wall > 30 ? 700 : 20000);
    const collect = !!opts.collect;
    const fast = !collect;
    const t0 = Date.now();
    const flux0 = state.flux;
    const high0 = maxExp(state);
    let left = wall;
    const packets = [];

    function due() {
      let step = left;
      for (let i = 0; i < state.boards.length; i++) {
        const b = state.boards[i];
        if (b.index === 0) continue;
        const sw = B().spawnInterval(b.upgrades.spawn, b.index, state) - b.spawnAcc;
        const lw = B().slideInterval(b.upgrades.slide, b.index, state) - b.slideAcc;
        if (sw < step) step = sw;
        if (lw < step) step = lw;
      }
      const kiln = state.boards[0];
      if (kiln && kiln.heat > 0) {
        const hw = B().heatEvery(kiln, state) - (kiln.heatAcc || 0);
        if (hw < step) step = hw;
      }
      if (state.goldenWindow > 0) {
        if (state.goldenWindow < step) step = state.goldenWindow;
      } else if ((state.goldenGap - state.goldenAcc) < step) {
        step = state.goldenGap - state.goldenAcc;
      }
      if (!(step > 0)) step = 0;
      if (step > left) step = left;
      return step;
    }

    for (let guard = 0; guard < 250000 && left > 1e-8; guard++) {
      if (guard > 0 && (Date.now() - t0) > budget) break;
      const step = due();
      if (step > 0) {
        const gain = totalIncome(state) * step;
        pay(state, gain);
        state.timePlayed += step;
        for (let i = 0; i < state.boards.length; i++) {
          const b = state.boards[i];
          if (b.index === 0) {
            if ((b.heat || 0) > 0) b.heatAcc = (b.heatAcc || 0) + step;
            else b.heatAcc = 0;
          } else if (!picking(state, b)) {
            b.spawnAcc += step;
            b.slideAcc += step;
          }
        }
        if (state.goldenWindow > 0) state.goldenWindow -= step;
        else state.goldenAcc += step;
        left -= step;
        expireBuffs(state);
      }

      let fired = false;
      const kiln = state.boards[0];
      if (kiln && kiln.heat > 0 && (kiln.heatAcc || 0) >= B().heatEvery(kiln, state) - 1e-8) {
        kiln.heatAcc -= B().heatEvery(kiln, state);
        if (kiln.heatAcc < 0) kiln.heatAcc = 0;
        kiln.heat -= 1;
        if (!(kiln.heat > 0)) kiln.heatAcc = 0;
        fired = true;
      }
      if (state.goldenLive && !(state.goldenWindow > 0)) {
        missIngot(state, rng);
        fired = true;
      }
      if (!(state.goldenWindow > 0) && !state.goldenLive && state.goldenAcc >= state.goldenGap - 1e-8) {
        state.goldenAcc = 0;
        fired = true;
        if (opts.offline) missIngot(state, rng);
        else spawnIngot(state, rng);
      }

      for (let i = 0; i < state.boards.length; i++) {
        const b = state.boards[i];
        if (b.index === 0 || picking(state, b)) continue;
        const lInt = B().slideInterval(b.upgrades.slide, b.index, state);
        if (b.slideAcc >= lInt - 1e-6) {
          b.slideAcc -= lInt;
          if (b.slideAcc < 0) b.slideAcc = 0;
          const result = slideOnce(state, b, rng, collect, fast || !!opts.offline);
          if (collect && (result.changed || (result.salvaged && result.salvaged.length))) {
            packets.push({ boardId: b.id, kind: 'slide', events: result.events || [], salvaged: result.salvaged || [], spawn: null });
          }
          fired = true;
        }
      }
      for (let i = 0; i < state.boards.length; i++) {
        const b = state.boards[i];
        if (b.index === 0 || picking(state, b)) continue;
        const sInt = B().spawnInterval(b.upgrades.spawn, b.index, state);
        if (b.spawnAcc >= sInt - 1e-6) {
          b.spawnAcc -= sInt;
          if (b.spawnAcc < 0) b.spawnAcc = 0;
          const spawned = spawnInto(state, b, rng);
          if (collect && (spawned.spawn || (spawned.salvaged && spawned.salvaged.length))) {
            packets.push({ boardId: b.id, kind: 'spawn', events: [], salvaged: spawned.salvaged || [], spawn: spawned.spawn });
          }
          fired = true;
        }
      }
      if (!fired && step <= 0) break;
    }

    grantAchievements(state);
    return {
      fluxGained: state.flux - flux0,
      seconds: seconds,
      simulated: wall - left,
      capped: capped,
      offline: !!opts.offline,
      efficiency: opts.offline ? B().offlineEff(state) : 1,
      highestBefore: high0,
      highestAfter: maxExp(state),
      packets: packets
    };
  }

  function createBoard(state, index, rng) {
    const d = B().def(index);
    const size = B().startSize(index);
    const board = {
      id: state.nextBoardId++,
      index: index,
      size: size,
      tiles: [],
      mode: index === 0 ? 'manual' : 'down',
      cycleIndex: 0,
      collapsed: index !== 0,
      upgrades: emptyUpgrades(),
      spawnAcc: 0,
      slideAcc: 0,
      heat: 0,
      heatAcc: 0,
      charges: 0,
      baked: 0,
      wasFull: false,
      fillAt: 0,
      stokeAt: -999,
      stuck: 0,
      slides: 0,
      highestExp: 1,
      nextId: 1,
      stats: { merges: 0 }
    };
    if (index > 0) {
      const h = state.aetherUpgrades.hearth || 0;
      board.upgrades.spawn = h;
      board.upgrades.slide = h;
      const sInt = B().spawnInterval(h, index, state);
      const lInt = B().slideInterval(h, index, state);
      board.spawnAcc = Math.max(0, sInt - 1.2);
      board.slideAcc = Math.max(0, lInt - 0.7);
    }
    rollSpawn(state, board, rng);
    rollSpawn(state, board, rng);
    recomputeHighest(board);
    noteHighest(state, board);
    return board;
  }

  function createGame(rng, now) {
    rng = rng || Math.random;
    const state = {
      version: 3,
      flux: 0,
      totalFlux: 0,
      runFlux: 0,
      aether: 0,
      totalAether: 0,
      prestiges: 0,
      aetherUpgrades: emptyAether(),
      global: emptyGlobal(),
      boards: [],
      focused: 1,
      timePlayed: 0,
      lastTick: now || Date.now(),
      seenIntro: false,
      settings: { particles: true, notation: 'aa', reducedMotion: false, theme: 'classic', tileImages: [] },
      goldenAcc: 0,
      goldenGap: 300,
      goldenWindow: 0,
      goldenLive: false,
      goldenFall: 13,
      goldenX: 0.5,
      goldenChain: false,
      buffs: [],
      keystones: 0,
      keystoneUps: {},
      achievements: {},
      cooldowns: {},
      keepKeys: [],
      undoSnap: null,
      stats: emptyStats(),
      nextBoardId: 1,
      runHighest: 1,
      remnants: {},
      lore: { found: {}, log: [], thought: 'The ash is still warm.', endingSeen: false, kilnRolls: 0 }
    };
    rollGap(state, rng);
    const kiln = createBoard(state, 0, rng);
    kiln.collapsed = false;
    state.boards.push(kiln);
    state.focused = kiln.id;
    state.runHighest = kiln.highestExp;
    state.flux = 0;
    state.totalFlux = 0;
    state.runFlux = 0;
    return state;
  }

  function aetherBreakdown(state) {
    const earned = B().aetherFromFlux(state.totalFlux || 0);
    const total = Math.max(0, earned - (state.totalAether || 0));
    const next = (state.totalAether || 0) + total + (total > 0 ? 0 : 1);
    const target = total > 0 ? state.totalFlux : B().fluxForAether((state.totalAether || 0) + 1);
    return {
      eligible: total > 0,
      total: total,
      earned: earned,
      nextAt: B().fluxForAether((state.totalAether || 0) + 1),
      target: target,
      nextCount: next
    };
  }

  function canPrestige(state) { return aetherBreakdown(state).total > 0; }

  function keepableGlobal(entry) {
    return !!(entry && entry.pay !== 'keystones' && !entry.persistent);
  }

  function ownedKeepableGlobals(state) {
    const list = (GF.registry && GF.registry.global) || [];
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      if (!keepableGlobal(entry)) continue;
      if ((state.global && state.global[entry.key]) > 0) out.push(entry);
    }
    return out;
  }

  function sanitizeKeepKeys(keys, ownedGlobal) {
    const list = (GF.registry && GF.registry.global) || [];
    const known = {};
    for (let i = 0; i < list.length; i++) {
      if (keepableGlobal(list[i])) known[list[i].key] = 1;
    }
    const out = [];
    const seen = {};
    const src = Array.isArray(keys) ? keys : [];
    for (let i = 0; i < src.length && out.length < 3; i++) {
      const key = src[i];
      if (!key || seen[key] || !known[key]) continue;
      if (ownedGlobal && !(ownedGlobal[key] > 0)) continue;
      seen[key] = 1;
      out.push(key);
    }
    return out;
  }

  function setKeepKeys(state, keys) {
    const keepN = Math.min(3, (state.aetherUpgrades && state.aetherUpgrades.keep) || 0);
    if (!keepN) {
      state.keepKeys = [];
      return state.keepKeys;
    }
    state.keepKeys = sanitizeKeepKeys(keys, state.global).slice(0, keepN);
    return state.keepKeys;
  }

  function keystonesUnlocked(state) {
    if ((state.keystones || 0) > 0) return true;
    if (state.stats && (state.stats.keystonesEarned || 0) > 0) return true;
    const ups = state.keystoneUps || {};
    const keys = Object.keys(ups);
    for (let i = 0; i < keys.length; i++) if (ups[keys[i]] > 0) return true;
    return false;
  }

  function prestige(state, rng) {
    const info = aetherBreakdown(state);
    if (info.total <= 0) return null;
    rng = rng || Math.random;
    state.aether += info.total;
    state.totalAether += info.total;
    state.prestiges += 1;
    state.stats.runs += 1;
    state.flux = B().crumbsFlux(state.aetherUpgrades.crumbs || 0);
    state.runFlux = 0;
    const keepN = Math.min(3, state.aetherUpgrades.keep || 0);
    const kept = sanitizeKeepKeys(state.keepKeys, state.global).slice(0, keepN);
    const oldGlobal = state.global;
    state.global = emptyGlobal();
    for (let i = 0; i < kept.length; i++) {
      if (oldGlobal[kept[i]]) state.global[kept[i]] = oldGlobal[kept[i]];
    }
    /* Selection stays until the player changes it, including across prestige. */
    state.keepKeys = sanitizeKeepKeys(state.keepKeys, null);
    state.toolPick = null;
    state.buffs = [];
    state.goldenWindow = 0;
    state.goldenLive = false;
    state.goldenChain = false;
    state.boards = [];
    state.nextBoardId = 1;
    const kiln = createBoard(state, 0, rng);
    kiln.collapsed = false;
    state.boards = [kiln];
    state.focused = kiln.id;
    state.runHighest = kiln.highestExp;
    /* createBoard may have added flux via nothing; crumbs is the starting pile.
       Spawns don't pay. Reset runFlux dirtied by nothing. */
    state.runFlux = 0;
    rollGap(state, rng);
    if (GF.lore) {
      GF.lore.grantRemnant(state);
      GF.lore.note(state, 'prestige');
    }
    grantAchievements(state);
    return info;
  }

  function allowedKey(board, key) {
    if (key === 'auto' && board.index === 0) return false;
    if (board.index === 0) return key === 'hands' || key === 'bellows' || key === 'keen' || key === 'golden' || key === 'stoke' || key === 'evolve';
    return key === 'spawn' || key === 'slide' || key === 'auto' || key === 'size' || key === 'golden' || key === 'stoke' || key === 'evolve';
  }

  function grantAchievements(state) {
    const list = (GF.registry && GF.registry.achievements) || [];
    if (!state.achievements) state.achievements = {};
    const fresh = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!state.achievements[a.id] && a.test(state)) {
        state.achievements[a.id] = 1;
        fresh.push(a.id);
      }
    }
    return fresh;
  }

  function rememberUndo(state) {
    state.undoSnap = {
      flux: state.flux,
      keystones: state.keystones || 0,
      keystoneUps: JSON.parse(JSON.stringify(state.keystoneUps || {})),
      global: JSON.parse(JSON.stringify(state.global)),
      boards: state.boards.map(function (b) {
        return { id: b.id, upgrades: JSON.parse(JSON.stringify(b.upgrades)), size: b.size, mode: b.mode };
      })
    };
  }

  function toolReady(state, key, now) {
    const lv = (state.aetherUpgrades && state.aetherUpgrades[key]) || 0;
    if (!lv) return false;
    const last = (state.cooldowns && state.cooldowns[key]) || 0;
    if (!last) return true;
    const hours = B().toolHours(lv);
    return toolNow(now) - last >= hours * 3600000;
  }

  function toolStatus(state, key, now) {
    const lv = (state.aetherUpgrades && state.aetherUpgrades[key]) || 0;
    if (!lv) return null;
    const hours = B().toolHours(lv);
    const last = (state.cooldowns && state.cooldowns[key]) || 0;
    const clock = toolNow(now);
    if (!last || clock - last >= hours * 3600000) return { charges: 1, left: 0, hours: hours, level: lv };
    const left = (last + hours * 3600000 - clock) / 1000;
    return { charges: 0, left: left, hours: hours, level: lv };
  }

  function spendCharge(state, key, now) {
    if (!state.cooldowns) state.cooldowns = {};
    state.cooldowns[key] = toolNow(now);
  }

  function undoMove(state, board, now) {
    if (!board) return { ok: false, reason: 'missing' };
    if (state.toolPick && state.toolPick.boardId === board.id) state.toolPick = null;
    if (!((state.aetherUpgrades && state.aetherUpgrades.undo) || 0)) return { ok: false, reason: 'locked' };
    if (!board.moveHist) return { ok: false, reason: 'empty' };
    if (!toolReady(state, 'undo', now)) return { ok: false, reason: 'cooldown' };
    const h = board.moveHist;
    board.tiles = h.tiles.map(function (t) {
      return { id: t.id, r: t.r, c: t.c, exp: t.exp, golden: !!t.golden };
    });
    board.nextId = h.nextId;
    board.heat = Math.max(0, (board.heat || 0) - (h.heatDelta || 0));
    board.charges = Math.max(0, (board.charges || 0) - (h.chargesDelta || 0));
    board.baked = Math.max(0, (board.baked || 0) - (h.bakedDelta || 0));
    board.wasFull = !!h.wasFull;
    recomputeHighest(board);
    state.flux = Math.max(0, state.flux - (h.fluxGain || 0));
    state.runFlux = Math.max(0, state.runFlux - (h.runGain || 0));
    state.totalFlux = Math.max(0, state.totalFlux - (h.lifeGain || 0));
    state.keystones = Math.max(0, (state.keystones || 0) - (h.keystoneGain || 0));
    state.stats.totalMerges = Math.max(0, (state.stats.totalMerges || 0) - (h.mergeDelta || 0));
    state.stats.manualMoves = Math.max(0, (state.stats.manualMoves || 0) - (h.moveDelta || 0));
    state.stats.spawns = Math.max(0, (state.stats.spawns || 0) - (h.spawnDelta || 0));
    state.stats.keystonesEarned = Math.max(0, (state.stats.keystonesEarned || 0) - (h.earnedGain || 0));
    board.moveHist = null;
    spendCharge(state, 'undo', now);
    return { ok: true };
  }

  function armTool(state, board, kind, now) {
    if (!board || (kind !== 'swap' && kind !== 'erase')) return { ok: false, reason: 'missing' };
    if (!((state.aetherUpgrades && state.aetherUpgrades[kind]) || 0)) return { ok: false, reason: 'locked' };
    if (state.toolPick && state.toolPick.kind === kind && state.toolPick.boardId === board.id) {
      state.toolPick = null;
      return { ok: true, cancelled: true };
    }
    if (!toolReady(state, kind, now)) return { ok: false, reason: 'cooldown' };
    state.focused = board.id;
    state.toolPick = { kind: kind, boardId: board.id, first: null };
    return { ok: true, armed: true };
  }

  function cancelTool(state) {
    state.toolPick = null;
    return { ok: true, cancelled: true };
  }

  function eraseValue(state, board, exp, now) {
    const pick = state.toolPick;
    if (!board || !pick || pick.kind !== 'erase' || pick.boardId !== board.id) return { ok: false, reason: 'idle' };
    if (!toolReady(state, 'erase', now)) return { ok: false, reason: 'cooldown' };
    const victims = [];
    for (let i = 0; i < board.tiles.length; i++) if (board.tiles[i].exp === exp) victims.push(board.tiles[i]);
    if (!victims.length) return { ok: false, reason: 'none' };
    const before = captureMove(state, board);
    const keep = [];
    for (let i = 0; i < board.tiles.length; i++) if (board.tiles[i].exp !== exp) keep.push(board.tiles[i]);
    board.tiles = keep;
    if (!board.tiles.length) {
      board.tiles.push({ id: board.nextId++, r: 0, c: 0, exp: 1, golden: false });
    }
    recomputeHighest(board);
    commitMove(state, board, before);
    state.toolPick = null;
    spendCharge(state, 'erase', now);
    return { ok: true, removed: victims.length };
  }

  function pickTile(state, board, tileId, now) {
    const pick = state.toolPick;
    if (!board || !pick || pick.boardId !== board.id) return { ok: false, reason: 'idle' };
    let tile = null;
    for (let i = 0; i < board.tiles.length; i++) if (board.tiles[i].id === tileId) tile = board.tiles[i];
    if (!tile) return { ok: false, reason: 'missing' };
    if (pick.kind === 'erase') return eraseValue(state, board, tile.exp, now);
    if (pick.kind !== 'swap') return { ok: false, reason: 'idle' };
    if (pick.first == null || pick.first === tile.id) {
      pick.first = pick.first === tile.id ? null : tile.id;
      return { ok: true, pending: true };
    }
    let other = null;
    for (let i = 0; i < board.tiles.length; i++) if (board.tiles[i].id === pick.first) other = board.tiles[i];
    if (!other) {
      pick.first = tile.id;
      return { ok: true, pending: true };
    }
    if (!toolReady(state, 'swap', now)) {
      state.toolPick = null;
      return { ok: false, reason: 'cooldown' };
    }
    const before = captureMove(state, board);
    const r = other.r;
    const c = other.c;
    other.r = tile.r;
    other.c = tile.c;
    tile.r = r;
    tile.c = c;
    commitMove(state, board, before);
    state.toolPick = null;
    spendCharge(state, 'swap', now);
    return { ok: true };
  }

  function buyUpgrade(state, board, key) {
    if (!board || !allowedKey(board, key)) return false;
    const price = B().upgradeCost(key, board.upgrades[key] || 0, board.index, state);
    if (price == null || state.flux < price) return false;
    rememberUndo(state);
    state.flux -= price;
    board.upgrades[key] = (board.upgrades[key] || 0) + 1;
    if (key === 'size') board.size = B().startSize(board.index) + board.upgrades.size;
    if (key === 'auto' && board.index > 0 && board.upgrades.auto === 1) board.mode = 'auto';
    state.stats.upgradesBought = (state.stats.upgradesBought || 0) + 1;
    grantAchievements(state);
    if (GF.lore) GF.lore.note(state, 'upgrade', key);
    return true;
  }

  function buyLevels(state, board, key, count) {
    const ups = state.aetherUpgrades || {};
    if (key !== 'spawn' && key !== 'slide') return 0;
    if (count === 10 && !ups.bulk10) return 0;
    if (count === 50 && !ups.bulk50) return 0;
    if (count === 100 && !ups.bulk100) return 0;
    if (count === 'max' && !ups.bulkMax) return 0;
    const cap = count === 'max' ? 80 : count;
    let n = 0;
    while (n < cap && buyUpgrade(state, board, key)) n += 1;
    return n;
  }

  function buyMax(state, board, key) {
    return buyLevels(state, board, key, 'max');
  }

  function buyGlobal(state, key) {
    const entry = B().globalEntry ? B().globalEntry(key) : null;
    const level = entry && entry.pay === 'keystones'
      ? ((state.keystoneUps && state.keystoneUps[key]) || 0)
      : (state.global[key] || 0);
    const price = B().globalCost(key, level);
    if (price == null) return false;
    if (entry && entry.pay === 'keystones') {
      if (!state.keystoneUps) state.keystoneUps = {};
      if ((state.keystones || 0) < price) return false;
      rememberUndo(state);
      state.keystones -= price;
      state.keystoneUps[key] = (state.keystoneUps[key] || 0) + 1;
      state.stats.upgradesBought = (state.stats.upgradesBought || 0) + 1;
      grantAchievements(state);
      return true;
    } else {
      if (state.flux < price) return false;
      rememberUndo(state);
      state.flux -= price;
    }
    state.global[key] = level + 1;
    state.stats.upgradesBought = (state.stats.upgradesBought || 0) + 1;
    grantAchievements(state);
    if (GF.lore) GF.lore.note(state, 'upgrade', key);
    return true;
  }

  function globalBuyValue(key) {
    if (key === 'conduit') return 5;
    if (key === 'gears') return 3.2;
    if (key === 'tithe') return 2.6;
    if (key === 'chorus') return 2.2;
    if (key === 'bursar') return 2;
    return 1;
  }

  function buyAllGlobals(state) {
    if (!state.aetherUpgrades || !state.aetherUpgrades.buyAll) return 0;
    const startFlux = state.flux;
    let bought = 0;
    const list = B().GLOBAL_UPS || [];
    let progressed = true;
    while (progressed) {
      progressed = false;
      let pick = null;
      let pickPrice = Infinity;
      for (let i = 0; i < list.length; i++) {
        const up = list[i];
        if (!up.once || up.pay === 'keystones') continue;
        if (!B().globalVisible(state, up)) continue;
        const price = B().globalCost(up.key, state.global[up.key] || 0);
        if (price == null || state.flux < price) continue;
        if (price < pickPrice) {
          pick = up;
          pickPrice = price;
        }
      }
      if (pick && buyGlobal(state, pick.key)) {
        bought += 1;
        progressed = true;
      }
    }
    for (let guard = 0; guard < 400; guard++) {
      let best = null;
      let bestScore = -1;
      for (let i = 0; i < list.length; i++) {
        const up = list[i];
        if (up.once || up.pay === 'keystones') continue;
        if (!B().globalVisible(state, up)) continue;
        const level = state.global[up.key] || 0;
        const price = B().globalCost(up.key, level);
        if (price == null || state.flux < price) continue;
        const score = globalBuyValue(up.key) / price;
        if (score > bestScore) {
          best = up;
          bestScore = score;
        }
      }
      if (!best || !buyGlobal(state, best.key)) break;
      bought += 1;
    }
    if (state.flux > startFlux) state.flux = startFlux;
    return bought;
  }

  function buyAether(state, key) {
    const level = state.aetherUpgrades[key] || 0;
    const price = B().aetherCost(key, level);
    if (price == null || state.aether < price) return false;
    state.aether -= price;
    state.aetherUpgrades[key] = level + 1;
    if (GF.lore) GF.lore.note(state, 'upgrade', key);
    return true;
  }

  function gateMet(state, index) {
    if (index <= 0) return true;
    return state.boards.length >= index;
  }

  function unlockBoard(state, rng) {
    const index = state.boards.length;
    if (index >= B().BOARD_CAP) return null;
    if (!gateMet(state, index)) return null;
    const price = B().unlockCost(index, state.aetherUpgrades.charter || 0);
    if (price == null || state.flux < price) return null;
    rng = rng || Math.random;
    state.flux -= price;
    const board = createBoard(state, index, rng);
    state.boards.push(board);
    state.focused = board.id;
    board.collapsed = false;
    if (GF.lore) GF.lore.note(state, 'restore', index);
    grantAchievements(state);
    return board;
  }

  function setMode(board, mode) {
    if (!board || board.index === 0) return false;
    if (DIRS.indexOf(mode) < 0 && mode !== 'cycle' && mode !== 'auto') return false;
    if (mode === 'cycle') return false;
    if (mode === 'auto' && (board.upgrades.auto || 0) < 1) return false;
    board.mode = mode;
    return true;
  }

  function findBoard(state, id) {
    for (let i = 0; i < state.boards.length; i++) {
      if (state.boards[i].id === id) return state.boards[i];
    }
    return state.boards[0] || null;
  }

  function focusedBoard(state) { return findBoard(state, state.focused); }

  function championIndex(state) {
    let best = -1;
    let exp = 10;
    for (let i = 0; i < state.boards.length; i++) {
      const b = state.boards[i];
      if (b.highestExp >= 11 && b.highestExp > exp) {
        exp = b.highestExp;
        best = b.index;
      }
    }
    return best;
  }

  GF.engine = {
    DIRS: DIRS,
    createGame: createGame,
    createBoard: createBoard,
    applyMove: applyMove,
    canMove: canMove,
    manual: manual,
    slideOnce: slideOnce,
    spawnInto: spawnInto,
    softLock: softLock,
    simulate: simulate,
    boardIncome: boardIncome,
    boardCore: boardCore,
    incomeReport: incomeReport,
    totalIncome: totalIncome,
    maxExp: maxExp,
    aetherBreakdown: aetherBreakdown,
    canPrestige: canPrestige,
    prestige: prestige,
    ownedKeepableGlobals: ownedKeepableGlobals,
    sanitizeKeepKeys: sanitizeKeepKeys,
    setKeepKeys: setKeepKeys,
    keystonesUnlocked: keystonesUnlocked,
    grantAchievements: grantAchievements,
    buyUpgrade: buyUpgrade,
    buyMax: buyMax,
    buyLevels: buyLevels,
    stoke: function (state, board) {
      const lv = board.upgrades.stoke || 0;
      if (!lv || (board.charges || 0) >= lv) return false;
      const cd = 8 / (1 + 0.08 * lv);
      if ((state.timePlayed || 0) - (board.stokeAt || -999) < cd) return false;
      board.charges = (board.charges || 0) + 1;
      board.stokeAt = state.timePlayed || 0;
      return true;
    },
    buyGlobal: buyGlobal,
    buyAllGlobals: buyAllGlobals,
    buyAether: buyAether,
    unlockBoard: unlockBoard,
    gateMet: gateMet,
    setMode: setMode,
    findBoard: findBoard,
    focusedBoard: focusedBoard,
    championIndex: championIndex,
    bestDir: bestDir,
    clickGolden: clickGolden,
    toolReady: toolReady,
    toolStatus: toolStatus,
    undoMove: undoMove,
    armTool: armTool,
    cancelTool: cancelTool,
    pickTile: pickTile,
    eraseValue: eraseValue,
    rollGap: rollGap,
    sane: sane,
    recomputeHighest: recomputeHighest,
    cornered: cornered
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
