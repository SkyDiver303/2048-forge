/* Active player: slides the Hand Kiln, buys lines, and prestiges once when it pays. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const context = {
  console: console, Math: Math, Date: Date, JSON: JSON, Set: Set, Map: Map,
  isFinite: isFinite, Buffer: Buffer
};
context.globalThis = context;
vm.createContext(context);
['js/format.js', 'js/registry/icons.js', 'js/registry/boards.js', 'js/registry/local.js', 'js/registry/global.js', 'js/registry/prestige.js', 'js/registry/achievements.js', 'js/balance.js', 'js/engine.js'].forEach(function (file) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
});

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hours = Number(process.argv[2] || 8);
const rng = mulberry32(7);
const E = context.GF.engine;
const B = context.GF.balance;
const F = context.GF.format;
const state = E.createGame(rng, 0);
const limit = hours * 3600;
let t = 0;
const marks = {
  firstAuto: null,
  firstPrestige: null,
  firstAether: null,
  allBoards: null
};
let prestiged = false;
const doPrestige = process.argv.indexOf('--prestige') !== -1;

function stamp(key) {
  if (marks[key] == null) marks[key] = t;
}

function consider() {
  const next = state.boards.length;
  if (next < B.BOARD_CAP && E.gateMet(state, next)) {
    const price = B.unlockCost(next, state.aetherUpgrades.charter || 0);
    if (price != null && state.flux >= price) {
      E.unlockBoard(state, rng);
      if (state.boards.length === 2) stamp('firstAuto');
      if (state.boards.length === B.BOARD_CAP) stamp('allBoards');
      return;
    }
  }
  const saving = next < B.BOARD_CAP && E.gateMet(state, next)
    ? B.unlockCost(next, state.aetherUpgrades.charter || 0)
    : null;
  function room(price) {
    if (saving == null) return true;
    return state.flux - price >= saving * 0.85;
  }
  const globals = ['ledger', 'conduit', 'sparkManual', 'tithe', 'gears', 'bell', 'bursar', 'foundation', 'insurance', 'overseer'];
  for (let i = 0; i < globals.length; i++) {
    const key = globals[i];
    const price = B.globalCost(key, state.global[key] || 0);
    if (price != null && state.flux >= price && room(price)) E.buyGlobal(state, key);
  }
  state.boards.forEach(function (board) {
    const keys = board.index === 0
      ? ['hands', 'bellows', 'keen', 'golden', 'stoke']
      : ['spawn', 'slide', 'auto', 'golden', 'stoke', 'size'];
    keys.forEach(function (key) {
      const price = B.upgradeCost(key, board.upgrades[key] || 0, board.index, state);
      if (price == null || state.flux < price || !room(price)) return;
      if (key === 'size' && state.flux < price * 2) return;
      if (key === 'smart' && board.upgrades.smart >= 2 && state.flux < price * 1.4) return;
      E.buyUpgrade(state, board, key);
    });
  });
}

function playHand() {
  const kiln = state.boards[0];
  if (!kiln) return;
  if (!E.canMove(kiln)) {
    E.manual(state, kiln, 'left', rng);
    return;
  }
  const dir = E.bestDir(kiln, false, 6);
  E.manual(state, kiln, dir, rng);
}

const started = Date.now();
let nextLog = 600;
process.stdout.write('min   flux        /s        best  boards  heat\n');
while (t < limit && marks.allBoards == null) {
  const step = 0.7;
  playHand();
  E.simulate(state, step, rng, { budgetMs: 40, offline: false });
  t += step;
  if (Math.floor(t) % 5 === 0) consider();
  if (marks.firstPrestige == null && E.canPrestige(state)) {
    const info = E.aetherBreakdown(state);
    marks.firstPrestige = t;
    marks.firstAether = info.total;
    if (doPrestige) {
      E.prestige(state, rng);
      prestiged = true;
    }
  }
  if (t >= nextLog) {
    const best = E.maxExp(state);
    console.log(
      String(Math.round(t / 60)).padStart(4),
      F.formatNumber(state.flux).padStart(10),
      F.formatNumber(E.totalIncome(state)).padStart(9),
      String(best <= 20 ? Math.pow(2, best) : F.formatTile(best)).padStart(8),
      String(state.boards.length).padStart(5),
      String(state.boards[0].heat || 0).padStart(5)
    );
    nextLog += 600;
  }
  if (Date.now() - started > 90000) {
    console.log('cpu budget hit at game t', Math.round(t), 's');
    break;
  }
}

function fmt(sec) {
  if (sec == null) return 'not reached';
  return F.formatDuration(sec) + ' (' + (sec / 60).toFixed(1) + ' min)';
}

console.log('---');
console.log('first automated board', fmt(marks.firstAuto));
console.log('first prestige       ', fmt(marks.firstPrestige), 'aether', marks.firstAether);
console.log('all 15 boards        ', fmt(marks.allBoards));
console.log('end t', fmt(t), 'boards', state.boards.length, 'best', Math.pow(2, E.maxExp(state)), 'lifetime', F.formatNumber(state.totalFlux), 'income', F.formatNumber(E.totalIncome(state)) + '/s');
console.log('cpu', ((Date.now() - started) / 1000).toFixed(1) + 's');
