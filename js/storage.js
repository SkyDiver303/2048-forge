/* Saves for 2048 Forge. Old GRIDFORGE saves are retired rather than half-migrated. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});
  const KEY = 'forge2048-save-v3';
  const PREV = 'forge2048-save-v3-prev';
  const CORRUPT = 'forge2048-save-corrupt';
  const V2_KEY = 'forge2048-save-v2';
  const OLD_KEY = 'gridforge-save-v1';
  const PREFIX = 'FORGE3:';
  const PREFIX_V2 = 'FORGE2:';

  const MODES = { up: 1, down: 1, left: 1, right: 1, cycle: 1, auto: 1, manual: 1 };

  function memory() {
    const d = {};
    return {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
      setItem: function (k, v) { d[k] = String(v); },
      removeItem: function (k) { delete d[k]; }
    };
  }

  function activeStorage(storage) {
    if (storage) return storage;
    if (typeof localStorage !== 'undefined') return localStorage;
    return null;
  }

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function intClamp(v, min, max, fallback) {
    let n = Math.floor(num(v, fallback));
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
  }

  function toB64(str) {
    if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(str)));
    return Buffer.from(str, 'utf8').toString('base64');
  }

  function fromB64(str) {
    if (typeof atob === 'function') return decodeURIComponent(escape(atob(str)));
    return Buffer.from(str, 'base64').toString('utf8');
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object') throw new Error('Unrecognized save');
    if (raw.version === 1 || raw.game === 'GRIDFORGE') throw new Error('retired');
    if (raw.version !== 3) throw new Error('This save is from a different forge');
    const B = GF.balance;
    const srcA = raw.aetherUpgrades || {};
    const aetherUpgrades = {};
    (GF.registry.prestige || []).forEach(function (up) {
      const max = up.max != null ? up.max : (up.once ? 1 : 40);
      aetherUpgrades[up.key] = intClamp(srcA[up.key], 0, max, 0);
    });
    const srcG = raw.global || {};
    const global = {};
    (GF.registry.global || []).forEach(function (up) {
      if (up.pay === 'keystones') return;
      const max = up.max != null ? up.max : (up.once ? 1 : 80);
      global[up.key] = intClamp(srcG[up.key], 0, max, 0);
    });
    if (!Array.isArray(raw.boards) || !raw.boards.length) throw new Error('Save has no boards');
    const boards = [];
    let nextId = 1;
    const seenIndex = {};
    for (let i = 0; i < raw.boards.length && boards.length < B.BOARD_CAP; i++) {
      const b = raw.boards[i];
      if (!b) continue;
      const index = intClamp(b.index, 0, B.BOARD_CAP - 1, i);
      if (seenIndex[index]) continue;
      seenIndex[index] = 1;
      const ups = emptyBoardUps();
      const srcU = b.upgrades || {};
      Object.keys(ups).forEach(function (k) {
        const max = B.LIMITS[k] || 8;
        ups[k] = intClamp(srcU[k], 0, max, 0);
      });
      const sizeMin = B.startSize(index);
      const sizeMax = B.maxSize ? B.maxSize(index) : 8;
      let size = intClamp(b.size, sizeMin, sizeMax, sizeMin);
      if (index === 0) size = 4;
      ups.size = index === 0 ? 0 : Math.max(0, Math.min(B.sizeCap(index), size - sizeMin));
      size = index === 0 ? 4 : sizeMin + ups.size;
      const tiles = [];
      const used = new Set();
      let maxTile = 0;
      const srcTiles = Array.isArray(b.tiles) ? b.tiles : [];
      for (let t = 0; t < srcTiles.length; t++) {
        const tile = srcTiles[t];
        if (!tile) continue;
        const r = tile.r | 0;
        const c = tile.c | 0;
        const exp = tile.exp | 0;
        if (r < 0 || c < 0 || r >= size || c >= size || exp < 1 || exp > 200) continue;
        const pos = r + ',' + c;
        if (used.has(pos)) continue;
        used.add(pos);
        const id = intClamp(tile.id, 1, 1e9, tiles.length + 1);
        if (id > maxTile) maxTile = id;
        tiles.push({ id: id, r: r, c: c, exp: exp, golden: !!tile.golden });
      }
      if (!tiles.length) tiles.push({ id: ++maxTile, r: 0, c: 0, exp: 1, golden: false });
      let highest = 0;
      for (let t = 0; t < tiles.length; t++) if (tiles[t].exp > highest) highest = tiles[t].exp;
      let mode = b.mode;
      if (index === 0) mode = 'manual';
      else if (mode === 'auto' && ups.auto >= 1) mode = 'auto';
      else if (mode === 'up' || mode === 'down' || mode === 'left' || mode === 'right') mode = mode;
      else mode = 'down';
      const id = intClamp(b.id, 1, 1e6, nextId);
      if (id >= nextId) nextId = id + 1;
      boards.push({
        id: id,
        index: index,
        size: size,
        tiles: tiles,
        mode: mode,
        cycleIndex: intClamp(b.cycleIndex, 0, 3, 0),
        collapsed: index === 0 ? !!b.collapsed : b.collapsed !== false,
        upgrades: ups,
        spawnAcc: Math.max(0, num(b.spawnAcc, 0)),
        slideAcc: Math.max(0, num(b.slideAcc, 0)),
        heat: intClamp(b.heat, 0, 30, 0),
        heatAcc: Math.max(0, num(b.heatAcc, 0)),
        charges: intClamp(b.charges, 0, ups.stoke || 0, 0),
        baked: Math.max(0, num(b.baked, 0)),
        wasFull: !!b.wasFull,
        fillAt: Math.max(0, num(b.fillAt, 0)),
        stokeAt: num(b.stokeAt, -999),
        stuck: intClamp(b.stuck, 0, 20, 0),
        slides: Math.max(0, num(b.slides, 0)),
        highestExp: highest,
        nextId: maxTile + 1,
        moveHist: sanitizeHist(b.moveHist, size),
        stats: { merges: Math.max(0, num(b.stats && b.stats.merges, 0)) }
      });
    }
    boards.sort(function (a, b) { return a.index - b.index; });
    if (!boards.length || boards[0].index !== 0) throw new Error('The Hand Kiln is missing');
    const settingsIn = raw.settings || {};
    const statsIn = raw.stats || {};
    let runHighest = 0;
    for (let i = 0; i < boards.length; i++) if (boards[i].highestExp > runHighest) runHighest = boards[i].highestExp;
    const themeIds = {};
    B.THEMES.forEach(function (t) { themeIds[t.id] = t; });
    let theme = settingsIn.theme && themeIds[settingsIn.theme] ? settingsIn.theme : 'classic';
    if (themeIds[theme].need > aetherUpgrades.palette) theme = 'classic';
    const images = [];
    if (aetherUpgrades.palette >= 5) {
      const srcList = Array.isArray(settingsIn.tileImages) ? settingsIn.tileImages : [];
      const seenExp = {};
      for (let i = 0; i < srcList.length && images.length < 16; i++) {
        const item = srcList[i];
        let src = '';
        let exp = 0;
        let pixel = false;
        if (typeof item === 'string') {
          src = item;
          exp = i + 1;
        } else if (item && typeof item === 'object') {
          src = item.src;
          exp = intClamp(item.exp, 1, 30, i + 1);
          pixel = !!item.pixel;
        }
        if (typeof src !== 'string' || src.indexOf('data:image/') !== 0 || src.length > 220000) continue;
        if (seenExp[exp]) continue;
        seenExp[exp] = 1;
        images.push({ exp: exp, src: src, pixel: pixel });
      }
    }
    const focused = boards.some(function (b) { return b.id === raw.focused; }) ? raw.focused : boards[0].id;
    return {
      version: 3,
      admin: !!raw.admin,
      keystones: Math.max(0, num(raw.keystones, num(raw.lumps, 0))),
      keystoneUps: (function () {
        const out = {};
        const src = raw.keystoneUps && typeof raw.keystoneUps === 'object' ? raw.keystoneUps : {};
        Object.keys(src).forEach(function (k) { out[k] = Math.max(0, Math.floor(num(src[k], 0))); });
        return out;
      })(),
      achievements: (function () {
        const out = {};
        const src = raw.achievements && typeof raw.achievements === 'object' ? raw.achievements : {};
        Object.keys(src).forEach(function (k) { if (src[k]) out[k] = 1; });
        return out;
      })(),
      flux: Math.max(0, num(raw.flux, 0)),
      totalFlux: Math.max(0, num(raw.totalFlux, 0)),
      runFlux: Math.max(0, num(raw.runFlux, 0)),
      aether: Math.max(0, num(raw.aether, 0)),
      totalAether: Math.max(0, num(raw.totalAether, 0)),
      prestiges: Math.max(0, Math.floor(num(raw.prestiges, 0))),
      aetherUpgrades: aetherUpgrades,
      global: global,
      boards: boards,
      focused: focused,
      timePlayed: Math.max(0, num(raw.timePlayed, 0)),
      lastTick: Math.max(0, num(raw.lastTick, Date.now())),
      seenIntro: !!raw.seenIntro,
      settings: {
        particles: settingsIn.particles !== false,
        notation: settingsIn.notation === 'sci' ? 'sci' : 'aa',
        reducedMotion: !!settingsIn.reducedMotion,
        theme: theme,
        tileImages: images
      },
      goldenAcc: Math.max(0, num(raw.goldenAcc, 0)),
      goldenGap: Math.max(12, num(raw.goldenGap, 300)),
      goldenWindow: Math.max(0, num(raw.goldenWindow, 0)),
      goldenLive: !!raw.goldenLive && num(raw.goldenWindow, 0) > 0,
      goldenFall: Math.max(1, num(raw.goldenFall, 13)),
      goldenX: Math.max(0.04, Math.min(0.96, num(raw.goldenX, 0.5))),
      goldenChain: !!raw.goldenChain,
      buffs: Array.isArray(raw.buffs) ? raw.buffs.filter(function (b) {
        return b && (b.type === 'frenzy' || b.type === 'hands' || b.type === 'click') && isFinite(b.until);
      }).slice(0, 6) : [],
      cooldowns: {
        undo: Math.max(0, num(raw.cooldowns && raw.cooldowns.undo, 0)),
        swap: Math.max(0, num(raw.cooldowns && raw.cooldowns.swap, 0)),
        erase: Math.max(0, num(raw.cooldowns && raw.cooldowns.erase, 0))
      },
      keepKeys: GF.engine && GF.engine.sanitizeKeepKeys
        ? GF.engine.sanitizeKeepKeys(raw.keepKeys, null)
        : [],
      stats: {
        highestExpEver: Math.max(runHighest, Math.floor(num(statsIn.highestExpEver, runHighest))),
        totalMerges: Math.max(0, num(statsIn.totalMerges, 0)),
        manualMoves: Math.max(0, num(statsIn.manualMoves, 0)),
        goldensSpawned: Math.max(0, num(statsIn.goldensSpawned, 0)),
        softLocks: Math.max(0, num(statsIn.softLocks, 0)),
        salvageFlux: Math.max(0, num(statsIn.salvageFlux, 0)),
        spawns: Math.max(0, num(statsIn.spawns, 0)),
        runs: Math.max(1, Math.floor(num(statsIn.runs, 1))),
        goldenClicked: Math.max(0, num(statsIn.goldenClicked, 0)),
        goldenMissed: Math.max(0, num(statsIn.goldenMissed, 0)),
        keystonesEarned: Math.max(0, num(statsIn.keystonesEarned, 0)),
        upgradesBought: Math.max(0, num(statsIn.upgradesBought, 0))
      },
      nextBoardId: Math.max(nextId, Math.floor(num(raw.nextBoardId, nextId))),
      runHighest: Math.max(runHighest, Math.floor(num(raw.runHighest, runHighest))),
      remnants: (function () {
        const out = {};
        const src = raw.remnants && typeof raw.remnants === 'object' ? raw.remnants : {};
        Object.keys(src).forEach(function (k) { if (src[k]) out[k] = 1; });
        return out;
      })(),
      lore: (function () {
        const src = raw.lore && typeof raw.lore === 'object' ? raw.lore : {};
        const found = {};
        const srcFound = src.found && typeof src.found === 'object' ? src.found : {};
        Object.keys(srcFound).forEach(function (k) { if (srcFound[k]) found[k] = 1; });
        const log = Array.isArray(src.log) ? src.log.filter(function (line) { return typeof line === 'string'; }).slice(-60) : [];
        return {
          found: found,
          log: log,
          thought: typeof src.thought === 'string' ? src.thought.slice(0, 240) : 'The ash is still warm.',
          endingSeen: !!src.endingSeen,
          kilnRolls: Math.max(0, Math.floor(num(src.kilnRolls, 0)))
        };
      })()
    };
  }

  function sanitizeHist(hist, size) {
    if (!hist || !Array.isArray(hist.tiles)) return null;
    const tiles = [];
    const used = new Set();
    for (let i = 0; i < hist.tiles.length; i++) {
      const tile = hist.tiles[i];
      if (!tile) continue;
      const r = tile.r | 0;
      const c = tile.c | 0;
      const exp = tile.exp | 0;
      if (r < 0 || c < 0 || r >= size || c >= size || exp < 1 || exp > 200) continue;
      const pos = r + ',' + c;
      if (used.has(pos)) continue;
      used.add(pos);
      tiles.push({ id: intClamp(tile.id, 1, 1e9, tiles.length + 1), r: r, c: c, exp: exp, golden: !!tile.golden });
    }
    if (!tiles.length) return null;
    return {
      tiles: tiles,
      nextId: intClamp(hist.nextId, 1, 1e9, tiles.length + 1),
      fluxGain: num(hist.fluxGain, 0),
      runGain: num(hist.runGain, 0),
      lifeGain: num(hist.lifeGain, 0),
      heatDelta: num(hist.heatDelta, 0),
      mergeDelta: num(hist.mergeDelta, 0),
      moveDelta: num(hist.moveDelta, 0),
      keystoneGain: num(hist.keystoneGain, 0),
      earnedGain: num(hist.earnedGain, 0),
      bakedDelta: num(hist.bakedDelta, 0),
      spawnDelta: num(hist.spawnDelta, 0),
      chargesDelta: num(hist.chargesDelta, 0),
      wasFull: !!hist.wasFull
    };
  }

  function emptyBoardUps() {
    return { spawn: 0, slide: 0, auto: 0, size: 0, golden: 0, stoke: 0, hands: 0, bellows: 0, keen: 0, evolve: 0 };
  }

  function snapshot(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function migrate(data) {
    if (!data || typeof data !== 'object') return data;
    if (data.version === 1 || data.game === 'GRIDFORGE') {
      const err = new Error('retired');
      err.retired = true;
      throw err;
    }
    if (data.version === 2) {
      data.version = 3;
      data.keystones = data.keystones || 0;
      data.keystoneUps = data.keystoneUps || {};
      if (data.global) {
        delete data.global.insurance;
        delete data.global.foundation;
      }
      (data.boards || []).forEach(function (b) {
        if (!b.upgrades) return;
        b.upgrades.auto = b.upgrades.auto || b.upgrades.smart || 0;
        b.upgrades.stoke = b.upgrades.stoke || 0;
        delete b.upgrades.smart;
        delete b.upgrades.tier;
        if (b.mode === 'cycle' || b.mode === 'auto') b.mode = (b.upgrades.auto > 0) ? 'auto' : 'down';
        b.baked = 0;
      });
      data.migratedFrom = 2;
    }
    return data;
  }

  function parseRaw(raw) {
    try {
      return { data: JSON.parse(raw) };
    } catch (err) {
      return { error: err };
    }
  }

  function save(state, storage) {
    const store = activeStorage(storage);
    if (!store) return false;
    try {
      const data = snapshot(state);
      data.lastTick = Date.now();
      data.version = 3;
      const text = JSON.stringify(data);
      const current = store.getItem(KEY);
      if (current) store.setItem(PREV, current);
      store.setItem(KEY, text);
      return true;
    } catch (err) {
      return false;
    }
  }

  function load(storage) {
    const store = activeStorage(storage);
    if (!store) return null;
    if (store.getItem(OLD_KEY) && !store.getItem(KEY) && !store.getItem(V2_KEY)) {
      const raw = store.getItem(OLD_KEY);
      store.setItem(CORRUPT, raw);
      store.removeItem(OLD_KEY);
      const err = new Error('retired');
      err.retired = true;
      err.backup = raw;
      throw err;
    }
    const current = store.getItem(KEY);
    let parsed = current ? parseRaw(current) : null;
    let usedPrev = false;
    if (parsed && parsed.error) {
      store.setItem(CORRUPT, current);
      const prevRaw = store.getItem(PREV);
      const prev = prevRaw ? parseRaw(prevRaw) : null;
      if (!prev || !prev.data) {
        const err = new Error('unreadable');
        err.backup = current;
        throw err;
      }
      parsed = prev;
      usedPrev = true;
    }
    if (!parsed) {
      const v2raw = store.getItem(V2_KEY);
      if (!v2raw) return null;
      const v2 = parseRaw(v2raw);
      if (v2.error) {
        store.setItem(CORRUPT, v2raw);
        const err = new Error('unreadable');
        err.backup = v2raw;
        throw err;
      }
      parsed = { data: v2.data };
      parsed.migrated = true;
    }
    let data;
    try {
      data = migrate(parsed.data);
    } catch (err) {
      if (current) store.setItem(CORRUPT, current);
      err.backup = current;
      throw err;
    }
    const state = normalize(data);
    if (usedPrev) state.loadNotice = 'prev';
    else if (data.migratedFrom === 2 || parsed.migrated) state.loadNotice = 'migrated';
    return state;
  }

  function corruptBackup(storage) {
    const store = activeStorage(storage);
    return store ? store.getItem(CORRUPT) : null;
  }

  function wipe(storage) {
    const store = activeStorage(storage);
    if (!store) return;
    store.removeItem(KEY);
    store.removeItem(PREV);
    store.removeItem(OLD_KEY);
    store.removeItem(V2_KEY);
  }

  function exportString(state) {
    return PREFIX + toB64(JSON.stringify(snapshot(state)));
  }

  function importString(str) {
    if (!str || typeof str !== 'string') throw new Error('Paste a save string first');
    const trimmed = str.trim();
    if (trimmed.indexOf('GRIDFORGE1:') === 0) {
      const err = new Error('retired');
      err.retired = true;
      err.backup = trimmed;
      throw err;
    }
    let payload = trimmed;
    if (trimmed.indexOf(PREFIX) === 0) payload = trimmed.slice(PREFIX.length);
    else if (trimmed.indexOf(PREFIX_V2) === 0) payload = trimmed.slice(PREFIX_V2.length);
    else throw new Error('That is not a 2048 Forge save');
    let data;
    try {
      data = migrate(JSON.parse(fromB64(payload)));
    } catch (err) {
      if (err && err.retired) throw err;
      throw new Error('Could not read that save');
    }
    const state = normalize(data);
    state.lastTick = Date.now();
    return state;
  }

  GF.storage = {
    KEY: KEY,
    PREV: PREV,
    CORRUPT: CORRUPT,
    V2_KEY: V2_KEY,
    OLD_KEY: OLD_KEY,
    memory: memory,
    normalize: normalize,
    save: save,
    load: load,
    wipe: wipe,
    exportString: exportString,
    importString: importString,
    corruptBackup: corruptBackup,
    migrate: migrate
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
