/* Clock, input, and save for 2048 Forge. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});
  const E = GF.engine;
  const S = GF.storage;
  const UI = GF.ui;

  let state = null;
  let saveAcc = 0;
  let lastPaint = 0;
  let frameEma = 16;
  let retired = false;
  let foreign = false;
  function persist() {
    if (foreign) return false;
    return S.save(state);
  }

  function rng() { return Math.random(); }

  function tick(fromTimer) {
    const now = Date.now();
    let gap = (now - state.lastTick) / 1000;
    if (!(gap > 0)) return;
    if (gap > 60 * 60 * 48) gap = 60 * 60 * 48;
    state.lastTick = now;
    const offline = gap >= 20;
    const animate = !offline && !fromTimer && gap < 0.45 && !state.perfLow && root.document.visibilityState !== 'hidden';
    const beforeWindow = state.goldenWindow;
    const report = E.simulate(state, gap, rng, {
      offline: offline,
      budgetMs: offline ? 500 : 40,
      collect: animate
    });
    if (animate) UI.play(report);
    else UI.syncTiles();
    if (offline && gap >= 30 && report.fluxGained > 1 && root.document.visibilityState !== 'hidden') {
      UI.showOffline(report, gap);
    }
    if (state.goldenWindow > 0 && !(beforeWindow > 0)) UI.paintIngot && UI.refresh();
    saveAcc += gap;
    if (saveAcc >= 5) { saveAcc = 0; persist(); }
  }

  const api = {
    getState: function () { return state; },
    buy: function (id, key, count) {
      const board = E.findBoard(state, id);
      if (!board) return;
      const before = board.size;
      const n = count && count !== 1 ? E.buyLevels(state, board, key, count) : (E.buyUpgrade(state, board, key) ? 1 : 0);
      if (!n) return;
      if (board.size !== before) UI.rebuildBoards();
      UI.refresh();
    },
    buyGlobal: function (key) { if (E.buyGlobal(state, key)) UI.refresh(); },
    buyAllGlobals: function () {
      const bought = E.buyAllGlobals(state);
      if (bought) UI.toast('Bought ' + bought + ' global upgrade' + (bought === 1 ? '' : 's'));
      UI.refresh();
    },
    useTool: function (id, key) {
      const board = E.findBoard(state, id);
      if (!board) return;
      let result = null;
      if (key === 'undo') result = E.undoMove(state, board);
      else result = E.armTool(state, board, key);
      if (result && result.reason === 'empty') UI.toast('No move to undo on this board');
      else if (result && result.reason === 'cooldown') UI.toast('That tool is resting');
      UI.flush(board.id);
      UI.syncTiles();
      UI.refresh();
    },
    pickTile: function (id, tileId) {
      const board = E.findBoard(state, id);
      if (!board) return;
      const result = E.pickTile(state, board, tileId);
      if (result && result.reason === 'cooldown') UI.toast('That tool is resting');
      UI.flush(board.id);
      UI.syncTiles();
      UI.refresh();
    },
    eraseValue: function (id, exp) {
      const board = E.findBoard(state, id);
      if (!board) return;
      const result = E.eraseValue(state, board, exp);
      if (result && result.reason === 'none') UI.toast('No tiles of that value');
      UI.flush(board.id);
      UI.syncTiles();
      UI.refresh();
    },
    cancelTool: function () {
      E.cancelTool(state);
      UI.refresh();
    },
    stoke: function (id) {
      const board = E.findBoard(state, id);
      if (board && E.stoke(state, board)) UI.refresh();
    },
    buyAether: function (key) { return E.buyAether(state, key); },
    setKeepKeys: function (keys) {
      E.setKeepKeys(state, keys);
      persist();
    },
    unlock: function () {
      const board = E.unlockBoard(state, rng);
      if (!board) return;
      UI.toast(GF.balance.def(board.index).name + ' restored');
      UI.rebuildBoards();
      UI.refresh();
      UI.showGuild(board.index);
    },
    setMode: function (id, mode) {
      const board = E.findBoard(state, id);
      if (!board) return;
      if (!E.setMode(board, mode)) {
        if (mode === 'auto') UI.toast('Buy a Merge Computer first');
        return;
      }
      state.focused = id;
      UI.refresh();
    },
    focus: function (id) {
      const board = E.findBoard(state, id);
      if (!board) return;
      state.focused = id;
      if (board.collapsed) board.collapsed = false;
      UI.refresh();
    },
    toggleCollapse: function (id) {
      const board = E.findBoard(state, id);
      if (!board) return;
      board.collapsed = !board.collapsed;
      UI.rebuildBoards();
      UI.refresh();
    },
    manual: function (id, dir) {
      const board = E.findBoard(state, id);
      if (!board || state.focused !== id) {
        if (board) api.focus(id);
      }
      const target = E.findBoard(state, state.focused);
      if (!target) return;
      UI.flush(target.id);
      const result = E.manual(state, target, dir, rng);
      if (!result.changed) { UI.nudge(target.id); return; }
      if (result.softLock) UI.toast('Jam cleared: about a third of the tiles scrapped');
      UI.play({ packets: [{ boardId: target.id, events: result.events || [], salvaged: result.salvaged || [], spawn: result.spawn || null }] });
      UI.refresh();
    },
    prestige: function () {
      const snap = {
        boards: state.boards.map(function (board) {
          return {
            name: GF.balance.def(board.index).name,
            size: board.size,
            tiles: board.tiles.map(function (tile) { return { r: tile.r, c: tile.c, exp: tile.exp }; })
          };
        }),
        upgrades: []
      };
      GF.balance.GLOBAL_UPS.forEach(function (up) {
        const level = up.pay === 'keystones' ? ((state.keystoneUps && state.keystoneUps[up.key]) || 0) : (state.global[up.key] || 0);
        if (level && up.pay !== 'keystones') snap.upgrades.push(up.name);
      });
      state.boards.forEach(function (board) {
        const list = board.index === 0 ? GF.balance.MANUAL_UPS : GF.balance.AUTO_UPS;
        (list || []).forEach(function (up) {
          if (board.upgrades[up.key]) snap.upgrades.push(GF.balance.def(board.index).name + ' ' + up.name);
        });
      });
      const info = E.prestige(state, rng);
      if (!info) return null;
      persist();
      UI.rebuildBoards();
      UI.refresh();
      UI.playPrestigeCinematic(snap, state.prestiges || 0);
      return info;
    },
    clickGolden: function () {
      const result = E.clickGolden(state, rng);
      if (!result) return;
      const outcome = GF.balance.ingotOutcome(result.type);
      let text = outcome.name + '. ' + outcome.blurb;
      if (result.amount) text += ' +' + GF.format.formatNumber(result.amount, state.settings.notation) + ' Flux';
      UI.toast(text);
      UI.syncTiles();
      UI.refresh();
    },
    save: function () { UI.toast(persist() ? 'Saved' : 'Could not save'); },
    exportSave: function () { return S.exportString(state); },
    corruptBackup: function () { return S.corruptBackup(); },
    importSave: function (str) {
      state = S.importString(str);
      state.lastTick = Date.now();
      persist();
      UI.rebuildBoards();
      UI.applySettings();
      UI.refresh();
      UI.toast('Save imported');
    },
    admin: function () {
      state.admin = true;
      state.flux += 1e18;
      state.totalFlux += 1e18;
      state.aether += 5000;
      state.keystones = (state.keystones || 0) + 2000;
      UI.toast('Admin tools on. Large Flux, Aether, and ' + GF.balance.KEYSTONE_NAME + ' granted.');
      UI.refresh();
    },
    adminUnlockAll: function () {
      if (!state.admin) return;
      while (state.boards.length < GF.balance.BOARD_CAP) {
        const index = state.boards.length;
        state.flux += (GF.balance.unlockCost(index, state.aetherUpgrades.charter || 0) || 0) + 1;
        if (!E.unlockBoard(state, rng)) break;
      }
      UI.rebuildBoards();
      UI.refresh();
      UI.toast('All boards unlocked');
    },
    hardReset: function () {
      S.wipe();
      state = E.createGame(rng, Date.now());
      state.seenIntro = true;
      persist();
      UI.rebuildBoards();
      UI.applySettings();
      UI.refresh();
      UI.toast('The forge was scrapped');
    },
    setSetting: function (key, value) {
      state.settings[key] = value;
      UI.applySettings();
      if (key === 'theme' || key === 'notation') UI.syncTiles();
      persist();
    },
    addTileImage: function (url, exp, pixel) {
      if ((state.aetherUpgrades.palette || 0) < 5) return false;
      if (!url || String(url).indexOf('data:image/') !== 0) return false;
      const face = Math.max(1, Math.min(30, Math.floor(Number(exp) || 1)));
      state.settings.tileImages = state.settings.tileImages || [];
      state.settings.tileImages = state.settings.tileImages.filter(function (item) {
        if (typeof item === 'string') return false;
        return item && item.exp !== face;
      });
      state.settings.tileImages.push({ exp: face, src: url, pixel: !!pixel });
      if (state.settings.tileImages.length > 16) state.settings.tileImages.shift();
      state.settings.theme = 'custom';
      UI.applySettings();
      UI.syncTiles();
      persist();
      return true;
    },
    setTileImageExp: function (index, exp) {
      const list = state.settings.tileImages || [];
      const item = list[index];
      if (!item || typeof item === 'string') return;
      const face = Math.max(1, Math.min(30, Math.floor(Number(exp) || 1)));
      state.settings.tileImages = list.filter(function (other, i) {
        return i === index || !other || other.exp !== face;
      });
      item.exp = face;
      persist();
      UI.syncTiles();
    },
    removeTileImage: function (index) {
      const list = state.settings.tileImages || [];
      if (index < 0 || index >= list.length) return;
      list.splice(index, 1);
      persist();
      UI.syncTiles();
    },
    dismissIntro: function () {
      state.seenIntro = true;
      if (GF.lore) GF.lore.note(state, 'start');
      persist();
    }
  };

  function onKey(e) {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'Escape') {
      if (state.toolPick) { api.cancelTool(); return; }
      UI.closeModal();
      return;
    }
    const arrows = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', a: 'left', s: 'down', d: 'right',
      W: 'up', A: 'left', S: 'down', D: 'right'
    };
    if (arrows[e.key]) {
      e.preventDefault();
      api.manual(state.focused, arrows[e.key]);
      return;
    }
    if (e.key >= '1' && e.key <= '9') {
      const index = Number(e.key) - 1;
      const board = state.boards.filter(function (b) { return b.index === index; })[0];
      if (board) api.focus(board.id);
    }
  }

  function frame(now) {
    try {
      const dt = Math.min(0.05, lastPaint ? (now - lastPaint) / 1000 : 0.016);
      const ms = lastPaint ? (now - lastPaint) : 16;
      lastPaint = now;
      frameEma = frameEma * 0.9 + ms * 0.1;
      state.perfLow = frameEma > 34;
      if (root.document.visibilityState !== 'hidden') tick(false);
      UI.frame(dt);
    } catch (err) {
      console.error(err);
    }
    root.requestAnimationFrame(frame);
  }

  function boot() {
    try {
      const loaded = S.load();
      if (loaded) {
        state = loaded;
        const gap = (Date.now() - (state.lastTick || Date.now())) / 1000;
        state.lastTick = Date.now();
        if (gap > 20) {
          const report = E.simulate(state, gap, rng, { offline: true, budgetMs: 500, collect: false });
          state._pendingOffline = gap >= 30 && report.fluxGained > 0 ? { report: report, away: gap } : null;
        }
      }
    } catch (err) {
      if (err && (err.retired || err.message === 'retired' || err.message === 'unreadable')) {
        retired = true;
        if (err.backup) {
          try { localStorage.setItem(S.CORRUPT, err.backup); } catch (ignore) { /* ignore */ }
        }
      }
      state = null;
    }
    if (!state) state = E.createGame(rng, Date.now());
    UI.mount(root.document.getElementById('app'), api);
    UI.rebuildBoards();
    UI.applySettings();
    UI.refresh();
    if (retired) UI.toast('Old save kept as a backup. A new forge is lit.');
    if (state.loadNotice === 'prev') UI.toast('The latest save was unreadable. Restored the previous good save.');
    if (state.loadNotice === 'migrated') UI.toast('Older forge save migrated. Baked income was cleared.');
    if (state.loadNotice === 'unreadable') UI.toast('Save could not be read. A backup is in settings export if one was kept.');
    const pending = state._pendingOffline;
    state._pendingOffline = null;
    if (pending) UI.showOffline(pending.report, pending.away);
    else if (!state.seenIntro) UI.showIntro();
    try {
      const channel = new BroadcastChannel('forge2048');
      const tabId = String(Math.random());
      channel.onmessage = function (ev) {
        if (ev.data && ev.data.id !== tabId && !foreign) {
          foreign = true;
          UI.toast('Another tab has this forge open. This tab will not overwrite its save.');
        }
      };
      root.setInterval(function () { channel.postMessage({ id: tabId }); }, 2000);
    } catch (err) { /* BroadcastChannel missing */ }
    root.addEventListener('keydown', onKey);
    root.addEventListener('pagehide', function () { persist(); });
    root.document.addEventListener('visibilitychange', function () {
      if (root.document.visibilityState === 'hidden') persist();
      else tick(true);
    });
    root.setInterval(function () {
      if (root.document.visibilityState === 'hidden') tick(true);
    }, 1000);
    root.requestAnimationFrame(frame);
  }

  GF.debug = {
    state: function () { return state; },
    addFlux: function (n) { state.flux += n; state.totalFlux += n; UI.refresh(); },
    addAether: function (n) { state.aether += n; state.totalAether += n; UI.refresh(); },
    setHeat: function (n) { state.boards[0].heat = n; UI.refresh(); },
    forceGolden: function () {
      state.goldenFall = GF.balance.bannerSeconds(state);
      state.goldenWindow = state.goldenFall;
      state.goldenLive = true;
      state.goldenX = 0.72;
      UI.refresh();
    },
    unlockTo: function (n) {
      while (state.boards.length < n) {
        const index = state.boards.length;
        state.flux += (GF.balance.unlockCost(index, 0) || 0) + 1;
        E.unlockBoard(state, rng);
      }
      UI.rebuildBoards();
      UI.refresh();
    },
    setBoard: function (matrix) {
      const board = E.focusedBoard(state);
      const max = board.index === 0 ? 4 : 8;
      const n = Math.min(max, matrix.length);
      if (board.index !== 0) {
        board.size = Math.max(GF.balance.startSize(board.index), n);
        board.upgrades.size = board.size - GF.balance.startSize(board.index);
      }
      board.tiles = [];
      let id = 1;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < matrix[r].length && c < board.size; c++) {
          const v = matrix[r][c];
          if (!v) continue;
          board.tiles.push({ id: id++, r: r, c: c, exp: Math.abs(v), golden: v < 0 });
        }
      }
      board.nextId = id;
      E.recomputeHighest(board);
      if (board.highestExp > state.runHighest) state.runHighest = board.highestExp;
      if (board.highestExp > state.stats.highestExpEver) state.stats.highestExpEver = board.highestExp;
      UI.rebuildBoards();
      UI.refresh();
    },
    simulate: function (seconds) {
      const report = E.simulate(state, seconds, rng, { budgetMs: 2000, collect: false });
      UI.syncTiles();
      UI.refresh();
      return report;
    }
  };

  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof globalThis !== 'undefined' ? globalThis : this);
