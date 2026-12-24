/* 2048 Forge interface. Sharp paper, brass rules, boards on the left. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});
  let api = null;
  let els = {};
  let field = null;
  let tab = 'board';
  let page = 'forge';
  let animating = new Set();
  let tipAnchor = null;
  let lastBoardSig = '';

  function E() { return GF.engine; }
  function B() { return GF.balance; }
  function F() { return GF.format; }
  function state() { return api.getState(); }
  function money(n) { return F().formatNumber(n, state().settings.notation); }
  function reduced() { return !!(state().settings.reducedMotion || state().perfLow); }

  function iconEl(id) {
    const wrap = h('span', 'ico');
    wrap.innerHTML = GF.registry.icons.svg(id || 'flux');
    return wrap;
  }

  function named(text) {
    return String(text || '').replace(/\{name\}/g, B().KEYSTONE_NAME);
  }

  function h(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function mount(app, gameApi) {
    api = gameApi;
    app.innerHTML = '';
    const canvas = h('canvas');
    canvas.id = 'fx';
    app.appendChild(canvas);
    field = new GF.particles.Field(canvas);
    field.resize();
    root.addEventListener('resize', function () { field.resize(); fitAll(); });

    const bar = h('header', 'topbar');
    bar.innerHTML =
      '<div class="logo"><div class="mark" aria-hidden="true" title="2048 Forge">2048</div>' +
      '<button class="monologue" id="monologue" type="button">The ash is still warm.</button></div>' +
      '<div class="flux-block"><div class="flux" id="flux">0</div>' +
      '<button class="rate" id="rate" type="button" data-tip="rate">+0/s</button></div>' +
      '<div class="top-actions">' +
      '<div class="prestige-slot">' +
      '<span class="meter" id="meter" data-tip="prestige-meter" aria-label="Prestige progress"><i id="meter-bar"></i></span>' +
      '<span class="keystone-pill" id="keystone-pill" hidden data-tip="keystones"></span>' +
      '<button class="bar-btn primary prestige-ready" id="prestige-btn" type="button" hidden>Prestige</button>' +
      '</div>' +
      '<button class="bar-btn" id="stats-btn" type="button">Stats</button>' +
      '<button class="bar-btn" id="achieve-btn" type="button">Achievements</button>' +
      '<button class="bar-btn" id="wiki-btn" type="button">Wiki</button>' +
      '<button class="bar-btn" id="chronicle-btn" type="button">Chronicle</button>' +
      '<button class="bar-btn" id="theme-btn" type="button">Themes</button>' +
      '<button class="bar-btn" id="settings-btn" type="button" aria-label="Settings">Set</button>' +
      '</div>';
    app.appendChild(bar);

    const forge = h('div', 'layout');
    forge.id = 'forge';
    forge.innerHTML = '<section class="boards" id="boards"></section><aside class="side" id="side"></aside>';
    app.appendChild(forge);

    const prestige = h('div', 'page');
    prestige.id = 'prestige-page';
    prestige.hidden = true;
    app.appendChild(prestige);
    const stats = h('div', 'page');
    stats.id = 'stats-page';
    stats.hidden = true;
    app.appendChild(stats);

    const tip = h('div', 'tooltip');
    tip.hidden = true;
    app.appendChild(tip);
    const modalBack = h('div', 'modal-back');
    modalBack.hidden = true;
    modalBack.appendChild(h('div', 'modal'));
    app.appendChild(modalBack);
    const toasts = h('div', 'toasts');
    toasts.setAttribute('aria-live', 'polite');
    app.appendChild(toasts);
    const ingot = h('button', 'ingot');
    ingot.type = 'button';
    ingot.hidden = true;
    ingot.setAttribute('aria-label', 'Hot ingot');
    ingot.innerHTML = GF.registry.icons.svg('ingot');
    app.appendChild(ingot);

    els = {
      app: app, flux: bar.querySelector('#flux'), rate: bar.querySelector('#rate'),
      keystones: bar.querySelector('#keystone-pill'), prestigeBtn: bar.querySelector('#prestige-btn'),
      boards: forge.querySelector('#boards'), side: forge.querySelector('#side'),
      monologue: bar.querySelector('#monologue'),
      forge: forge, prestige: prestige, stats: stats, tip: tip,
      modalBack: modalBack, modal: modalBack.querySelector('.modal'),
      toasts: toasts, ingot: ingot
    };

    els.prestigeBtn.addEventListener('click', function () {
      if (!E().canPrestige(state())) return;
      showPrestige();
    });
    bar.querySelector('#stats-btn').addEventListener('click', showStats);
    bar.querySelector('#achieve-btn').addEventListener('click', showAchievements);
    bar.querySelector('#wiki-btn').addEventListener('click', showWiki);
    bar.querySelector('#chronicle-btn').addEventListener('click', showChronicle);
    bar.querySelector('#monologue').addEventListener('click', showThoughtLog);
    bar.querySelector('#theme-btn').addEventListener('click', showThemes);
    bar.querySelector('#settings-btn').addEventListener('click', showSettings);
    ingot.addEventListener('click', function () { api.clickGolden(); });
    modalBack.addEventListener('click', function (e) { if (e.target === modalBack) closeModal(); });
    document.addEventListener('mouseover', function (e) {
      const anchor = e.target.closest && e.target.closest('[data-tip]');
      if (anchor) showTip(anchor);
    });
    document.addEventListener('mouseout', function (e) {
      const anchor = e.target.closest && e.target.closest('[data-tip]');
      if (anchor && tipAnchor === anchor) hideTip();
    });
    els.boards.addEventListener('click', onBoardClick);
    els.boards.addEventListener('touchstart', onTouchStart, { passive: true });
    els.boards.addEventListener('touchend', onTouchEnd, { passive: true });
  }

  function showForge() {
    page = 'forge';
    els.forge.hidden = false;
    els.prestige.hidden = true;
    els.stats.hidden = true;
    const extra = document.getElementById('extra-page');
    if (extra) extra.hidden = true;
    lastBoardSig = '';
    refresh();
  }

  function showPrestige() {
    if (page !== 'prestige' && !E().canPrestige(state())) return;
    page = 'prestige';
    els.forge.hidden = true;
    els.stats.hidden = true;
    const extra = document.getElementById('extra-page');
    if (extra) extra.hidden = true;
    els.prestige.hidden = false;
    paintPrestigePage();
  }

  function showStats() {
    page = 'stats';
    els.forge.hidden = true;
    els.prestige.hidden = true;
    els.stats.hidden = false;
    paintStatsPage();
  }

  function boardSig(s) {
    const ups = s.aetherUpgrades || {};
    return s.boards.map(function (b) {
      return b.id + ':' + b.size + ':' + (b.collapsed ? 1 : 0) + ':' + b.index;
    }).join('|') + '>' + s.focused + ':t' + (ups.undo || 0) + (ups.swap || 0) + (ups.erase || 0);
  }

  function rebuildBoards() {
    const s = state();
    els.boards.innerHTML = '';
    s.boards.forEach(function (board) {
      const def = B().def(board.index);
      const card = h('article', 'board' + (board.collapsed ? ' collapsed' : ''));
      card.dataset.id = String(board.id);
      card.dataset.i = String(board.index);
      card.dataset.band = String(def.band);
      if (def.accent) card.style.setProperty('--accent', def.accent);
      applyPalette(card, def);
      const head = h('button', 'board-head');
      head.type = 'button';
      head.appendChild(h('span', 'chev', board.collapsed ? '+' : '–'));
      head.appendChild(iconEl(def.icon));
      const titles = h('span');
      titles.appendChild(h('h2', '', def.name));
      head.appendChild(titles);
      const meta = h('span', 'meta');
      meta.appendChild(h('span', 'stamp', ''));
      meta.appendChild(h('span', '', ''));
      meta.appendChild(h('span', '', ''));
      meta.children[1].dataset.role = 'best';
      meta.children[2].dataset.role = 'inc';
      meta.children[0].dataset.role = 'stamp';
      head.appendChild(meta);
      card.appendChild(head);
      const body = h('div', 'board-body');
      if (board.index === 0) {
        const heat = h('div', 'heat');
        heat.dataset.role = 'heat';
        body.appendChild(heat);
      }
      const info = h('button', 'info', 'i');
      info.type = 'button';
      info.dataset.tip = 'board:' + board.index;
      info.addEventListener('click', function (e) { e.stopPropagation(); toggleTip(info); });
      body.appendChild(info);
      if ((board.upgrades.stoke || 0) > 0) {
        const stoke = h('button', '', 'Stoke');
        stoke.type = 'button';
        stoke.dataset.stoke = String(board.id);
        stoke.addEventListener('click', function () { api.stoke(board.id); });
        body.appendChild(stoke);
      }
      if (board.index !== 0) {
        const dirs = h('div', 'dirs');
        [['up', '↑'], ['left', '←'], ['down', '↓'], ['right', '→'], ['auto', 'Auto']].forEach(function (pair) {
          const b = h('button', 'dir', pair[1]);
          b.type = 'button';
          b.dataset.mode = pair[0];
          b.dataset.tip = 'mode:' + pair[0];
          dirs.appendChild(b);
        });
        body.appendChild(dirs);
      }
      const tools = h('div', 'tools');
      tools.dataset.role = 'tools';
      body.appendChild(tools);
      const chips = h('div', 'chips');
      chips.dataset.role = 'values';
      chips.hidden = true;
      body.appendChild(chips);
      const grid = h('div', 'grid');
      grid.dataset.board = String(board.id);
      grid.appendChild(h('div', 'cell-layer'));
      grid.appendChild(h('div', 'tile-layer'));
      body.appendChild(grid);
      card.appendChild(body);
      els.boards.appendChild(card);
      buildCells(grid, board.size);
      if (!board.collapsed) reconcile(board);
    });
    lastBoardSig = boardSig(s);
    fitAll();
    animating = new Set();
  }

  function buildCells(grid, n) {
    grid.style.setProperty('--n', String(n));
    grid.dataset.n = String(n);
    grid.classList.toggle('dense', n >= 7);
    const layer = grid.querySelector('.cell-layer');
    layer.innerHTML = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = h('div', 'cell');
        cell.style.setProperty('--r', r);
        cell.style.setProperty('--c', c);
        layer.appendChild(cell);
      }
    }
  }

  function cardEl(id) { return els.boards.querySelector('.board[data-id="' + id + '"]'); }
  function gridEl(id) {
    const card = cardEl(id);
    return card ? card.querySelector('.grid') : null;
  }

  function applyPalette(card, def) {
    const pal = def && def.palette;
    if (!pal) return;
    for (let i = 1; i <= 11; i++) {
      if (pal[i]) {
        card.style.setProperty('--t' + i, pal[i][0]);
        card.style.setProperty('--c' + i, pal[i][1]);
      }
    }
    if (pal.super) {
      card.style.setProperty('--ts', pal.super[0]);
      card.style.setProperty('--cs', pal.super[1]);
    }
  }

  function customFace(exp) {
    const s = state();
    if ((s.aetherUpgrades.palette || 0) < 5) return null;
    if (s.settings.theme !== 'custom') return null;
    const images = s.settings.tileImages || [];
    for (let i = 0; i < images.length; i++) {
      const item = images[i];
      if (!item) continue;
      if (typeof item === 'string') {
        if ((exp % images.length) === i) return { src: item, pixel: false };
      } else if (item.exp === exp && item.src) return item;
    }
    return null;
  }

  function tileClass(board, tile) {
    const exp = tile.exp;
    let cls = 'tile e' + Math.min(exp, 11);
    if (exp >= 12) cls += ' super';
    if (tile.golden) cls += ' golden';
    return cls;
  }

  function paintTile(el, board, tile, flags) {
    const text = F().formatTile(tile.exp, state().settings.notation);
    el.style.setProperty('--r', tile.r);
    el.style.setProperty('--c', tile.c);
    const pick = state().toolPick;
    const marked = pick && pick.first === tile.id;
    const face = customFace(tile.exp);
    const sig = tile.exp + '|' + (tile.golden ? 1 : 0) + '|' + text + '|' + state().settings.theme + '|' + (marked ? 1 : 0) + '|' + (face ? face.src.length : 0);
    if (el.dataset.sig === sig && !(flags && (flags.pop || flags.spawn))) return;
    el.dataset.sig = sig;
    el.className = tileClass(board, tile) + (marked ? ' marked' : '');
    el.dataset.d = String(Math.min(8, text.length));
    el.replaceChildren();
    const label = h('span', 'label', text);
    el.appendChild(label);
    if (face) {
      el.classList.add('custom-face');
      if (face.pixel) el.classList.add('pixel-face');
      el.style.backgroundImage = 'url(' + face.src + ')';
    } else el.style.backgroundImage = '';
    if (flags && flags.pop) el.classList.add('pop');
    if ((flags && flags.spawn) || tile.fresh) el.classList.add('spawn');
    if (tile.fresh) delete tile.fresh;
  }

  function reconcile(board, opts) {
    opts = opts || {};
    if (board.collapsed) return;
    const grid = gridEl(board.id);
    if (!grid) return;
    if (Number(grid.dataset.n) !== board.size) buildCells(grid, board.size);
    const layer = grid.querySelector('.tile-layer');
    const existing = new Map();
    Array.from(layer.children).forEach(function (el) { existing.set(el.dataset.id, el); });
    const keep = new Set();
    const popping = opts.popping || new Set();
    const spawning = opts.spawning || new Set();
    board.tiles.forEach(function (tile) {
      const id = String(tile.id);
      keep.add(id);
      let el = existing.get(id);
      const isNew = !el;
      if (!el) {
        el = h('div', 'tile');
        el.dataset.id = id;
        el.style.setProperty('--r', tile.r);
        el.style.setProperty('--c', tile.c);
        layer.appendChild(el);
      }
      paintTile(el, board, tile, { pop: popping.has(id), spawn: isNew && spawning.has(id) });
    });
    existing.forEach(function (el, id) {
      if (keep.has(id)) return;
      if (reduced()) el.remove();
      else {
        el.classList.add('despawn');
        setTimeout(function () { el.remove(); }, 140);
      }
    });
  }

  function syncTiles() {
    state().boards.forEach(function (board) {
      if (!board.collapsed && !animating.has(board.id)) reconcile(board);
    });
  }

  function flush(id) {
    const grid = gridEl(id);
    const board = E().findBoard(state(), id);
    if (!grid || !board) return;
    grid.dataset.token = 'x';
    animating.delete(id);
    grid.classList.add('no-trans');
    reconcile(board);
    void grid.offsetWidth;
    grid.classList.remove('no-trans');
  }

  function nudge(id) {
    const card = cardEl(id);
    if (!card || reduced()) return;
    card.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 160 });
  }

  function burst(grid, r, c) {
    if (reduced() || !state().settings.particles || !field) return;
    const layer = grid.querySelector('.tile-layer');
    const rect = layer.getBoundingClientRect();
    const n = Number(grid.dataset.n);
    const gap = 8;
    const tile = (rect.width - (n - 1) * gap) / n;
    field.burst(rect.left + c * (tile + gap) + tile / 2, rect.top + r * (tile + gap) + tile / 2, ['#8a6232', '#edc22e', '#24180f'], 4);
  }

  function play(report) {
    if (reduced()) { syncTiles(); return; }
    const groups = new Map();
    (report.packets || []).forEach(function (p) {
      let g = groups.get(p.boardId);
      if (!g) { g = { boardId: p.boardId, events: [], salvaged: [], spawn: null }; groups.set(p.boardId, g); }
      if (p.events) g.events = g.events.concat(p.events);
      if (p.salvaged) g.salvaged = g.salvaged.concat(p.salvaged);
      if (p.spawn) g.spawn = p.spawn;
    });
    groups.forEach(function (g) {
      const board = E().findBoard(state(), g.boardId);
      const grid = gridEl(g.boardId);
      if (!board || !grid || board.collapsed) return;
      const moves = (g.events || []).filter(function (ev) { return ev.kind === 'slide' || ev.kind === 'merge'; });
      if (!moves.length) {
        const spawning = new Set();
        if (g.spawn) spawning.add(String(g.spawn.id));
        reconcile(board, { spawning: spawning });
        return;
      }
      const token = String(Math.random());
      grid.dataset.token = token;
      animating.add(board.id);
      const layer = grid.querySelector('.tile-layer');
      moves.forEach(function (ev) {
        const el = layer.querySelector('[data-id="' + ev.id + '"]');
        if (el) { el.style.setProperty('--r', ev.toR); el.style.setProperty('--c', ev.toC); }
        if (ev.kind === 'merge') {
          const ghost = layer.querySelector('[data-id="' + ev.absorbedId + '"]');
          if (ghost) { ghost.style.setProperty('--r', ev.toR); ghost.style.setProperty('--c', ev.toC); }
        }
      });
      setTimeout(function () {
        if (grid.dataset.token !== token) return;
        animating.delete(board.id);
        const popping = new Set();
        (g.events || []).forEach(function (ev) {
          if (ev.kind === 'merge') { popping.add(String(ev.id)); burst(grid, ev.toR, ev.toC); }
        });
        const spawning = new Set();
        if (g.spawn) spawning.add(String(g.spawn.id));
        reconcile(board, { popping: popping, spawning: spawning });
      }, 110);
    });
  }

  function fitAll() {
    els.boards.querySelectorAll('.grid').forEach(function (grid) {
      const layer = grid.querySelector('.tile-layer');
      const w = layer.clientWidth || 0;
      const n = Number(grid.dataset.n) || 4;
      const gap = 8;
      grid.style.setProperty('--tile', Math.max(12, (w - (n - 1) * gap) / n) + 'px');
    });
  }

  function paintBoards() {
    const s = state();
    const champ = E().championIndex(s);
    s.boards.forEach(function (board) {
      const card = cardEl(board.id);
      if (!card) return;
      card.classList.toggle('selected', board.id === s.focused);
      card.classList.toggle('collapsed', !!board.collapsed);
      card.classList.toggle('champion', board.index === champ);
      const chev = card.querySelector('.chev');
      if (chev) chev.textContent = board.collapsed ? '+' : '–';
      const info = E().boardIncome(s, board);
      const best = card.querySelector('[data-role="best"]');
      const inc = card.querySelector('[data-role="inc"]');
      const stamp = card.querySelector('[data-role="stamp"]');
      if (best) best.textContent = F().formatTile(board.highestExp || 1, s.settings.notation);
      if (inc) inc.textContent = '+' + money(info.perSecond) + '/s';
      if (stamp) stamp.textContent = board.id === s.focused ? 'SELECTED' : (board.index === champ ? 'CROWN' : '');
      card.querySelectorAll('[data-mode]').forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.dataset.mode === board.mode ? 'true' : 'false');
        btn.classList.toggle('locked', btn.dataset.mode === 'auto' && (board.upgrades.auto || 0) < 1);
      });
      paintTools(card, board, s);
      const heat = card.querySelector('[data-role="heat"]');
      if (heat) {
        heat.innerHTML = '';
        heat.appendChild(h('b', '', 'Heat ' + (board.heat || 0) + '/' + B().heatCap(board)));
        const cap = B().heatCap(board);
        for (let i = 0; i < cap; i++) {
          const pip = h('i');
          if (i < (board.heat || 0)) pip.className = 'on';
          heat.appendChild(pip);
        }
        const bonus = h('span', 'sub', 'Merge share ' + F().formatPct(B().kilnShare(s)) + ' of the other boards');
        bonus.dataset.role = 'kiln-bonus';
        heat.appendChild(bonus);
      }
    });
  }

  function toolLabel(s, key) {
    const status = E().toolStatus(s, key);
    if (!status) return '';
    if (status.charges > 0) return '1';
    return '0 · ' + F().formatDuration(status.left);
  }

  function paintTools(card, board, s) {
    const row = card.querySelector('[data-role="tools"]');
    if (!row) return;
    const ups = s.aetherUpgrades || {};
    const want = [];
    if (ups.undo) want.push(['undo', 'Undo']);
    if (ups.swap) want.push(['swap', 'Swap']);
    if (ups.erase) want.push(['erase', 'Erase']);
    const sig = want.map(function (pair) { return pair[0]; }).join(',');
    if (row.dataset.sig !== sig) {
      row.dataset.sig = sig;
      row.innerHTML = '';
      want.forEach(function (pair) {
        const btn = h('button', 'tool');
        btn.type = 'button';
        btn.dataset.tool = pair[0];
        btn.appendChild(iconEl(pair[0] === 'erase' ? 'del' : pair[0]));
        btn.appendChild(h('span', '', pair[1]));
        btn.appendChild(h('em', '', ''));
        row.appendChild(btn);
      });
    }
    const pick = s.toolPick;
    row.querySelectorAll('[data-tool]').forEach(function (btn) {
      const key = btn.dataset.tool;
      const status = E().toolStatus(s, key);
      const armed = pick && pick.kind === key && pick.boardId === board.id;
      btn.querySelector('em').textContent = toolLabel(s, key);
      const resting = status && status.charges < 1;
      const noHist = key === 'undo' && !board.moveHist;
      btn.disabled = !armed && (resting || noHist);
      btn.setAttribute('aria-pressed', armed ? 'true' : 'false');
    });
    const chips = card.querySelector('[data-role="values"]');
    if (!chips) return;
    const erasing = pick && pick.kind === 'erase' && pick.boardId === board.id;
    chips.hidden = !erasing;
    if (!erasing) return;
    const seen = {};
    const exps = [];
    board.tiles.forEach(function (t) {
      if (!seen[t.exp]) { seen[t.exp] = 1; exps.push(t.exp); }
    });
    exps.sort(function (a, b) { return a - b; });
    const csig = exps.join(',');
    if (chips.dataset.sig === csig) return;
    chips.dataset.sig = csig;
    chips.innerHTML = '';
    exps.forEach(function (exp) {
      const b = h('button', 'chip', F().formatTile(exp));
      b.type = 'button';
      b.dataset.exp = String(exp);
      chips.appendChild(b);
    });
  }

  function focused() { return E().focusedBoard(state()); }

  function paintSide() {
    const s = state();
    const board = focused();
    const side = els.side;
    const sig = (board ? board.id + ':' + JSON.stringify(board.upgrades) + ':' + board.size : '') + '|' + tab + '|' + JSON.stringify(s.global) + '|' + s.boards.length + '|' + s.aetherUpgrades.bulk;
    if (side.dataset.sig === sig && side.childElementCount) {
      paintAfford();
      return;
    }
    side.dataset.sig = sig;
    side.innerHTML = '';
    const panel = h('div', 'panel');
    const tabs = h('div', 'tabs');
    ['board', 'forge'].forEach(function (name) {
      const b = h('button', '', name === 'board' ? 'This board' : 'Forge');
      b.type = 'button';
      b.setAttribute('aria-pressed', tab === name ? 'true' : 'false');
      b.addEventListener('click', function () { tab = name; side.dataset.sig = ''; paintSide(); });
      tabs.appendChild(b);
    });
    panel.appendChild(tabs);
    if (tab === 'forge') paintGlobals(panel, s);
    else paintBoardUps(panel, s, board);
    side.appendChild(panel);
  }

  function paintBoardUps(panel, s, board) {
    if (!board) return;
    const def = B().def(board.index);
    panel.appendChild(h('h2', '', def.name));
    panel.appendChild(h('p', 'sub', def.blurb));
    const odds = h('p', 'sub', 'Spawn odds: ' + B().spawnOddsText(board, s, function (exp) { return F().formatTile(exp, s.settings.notation); }));
    odds.dataset.role = 'spawn-odds';
    panel.appendChild(odds);
    const list = board.index === 0 ? B().MANUAL_UPS : B().AUTO_UPS;
    list.forEach(function (up) {
      if (up.key === 'size' && B().sizeCap(board.index) <= 0) return;
      panel.appendChild(upgradeRow(up.key, up.name, board));
    });
  }

  function upgradeRow(key, name, board) {
    const row = h('div', 'upgrade');
    const buy = h('button', 'buy');
    buy.type = 'button';
    buy.dataset.tip = 'up:' + key;
    buy.dataset.key = key;
    const spec = (board.index === 0 ? B().MANUAL_UPS : B().AUTO_UPS).filter(function (u) { return u.key === key; })[0];
    if (spec) buy.appendChild(iconEl(spec.icon));
    buy.appendChild(h('span', 'up-name'));
    buy.appendChild(h('span', 'up-now'));
    buy.appendChild(h('span', 'up-cost'));
    row.appendChild(buy);
    const ups = state().aetherUpgrades;
    [[10, 'bulk10', '10'], [50, 'bulk50', '50'], [100, 'bulk100', '100'], ['max', 'bulkMax', 'Max']].forEach(function (spec) {
      if (key !== 'spawn' && key !== 'slide') return;
      if (!ups[spec[1]]) return;
      const max = h('button', 'max', spec[2]);
      max.type = 'button';
      max.addEventListener('click', function () { api.buy(board.id, key, spec[0]); });
      row.appendChild(max);
    });
    buy.addEventListener('click', function () { api.buy(board.id, key, 1); });
    fillUpgrade(buy, key, board);
    return row;
  }

  function fillUpgrade(buy, key, board) {
    const s = state();
    const level = board.upgrades[key] || 0;
    const price = B().upgradeCost(key, level, board.index, s);
    const name = buy.querySelector('.up-name');
    name.textContent = '';
    name.appendChild(document.createTextNode(labelFor(key, board) + ' '));
    const cap = (function () {
      const list = B().MANUAL_UPS.concat(B().AUTO_UPS);
      const found = list.filter(function (u) { return u.key === key; })[0];
      return found && found.max ? found.max : null;
    })();
    name.appendChild(h('em', '', price == null ? 'MAX' : ('Lv ' + level + (cap ? '/' + cap : ''))));
    buy.querySelector('.up-now').textContent = effectLine(key, board, s);
    const cost = buy.querySelector('.up-cost');
    const afford = price != null && s.flux >= price;
    buy.disabled = price == null || !afford;
    buy.classList.toggle('afford', afford);
    cost.textContent = price == null ? 'Maxed' : money(price);
    if (s.global && s.global.estimator && !afford && price != null && E().totalIncome(s) > 0) {
      const eta = (price - s.flux) / E().totalIncome(s);
      if (eta < 3600) cost.textContent += ' · ' + F().formatDuration(eta);
    }
  }

  function labelFor(key, board) {
    const list = board && board.index === 0 ? B().MANUAL_UPS : B().AUTO_UPS;
    const found = list.filter(function (u) { return u.key === key; })[0];
    return found ? found.name : key;
  }

  function effectLine(key, board, s) {
    const level = board.upgrades[key] || 0;
    if (key === 'spawn') return 'Every ' + F().formatSeconds(B().spawnInterval(level, board.index, s));
    if (key === 'slide') return 'Every ' + F().formatSeconds(B().slideInterval(level, board.index, s));
    if (key === 'smart') return B().smartText(level);
    if (key === 'size') return board.size + '×' + board.size;
    if (key === 'golden') return F().formatPct(B().goldenChance(level, board.index)) + ' golden';
    if (key === 'auto') return B().smartText(level);
    if (key === 'stoke') return 'Charges ' + (board.charges || 0) + '/' + level;
    if (key === 'hands') return 'Burst ×' + (1 + 0.5 * level).toFixed(1);
    if (key === 'bellows') return 'Heat cap ' + B().heatCap(board);
    if (key === 'keen') return '+' + (6 * level) + '% chance of ' + F().formatTile(B().spawnFloor(board) + 1, s.settings.notation);
    if (key === 'evolve') return B().spawnOddsText(board, s, function (exp) { return F().formatTile(exp, s.settings.notation); });
    return '';
  }

  function paintGlobals(panel, s) {
    panel.appendChild(h('h2', '', 'This run'));
    panel.appendChild(h('p', 'sub', 'Dashed rows are one-time. Solid rows repeat. Others stay hidden until you can nearly afford them.'));
    const next = s.boards.length;
    if (next < B().BOARD_CAP) {
      const price = B().unlockCost(next, s.aetherUpgrades.charter || 0);
      const nd = B().def(next);
      const btn = h('button', 'wide once');
      btn.type = 'button';
      btn.appendChild(iconEl(nd.icon));
      btn.appendChild(h('strong', '', 'Restore ' + nd.name));
      btn.appendChild(h('span', '', money(price)));
      btn.disabled = s.flux < price;
      btn.dataset.price = String(price);
      btn.classList.toggle('afford', s.flux >= price);
      btn.addEventListener('click', function () { api.unlock(); });
      panel.appendChild(btn);
    }
    if (s.aetherUpgrades.buyAll) {
      const all = h('button', 'wide', 'Buy all affordable globals');
      all.type = 'button';
      all.addEventListener('click', function () { api.buyAllGlobals(); });
      panel.appendChild(all);
    }
    B().GLOBAL_UPS.forEach(function (up) {
      if (!B().globalVisible(s, up)) return;
      const level = up.pay === 'keystones' ? ((s.keystoneUps && s.keystoneUps[up.key]) || 0) : (s.global[up.key] || 0);
      const price = B().globalCost(up.key, level);
      const btn = h('button', 'wide' + (up.once ? ' once' : ''));
      btn.type = 'button';
      btn.dataset.tip = 'g:' + up.key;
      btn.appendChild(iconEl(up.icon));
      btn.appendChild(h('strong', '', up.name + (up.once ? '' : '  ' + level + (up.max ? '/' + up.max : ''))));
      const unit = up.pay === 'keystones' ? B().KEYSTONE_NAME : 'Flux';
      btn.appendChild(h('span', '', named(up.blurb) + (price == null ? ' Owned.' : ' ' + money(price) + ' ' + unit)));
      const can = price != null && (up.pay === 'keystones' ? (s.keystones || 0) >= price : s.flux >= price);
      btn.disabled = !can;
      if (price != null && up.pay !== 'keystones') btn.dataset.price = String(price);
      btn.classList.toggle('afford', can);
      btn.addEventListener('click', function () { api.buyGlobal(up.key); });
      panel.appendChild(btn);
    });
  }

  function paintAfford() {
    const s = state();
    const board = focused();
    if (tab === 'board' && board) {
      els.side.querySelectorAll('.buy').forEach(function (buy) {
        fillUpgrade(buy, buy.dataset.key, board);
      });
    }
    els.side.querySelectorAll('.wide[data-price]').forEach(function (btn) {
      const price = Number(btn.dataset.price);
      const afford = s.flux >= price;
      btn.disabled = !afford;
      btn.classList.toggle('afford', afford);
    });
  }

  function prestigeLevelLabel(up, level) {
    const cap = up.max != null ? up.max : (up.once ? 1 : null);
    if (cap == null) return String(level);
    return level + '/' + cap;
  }

  function paintKeepPicker(rootEl, s) {
    const keepN = Math.min(3, s.aetherUpgrades.keep || 0);
    rootEl.appendChild(h('h3', '', 'Keep a Global'));
    if (!keepN) {
      rootEl.appendChild(h('p', '', 'Buy Keep a Global to carry owned run upgrades through prestige. Each level lets you keep one more, up to 3.'));
      return;
    }
    rootEl.appendChild(h('p', '', 'Choose up to ' + keepN + ' global upgrade' + (keepN === 1 ? '' : 's') + ' owned this run. The choice stays until you change it, including after prestige.'));
    const owned = E().ownedKeepableGlobals(s);
    const picks = (s.keepKeys || []).slice(0, keepN);
    const wrap = h('div', 'keep-picks');
    wrap.id = 'keep-picks';
    for (let slot = 0; slot < keepN; slot++) {
      const lab = h('label', '', 'Kept global ' + (slot + 1));
      const sel = h('select');
      sel.dataset.slot = String(slot);
      const none = h('option', '', 'None');
      none.value = '';
      sel.appendChild(none);
      owned.forEach(function (up) {
        const opt = h('option', '', up.name + ((s.global[up.key] || 0) > 1 ? ' (' + s.global[up.key] + ')' : ''));
        opt.value = up.key;
        sel.appendChild(opt);
      });
      sel.value = picks[slot] || '';
      sel.addEventListener('change', function () {
        const next = [];
        wrap.querySelectorAll('select').forEach(function (box) {
          if (box.value) next.push(box.value);
        });
        api.setKeepKeys(next);
        paintPrestigePage();
      });
      lab.appendChild(sel);
      wrap.appendChild(lab);
    }
    rootEl.appendChild(wrap);
    if (!owned.length) rootEl.appendChild(h('p', 'sub', 'No global upgrades are owned this run yet.'));
  }

  function paintPrestigePage() {
    const s = state();
    const info = E().aetherBreakdown(s);
    const rootEl = els.prestige;
    rootEl.innerHTML = '';
    const head = h('div', 'page-head');
    head.appendChild(h('h2', '', 'Prestige'));
    const back = h('button', 'primary', 'Return to Forge');
    back.type = 'button';
    back.addEventListener('click', showForge);
    head.appendChild(back);
    rootEl.appendChild(head);
    rootEl.appendChild(h('p', '', 'Aether on hand ' + money(s.aether) + '. Claimed ' + money(s.totalAether) + '. Prestiges ' + (s.prestiges || 0) + '.'));
    if ((s.prestiges || 0) > 0) rootEl.appendChild(h('p', '', GF.lore.coldLine(s)));
    paintRemnants(rootEl, s);
    if (E().keystonesUnlocked(s)) {
      rootEl.appendChild(h('p', '', B().KEYSTONE_NAME + ' ' + money(s.keystones || 0) + '. They stay after prestige.'));
    }
    rootEl.appendChild(h('p', '', 'Aether = floor((lifetime Flux / ' + F().formatNumber(B().AETHER_DIV) + ') ^ 1/3) minus Aether already claimed. Lifetime Flux is ' + money(s.totalFlux) + '.'));
    const gain = h('div', 'offline-num', info.total > 0 ? '+' + info.total + ' Aether' : '0 Aether ready');
    rootEl.appendChild(gain);
    rootEl.appendChild(h('p', '', info.total > 0
      ? 'Prestiging resets Flux, every line, and this run’s upgrades. Aether upgrades, themes, lifetime Flux, Remnants, and ' + B().KEYSTONE_NAME + ' stay.'
      : 'Next Aether at ' + money(info.nextAt) + ' lifetime Flux.'));
    paintKeepPicker(rootEl, s);
    const go = h('button', 'primary', info.total > 0 ? 'Prestige for ' + info.total : 'Not enough lifetime Flux');
    go.type = 'button';
    go.disabled = info.total <= 0;
    go.addEventListener('click', function () {
      const paid = api.prestige();
      if (paid) { toast('+' + paid.total + ' Aether'); paintPrestigePage(); }
    });
    rootEl.appendChild(go);
    rootEl.appendChild(h('h3', '', 'Permanent upgrades'));
    const grid = h('div', 'grid-ups');
    B().AETHER_UPS.forEach(function (up) {
      const level = s.aetherUpgrades[up.key] || 0;
      const price = B().aetherCost(up.key, level);
      const btn = h('button', 'wide');
      btn.type = 'button';
      btn.appendChild(h('strong', '', up.name + '  ' + prestigeLevelLabel(up, level)));
      btn.appendChild(h('span', '', up.blurb));
      const cost = h('span', '', price == null ? 'Owned' : price + ' Aether');
      btn.appendChild(cost);
      btn.disabled = price == null || s.aether < price;
      btn.classList.toggle('afford', price != null && s.aether >= price);
      btn.addEventListener('click', function () { api.buyAether(up.key); paintPrestigePage(); });
      grid.appendChild(btn);
    });
    rootEl.appendChild(grid);
    rootEl.appendChild(h('h3', '', 'Themes'));
    const sw = h('div', 'swatches');
    B().themesUnlocked(s.aetherUpgrades.palette || 0).forEach(function (theme) {
      const b = h('button', 'swatch', theme.name);
      b.type = 'button';
      b.setAttribute('aria-pressed', s.settings.theme === theme.id ? 'true' : 'false');
      b.addEventListener('click', function () { api.setSetting('theme', theme.id); paintPrestigePage(); });
      sw.appendChild(b);
    });
    rootEl.appendChild(sw);
    if ((s.aetherUpgrades.palette || 0) >= 5) paintTileUpload(rootEl, function () { paintPrestigePage(); });
  }

  function tileImageSize() {
    let minSize = 8;
    state().boards.forEach(function (board) {
      if (board.size < minSize) minSize = board.size;
    });
    if (minSize <= 4) return 128;
    if (minSize <= 6) return 96;
    return 64;
  }

  function looksLikePixelArt(img) {
    if (img.width <= 64 && img.height <= 64) return true;
    const canvas = document.createElement('canvas');
    const w = Math.min(32, img.width);
    const h = Math.min(32, img.height);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const seen = {};
    let unique = 0;
    for (let i = 0; i < data.length; i += 16) {
      const key = data[i] + ',' + data[i + 1] + ',' + data[i + 2];
      if (!seen[key]) {
        seen[key] = 1;
        unique += 1;
        if (unique > 40) return false;
      }
    }
    return true;
  }

  function drawCover(ctx, img, size, pixel) {
    const scale = Math.max(size / img.width, size / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.imageSmoothingEnabled = !pixel;
    if (!pixel) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  }

  function renderTileImage(img, size, pixel) {
    let source = img;
    if (!pixel && (img.width > size * 2 || img.height > size * 2)) {
      let w = img.width;
      let h = img.height;
      let current = img;
      while (w > size * 2 || h > size * 2) {
        w = Math.max(size, Math.round(w / 2));
        h = Math.max(size, Math.round(h / 2));
        const step = document.createElement('canvas');
        step.width = w;
        step.height = h;
        const sctx = step.getContext('2d');
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(current, 0, 0, w, h);
        current = step;
      }
      source = current;
    }
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    drawCover(canvas.getContext('2d'), source, size, pixel);
    return canvas.toDataURL(pixel ? 'image/png' : 'image/jpeg', 0.88);
  }

  function paintTileUpload(host, refresh) {
    const s = state();
    const box = h('div', 'tile-upload');
    box.appendChild(h('h3', '', 'Custom tile images'));
    box.appendChild(h('p', '', 'Choose the tile number this image replaces, then pick a file. Images stay in this browser’s save.'));
    const row = h('div', 'tile-upload-row');
    const pick = h('select');
    pick.id = 'tile-image-exp';
    for (let exp = 1; exp <= 16; exp++) {
      const opt = h('option', '', F().formatTile(exp, s.settings.notation));
      opt.value = String(exp);
      pick.appendChild(opt);
    }
    const file = h('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.id = 'tile-image-file';
    const status = h('p', 'sub', (s.settings.tileImages && s.settings.tileImages.length) ? (s.settings.tileImages.length + ' image' + (s.settings.tileImages.length === 1 ? '' : 's') + ' saved.') : 'No image selected.');
    file.addEventListener('change', function () {
      const chosen = file.files && file.files[0];
      if (!chosen) {
        status.textContent = 'No image selected.';
        return;
      }
      status.textContent = 'Reading ' + chosen.name + '…';
      const reader = new FileReader();
      reader.onload = function () {
        const img = new Image();
        img.onload = function () {
          const pixel = looksLikePixelArt(img);
          const url = renderTileImage(img, tileImageSize(), pixel);
          const ok = api.addTileImage(url, Number(pick.value), pixel);
          status.textContent = ok ? ('Saved for tile ' + F().formatTile(Number(pick.value), s.settings.notation) + '.') : 'Could not save that image.';
          refresh();
        };
        img.onerror = function () { status.textContent = 'Could not read that image.'; };
        img.src = reader.result;
      };
      reader.onerror = function () { status.textContent = 'Could not read that file.'; };
      reader.readAsDataURL(chosen);
    });
    row.appendChild(pick);
    row.appendChild(file);
    box.appendChild(row);
    box.appendChild(status);
    (s.settings.tileImages || []).forEach(function (item, index) {
      if (!item || typeof item === 'string') return;
      const line = h('div', 'tile-upload-row');
      const thumb = h('img');
      thumb.src = item.src;
      thumb.alt = '';
      if (item.pixel) thumb.className = 'pixel-face';
      const sel = h('select');
      for (let exp = 1; exp <= 16; exp++) {
        const opt = h('option', '', F().formatTile(exp, s.settings.notation));
        opt.value = String(exp);
        if (item.exp === exp) opt.selected = true;
        sel.appendChild(opt);
      }
      sel.addEventListener('change', function () {
        api.setTileImageExp(index, Number(sel.value));
        refresh();
      });
      const del = h('button', '', 'Remove');
      del.type = 'button';
      del.addEventListener('click', function () {
        api.removeTileImage(index);
        refresh();
      });
      line.appendChild(thumb);
      line.appendChild(sel);
      line.appendChild(del);
      box.appendChild(line);
    });
    host.appendChild(box);
  }

  function paintStatsPage() {
    const s = state();
    const report = E().incomeReport(s);
    const rootEl = els.stats;
    rootEl.innerHTML = '';
    const head = h('div', 'page-head');
    head.appendChild(h('h2', '', 'Stats'));
    const back = h('button', 'primary', 'Return to Forge');
    back.type = 'button';
    back.addEventListener('click', showForge);
    head.appendChild(back);
    rootEl.appendChild(head);
    const rows = [
      ['Flux / sec', '+' + money(report.perSecond) + '/s'],
      ['Hand kiln own', '+' + money(report.own0) + '/s'],
      ['Automated lines', '+' + money(report.auto) + '/s'],
      ['Tithe to hand kiln', '+' + money(report.tithe) + '/s (' + F().formatPct(report.titheRate) + ')'],
      ['This run', money(s.runFlux)],
      ['Lifetime Flux', money(s.totalFlux)],
      ['Aether held / claimed', money(s.aether) + ' / ' + money(s.totalAether)],
      ['Prestiges', String(s.prestiges)],
      ['Best tile ever', F().formatTile(s.stats.highestExpEver || 1, s.settings.notation)],
      ['Best this run', F().formatTile(s.runHighest || 1, s.settings.notation)],
      ['Time played', F().formatDuration(s.timePlayed)],
      ['Merges', F().formatCount(s.stats.totalMerges)],
      ['Hands-on slides', F().formatCount(s.stats.manualMoves)],
      ['Golden tiles', F().formatCount(s.stats.goldensSpawned)],
      ['Soft-locks', F().formatCount(s.stats.softLocks)],
      ['Hot ingots hit / missed', s.stats.goldenClicked + ' / ' + s.stats.goldenMissed],
      ['Offline speed', F().formatPct(B().offlineEff(s))],
      ['Offline cap', F().formatDuration(B().offlineCap(s))],
      ['Next ingot', state().goldenWindow > 0 ? 'Falling' : F().formatDuration(Math.max(0, s.goldenGap - s.goldenAcc))]
    ];
    const table = h('table', 'stat-table');
    rows.forEach(function (pair) {
      const tr = h('tr');
      tr.appendChild(h('td', '', pair[0]));
      tr.appendChild(h('td', '', pair[1]));
      table.appendChild(tr);
    });
    rootEl.appendChild(table);
    rootEl.appendChild(h('h3', '', 'Boards'));
    const boards = h('table', 'stat-table');
    const hr = h('tr');
    ['Board', 'Best', 'Flux/s'].forEach(function (name) { hr.appendChild(h('th', '', name)); });
    boards.appendChild(hr);
    report.parts.forEach(function (part) {
      const tr = h('tr');
      tr.appendChild(h('td', '', part.name));
      const b = s.boards.filter(function (x) { return x.index === part.index; })[0];
      tr.appendChild(h('td', '', F().formatTile(b.highestExp || 1, s.settings.notation)));
      tr.appendChild(h('td', '', '+' + money(part.index === 0 ? part.perSecond + report.tithe : part.perSecond) + '/s'));
      boards.appendChild(tr);
    });
    rootEl.appendChild(boards);
    rootEl.appendChild(h('p', 'sub', 'Flux/s = (tile sum + highest × exponent × coefficient) × board scale × heat × golden × permanent multipliers. The hand kiln also receives the tithe.'));
  }

  function refresh() {
    if (page !== 'forge') {
      paintHud();
      return;
    }
    const s = state();
    if (boardSig(s) !== lastBoardSig) rebuildBoards();
    paintBoards();
    paintSide();
    paintHud();
  }

  function paintIngot(s) {
    if (!(s.goldenWindow > 0)) {
      els.ingot.hidden = true;
      return;
    }
    const fall = Math.max(1, s.goldenFall || B().bannerSeconds(s));
    const progress = Math.max(0, Math.min(1, 1 - (s.goldenWindow / fall)));
    const size = 56;
    const x = (s.goldenX == null ? 0.5 : s.goldenX) * Math.max(0, window.innerWidth - size);
    const y = -size + progress * (window.innerHeight + size);
    els.ingot.hidden = false;
    els.ingot.classList.toggle('snap', !!(s.perfLow || reduced()));
    els.ingot.style.left = Math.round(x) + 'px';
    els.ingot.style.top = Math.round(y) + 'px';
  }

  function paintHud() {
    const s = state();
    const info = E().aetherBreakdown(s);
    els.flux.textContent = money(s.flux);
    els.rate.textContent = '+' + money(E().totalIncome(s)) + '/s';
    const unlocked = E().keystonesUnlocked(s);
    els.keystones.hidden = !unlocked;
    if (unlocked) {
      els.keystones.replaceChildren(
        iconEl('lump'),
        document.createTextNode(String(s.keystones || 0))
      );
    } else els.keystones.replaceChildren();
    const meter = document.getElementById('meter');
    if (meter) {
      meter.hidden = false;
      const prev = (s.totalAether || 0) > 0 ? B().fluxForAether(s.totalAether || 0) : 0;
      const span = Math.max(1, info.nextAt - prev);
      const pct = info.total > 0 ? 100 : Math.max(0, Math.min(100, ((s.totalFlux - prev) / span) * 100));
      document.getElementById('meter-bar').style.width = pct + '%';
    }
    els.prestigeBtn.hidden = info.total <= 0;
    els.prestigeBtn.textContent = 'Prestige';
    if (els.monologue) {
      let thought = (s.lore && s.lore.thought) || 'The ash is still warm.';
      if (thought.length > 42) thought = 'The ash is still warm.';
      els.monologue.textContent = thought;
    }
    document.body.dataset.theme = s.settings.theme || 'classic';
    document.body.classList.toggle('reduce-motion', reduced());
    document.body.classList.toggle('snap', !!s.perfLow);
    paintIngot(s);
  }

  function frame(dt) {
    if (field && state().settings.particles && !reduced()) field.tick(dt);
    else if (field) field.clear();
    paintHud();
    if (page === 'forge') {
      paintBoards();
      paintAfford();
    }
  }

  function onBoardClick(e) {
    const card = e.target.closest('.board');
    if (!card) return;
    const id = Number(card.dataset.id);
    const toolBtn = e.target.closest('[data-tool]');
    if (toolBtn) { api.useTool(id, toolBtn.dataset.tool); return; }
    const chip = e.target.closest('[data-exp]');
    if (chip) { api.eraseValue(id, Number(chip.dataset.exp)); return; }
    const tile = e.target.closest('.tile');
    if (tile && state().toolPick && state().toolPick.boardId === id) {
      api.pickTile(id, Number(tile.dataset.id));
      return;
    }
    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) { api.setMode(id, modeBtn.dataset.mode); return; }
    if (e.target.closest('.chev')) { api.toggleCollapse(id); return; }
    api.focus(id);
  }

  function onTouchStart(e) {
    const grid = e.target.closest('.grid');
    if (!grid || e.touches.length !== 1) return;
    grid._sx = e.touches[0].clientX;
    grid._sy = e.touches[0].clientY;
  }

  function onTouchEnd(e) {
    const grid = e.target.closest('.grid');
    if (!grid || grid._sx == null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - grid._sx;
    const dy = t.clientY - grid._sy;
    grid._sx = null;
    if (Math.hypot(dx, dy) < 28) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    api.manual(Number(grid.dataset.board), dir);
  }

  function showTip(anchor) {
    const key = anchor.dataset.tip;
    if (!key) return;
    tipAnchor = anchor;
    els.tip.replaceChildren(buildTip(key));
    els.tip.hidden = false;
    const rect = anchor.getBoundingClientRect();
    const w = els.tip.offsetWidth;
    const hgt = els.tip.offsetHeight;
    let left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8));
    let top = rect.bottom + 6;
    if (top + hgt > window.innerHeight) top = rect.top - hgt - 6;
    els.tip.style.left = left + 'px';
    els.tip.style.top = top + 'px';
  }

  function hideTip() { tipAnchor = null; els.tip.hidden = true; }
  function toggleTip(anchor) {
    if (tipAnchor === anchor && !els.tip.hidden) hideTip();
    else showTip(anchor);
  }

  function buildTip(key) {
    const s = state();
    const board = focused();
    const node = h('div');
    function row(a, b) {
      const line = h('div', 'tip-row');
      line.appendChild(h('span', '', a));
      line.appendChild(h('b', '', b));
      node.appendChild(line);
    }
    if (key.indexOf('up:') === 0 && board) {
      const id = key.slice(3);
      const list = B().MANUAL_UPS.concat(B().AUTO_UPS);
      const def = list.filter(function (u) { return u.key === id; })[0];
      const level = board.upgrades[id] || 0;
      const price = B().upgradeCost(id, level, board.index, s);
      node.appendChild(h('h3', '', def ? def.name : id));
      node.appendChild(h('p', '', def ? def.blurb : ''));
      row('Now', effectLine(id, board, s));
      const nextBoard = { index: board.index, size: board.size, upgrades: Object.assign({}, board.upgrades), heat: board.heat };
      nextBoard.upgrades[id] = level + 1;
      if (id === 'size') nextBoard.size += 1;
      row('Next', price == null ? 'Maxed' : effectLine(id, nextBoard, s));
      row('Cost', price == null ? '—' : money(price));
      if (board.index > 0) row('Board price', F().formatMult(B().boardCostScale(board.index)) + ' this line');
      addLoreLine(node, id);
      return node;
    }
    if (key.indexOf('g:') === 0) {
      const id = key.slice(2);
      const def = B().GLOBAL_UPS.filter(function (u) { return u.key === id; })[0];
      node.appendChild(h('h3', '', def.name));
      node.appendChild(h('p', '', def.blurb));
      const price = B().globalCost(id, s.global[id] || 0);
      row('Cost', price == null ? 'Owned' : money(price));
      addLoreLine(node, id);
      return node;
    }
    if (key.indexOf('a:') === 0) {
      const id = key.slice(2);
      const def = B().AETHER_UPS.filter(function (u) { return u.key === id; })[0];
      node.appendChild(h('h3', '', def.name));
      node.appendChild(h('p', '', def.blurb));
      const price = B().aetherCost(id, s.aetherUpgrades[id] || 0);
      row('Cost', price == null ? 'Owned' : price + ' Aether');
      addLoreLine(node, id);
      return node;
    }
    if (key === 'rate') {
      const report = E().incomeReport(s);
      node.appendChild(h('h3', '', 'Flux per second'));
      node.appendChild(h('p', '', 'Each board: (sum of tile faces, goldens multiplied, plus highest × exponent × coefficient) × scales. The hand kiln adds a cut of the automated lines.'));
      row('Hand kiln', money(report.own0) + '/s');
      row('Lines', money(report.auto) + '/s');
      row('Tithe', money(report.tithe) + '/s');
      row('Total', money(report.perSecond) + '/s');
      row('Achievements', '+' + achievementCount(s) + '% Flux');
      return node;
    }
    if (key === 'keystones') {
      node.appendChild(h('h3', '', B().KEYSTONE_NAME));
      node.appendChild(h('p', '', 'Persistent currency from filling a board. Not reset on prestige. Things bought with it stay.'));
      row('On hand', money(s.keystones || 0));
      row('Earned', money((s.stats && s.stats.keystonesEarned) || 0));
      return node;
    }
    if (key === 'prestige-meter') {
      const info = E().aetherBreakdown(s);
      node.appendChild(h('h3', '', 'Prestige progress'));
      node.appendChild(h('p', '', 'Lifetime Flux toward the next Aether. The Prestige button appears when a prestige is ready.'));
      row('Lifetime Flux', money(s.totalFlux));
      row('Next Aether at', money(info.nextAt));
      row('Ready', info.total > 0 ? '+' + info.total : 'Not yet');
      return node;
    }
    if (key.indexOf('board:') === 0) {
      const def = B().def(Number(key.slice(6)));
      node.appendChild(h('h3', '', def.name));
      node.appendChild(h('p', '', def.blurb));
      return node;
    }
    if (key.indexOf('mode:') === 0) {
      node.appendChild(h('h3', '', 'Auto'));
      node.appendChild(h('p', '', 'Level 1 of Auto rotates directions. Higher levels pick better slides. There is no separate Cycle button. The Hand Kiln never automates.'));
      return node;
    }
    node.appendChild(h('h3', '', '2048 Forge'));
    return node;
  }

  function openModal(node) {
    els.modal.replaceChildren(node);
    els.modalBack.hidden = false;
    const btn = els.modal.querySelector('button');
    if (btn) btn.focus();
  }
  function closeModal() { els.modalBack.hidden = true; els.modal.replaceChildren(); }

  function pageShell(title, painter) {
    page = title;
    els.forge.hidden = true;
    els.prestige.hidden = true;
    els.stats.hidden = true;
    let host = document.getElementById('extra-page');
    if (!host) {
      host = h('div', 'page');
      host.id = 'extra-page';
      els.app.appendChild(host);
    }
    host.hidden = false;
    host.innerHTML = '';
    const head = h('div', 'page-head');
    head.appendChild(h('h2', '', title));
    const back = h('button', 'primary', 'Return to Forge');
    back.type = 'button';
    back.addEventListener('click', function () { host.hidden = true; showForge(); });
    head.appendChild(back);
    host.appendChild(head);
    painter(host);
  }

  function achievementCount(s) {
    const owned = s.achievements || {};
    let n = 0;
    (GF.registry.achievements || []).forEach(function (a) { if (owned[a.id]) n += 1; });
    return n;
  }

  function showAchievements() {
    const s = state();
    if (E().grantAchievements) E().grantAchievements(s);
    pageShell('Achievements', function (host) {
      const n = achievementCount(s);
      const total = (GF.registry.achievements || []).length;
      host.appendChild(h('p', '', n + ' of ' + total + ' unlocked. Achievement bonus: +' + n + '% Flux. Each achievement gives +1% Flux, and the bonus stays after prestige.'));
      const grid = h('div', 'grid-ups');
      (GF.registry.achievements || []).forEach(function (a) {
        const owned = s.achievements && s.achievements[a.id];
        const card = h('div', 'wide' + (owned ? ' afford' : ''));
        card.appendChild(iconEl(a.icon));
        card.appendChild(h('strong', '', a.name));
        card.appendChild(h('span', '', named(a.desc) + ' +1% Flux.' + (owned ? ' Done.' : '')));
        grid.appendChild(card);
      });
      host.appendChild(grid);
    });
  }

  function addLoreLine(node, key) {
    const line = GF.lore && GF.lore.upgradeLine(key);
    if (!line) return;
    const p = h('p', 'lore-line', line);
    node.appendChild(p);
  }

  function paintRemnants(rootEl, s) {
    const list = (GF.registry.lore && GF.registry.lore.remnants) || [];
    const owned = list.filter(function (item) { return s.remnants && s.remnants[item.key]; });
    if (!owned.length) return;
    rootEl.appendChild(h('h3', '', 'Remnants'));
    owned.forEach(function (item) {
      const row = h('p', 'remnant');
      row.appendChild(iconEl(item.icon));
      row.appendChild(document.createTextNode(' ' + item.name + '. ' + item.blurb));
      rootEl.appendChild(row);
    });
  }

  function showThoughtLog() {
    const s = state();
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'Inner thoughts'));
    const log = (s.lore && s.lore.log) || [];
    if (!log.length) wrap.appendChild(h('p', '', 'Nothing written yet.'));
    log.slice().reverse().forEach(function (line) { wrap.appendChild(h('p', '', line)); });
    const done = h('button', 'primary', 'Close');
    done.type = 'button';
    done.addEventListener('click', closeModal);
    wrap.appendChild(h('div', 'actions')).appendChild(done);
    openModal(wrap);
  }

  function showGuild(index) {
    const def = B().def(index);
    const wrap = h('div');
    wrap.dataset.role = 'guild';
    wrap.appendChild(h('h2', '', def.name + ' restored'));
    wrap.appendChild(h('p', '', GF.lore.guildText(index) || def.blurb));
    const done = h('button', 'primary', 'Back to the forge');
    done.type = 'button';
    done.addEventListener('click', closeModal);
    wrap.appendChild(h('div', 'actions')).appendChild(done);
    openModal(wrap);
  }

  function showChronicle() {
    const s = state();
    if (GF.lore) GF.lore.ensure(s);
    pageShell('Chronicle', function (host) {
      host.appendChild(h('p', '', 'Found fragments are written out. Slots still empty have not been found.'));
      if ((s.prestiges || 0) > 0) host.appendChild(h('p', '', GF.lore.coldLine(s)));
      const list = (GF.registry.lore && GF.registry.lore.fragments) || [];
      list.forEach(function (frag) {
        const found = s.lore && s.lore.found && s.lore.found[frag.id];
        const card = h('div', 'fragment' + (found ? ' found' : ' empty'));
        card.dataset.fragment = frag.id;
        card.appendChild(h('strong', '', found ? frag.title : 'Empty slot'));
        card.appendChild(h('span', '', found ? frag.text : 'Not found yet.'));
        host.appendChild(card);
      });
      if (s.lore && (s.lore.endingSeen || (s.lore.found && s.lore.found.letters))) {
        const replay = h('button', 'primary', 'Replay the Singularity');
        replay.type = 'button';
        replay.addEventListener('click', function () { playEnding(true); });
        host.appendChild(replay);
      }
    });
  }

  function playPrestigeCinematic(snap, cold) {
    const old = document.getElementById('prestige-cine');
    if (old) old.remove();
    const cine = h('div', 'cine');
    cine.id = 'prestige-cine';
    cine.dataset.phase = 'upgrades';
    const skip = h('button', 'primary cine-skip', 'Skip');
    skip.type = 'button';
    const stage = h('div', 'cine-stage');
    const title = h('p', 'cine-title', 'The forge is going cold.');
    stage.appendChild(title);
    const ups = h('div', 'cine-ups');
    (snap.upgrades || []).slice(0, 18).forEach(function (name) {
      ups.appendChild(h('span', 'cine-up', name));
    });
    if (!ups.childElementCount) ups.appendChild(h('span', 'cine-up', 'This run’s upgrades'));
    stage.appendChild(ups);
    const boards = h('div', 'cine-boards');
    (snap.boards || [{ name: 'Hand Kiln', size: 4, tiles: [] }]).forEach(function (board) {
      const card = h('div', 'cine-board');
      card.appendChild(h('strong', '', board.name || 'Board'));
      const grid = h('div', 'cine-grid');
      const size = board.size || 4;
      grid.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
      const cells = [];
      for (let i = 0; i < size * size; i++) cells.push(null);
      (board.tiles || []).forEach(function (tile) {
        if (tile.r >= 0 && tile.c >= 0 && tile.r < size && tile.c < size) cells[tile.r * size + tile.c] = tile;
      });
      cells.forEach(function (tile) {
        const cell = h('i', 'cine-tile' + (tile ? ' filled' : ''));
        if (tile) cell.textContent = String(Math.pow(2, tile.exp));
        grid.appendChild(cell);
      });
      card.appendChild(grid);
      boards.appendChild(card);
    });
    stage.appendChild(boards);
    const burst = h('div', 'cine-burst');
    for (let i = 0; i < 28; i++) {
      const bit = h('b', 'cine-spark');
      const angle = (Math.PI * 2 * i) / 28;
      bit.style.setProperty('--dx', Math.round(Math.cos(angle) * (180 + (i % 5) * 36)) + 'px');
      bit.style.setProperty('--dy', Math.round(Math.sin(angle) * (140 + (i % 4) * 40)) + 'px');
      burst.appendChild(bit);
    }
    stage.appendChild(burst);
    const ash = h('div', 'cine-ash', 'Ash');
    stage.appendChild(ash);
    const kiln = h('div', 'cine-kiln', 'Hand Kiln');
    stage.appendChild(kiln);
    const coldLine = h('p', 'cine-cold', 'The forge has gone cold ' + cold + ' times.');
    stage.appendChild(coldLine);
    cine.appendChild(stage);
    cine.appendChild(skip);
    document.body.appendChild(cine);

    const short = reduced() || !!(state() && state().perfLow);
    const timers = [];
    function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function finish() {
      timers.forEach(function (id) { clearTimeout(id); });
      cine.remove();
    }
    skip.addEventListener('click', finish);

    const upNodes = ups.querySelectorAll('.cine-up');
    const boardNodes = boards.querySelectorAll('.cine-board');
    if (short) {
      cine.dataset.phase = 'ash';
      upNodes.forEach(function (node) { node.classList.add('crossed'); });
      boardNodes.forEach(function (node) { node.classList.add('crumble'); });
      later(700, function () { cine.dataset.phase = 'kiln'; });
      later(1400, finish);
      return;
    }
    upNodes.forEach(function (node, i) {
      later(280 * (i + 1), function () { node.classList.add('crossed'); });
    });
    const afterUps = 280 * (upNodes.length + 1);
    later(afterUps, function () { cine.dataset.phase = 'boards'; });
    boardNodes.forEach(function (node, i) {
      later(afterUps + 420 * (i + 1), function () {
        node.classList.add('dark');
        later(180, function () {
          node.classList.add('crumble');
          node.querySelectorAll('.cine-tile').forEach(function (tile, n) {
            tile.style.setProperty('--fall', (40 + (n % 5) * 18) + 'px');
            tile.style.transitionDelay = (n * 18) + 'ms';
          });
        });
      });
    });
    const boomAt = afterUps + 420 * (boardNodes.length + 1);
    later(boomAt, function () {
      cine.dataset.phase = 'boom';
      title.textContent = 'The forge bursts.';
    });
    later(boomAt + 900, function () {
      cine.dataset.phase = 'ash';
      title.textContent = 'Everything turns to ash.';
    });
    later(boomAt + 1800, function () {
      cine.dataset.phase = 'kiln';
      title.textContent = 'The Hand Kiln is still here.';
    });
    later(boomAt + 2800, finish);
  }

  function playEnding(replay) {
    if (!replay && GF.lore) GF.lore.note(state(), 'ending');
    if (replay && GF.lore && !state().lore.endingSeen) GF.lore.note(state(), 'ending');
    const wrap = h('div');
    wrap.dataset.role = 'ending';
    wrap.appendChild(h('h2', '', 'The Singularity'));
    wrap.appendChild(h('p', '', 'The Hand Kiln opens. The curse is a lock, and the maker’s mark is yours.'));
    wrap.appendChild(h('p', '', GF.lore.fragmentById('last-return').text));
    wrap.appendChild(h('p', '', 'The forge keeps playing.'));
    const done = h('button', 'primary', 'Keep playing');
    done.type = 'button';
    done.addEventListener('click', closeModal);
    wrap.appendChild(h('div', 'actions')).appendChild(done);
    openModal(wrap);
  }

  function showWiki() {
    pageShell('Wiki', function (host) {
      host.appendChild(h('p', '', 'Version V.04. ' + new Date().toISOString().slice(0, 10) + '.'));
      host.appendChild(h('h3', '', 'Header'));
      host.appendChild(h('p', '', 'The left of the header is the 2048 mark and a short inner thought that fits in full. Click the thought to read the log. Longer fragment text stays in the log and the Chronicle. The center is the Flux total and the Flux per second. The prestige slot is a progress bar toward the next Aether. When a prestige is ready, a small Prestige button appears beside that bar. ' + B().KEYSTONE_NAME + ' appear next to the bar only after the currency is unlocked, as the mark and the count. Hover that count for how many you hold and how many you have earned. Stats, Achievements, Wiki, Chronicle, Themes, and Settings stay on the right.'));
      host.appendChild(h('h3', '', 'Words'));
      [
        ['Flux', 'Soft currency from tiles, spent on this run. Resets on prestige.'],
        [B().KEYSTONE_NAME, 'Persistent currency from filling a board. The header count stays hidden until the first one is earned. Not reset on prestige. Things bought with it stay.'],
        ['Aether', 'Prestige currency from lifetime Flux. Not reset.'],
        ['Baked income', 'Flat Flux per second added to one board when it fills. Lasts only until prestige.'],
        ['Heat', 'Hand Kiln meter. A successful slide raises it by 1. A cold kiln does not bank decay time, so Heat stays up after a pause. A hot kiln earns much more.'],
        ['Tithe', 'A cut of automated income paid to the Hand Kiln.'],
        ['Auto', 'Level 1 rotates directions. Higher levels choose better moves.']
      ].forEach(function (pair) {
        host.appendChild(h('p', '', pair[0] + ': ' + pair[1]));
      });
      host.appendChild(h('h3', '', 'Spawn Evolution'));
      host.appendChild(h('p', '', 'Spawn Evolution is a board upgrade, separate from Spawn Rate. Every 8 levels, the lowest tile stops spawning: level 8 stops 2s, level 16 stops 4s, level 24 stops 8s, level 32 stops 16s, and level 40 stops 32s. The board panel shows the current spawn odds. Heavy Ingots still favors the tile one step above the current floor, and the tile two steps above once the board holds a tile four steps above the floor. Line Surge spawns one or two steps above that floor.'));
      host.appendChild(h('h3', '', 'Buy All'));
      host.appendChild(h('p', '', 'Buy All is a prestige unlock. On the Forge tab it buys affordable one-time global upgrades, cheapest first, then repeatedly buys the affordable repeatable global with the best value per Flux. It never spends more Flux than you have. Keystone Kiln is not bought by this button.'));
      host.appendChild(h('h3', '', 'Flux'));
      host.appendChild(h('p', '', 'Each second, a board earns (sum of tile faces, goldens multiplied, plus highest face × its exponent × a coefficient) times its multipliers, plus any baked income. Total Flux adds the Hand Kiln, every line, and the tithe once. See the Stats page for the live split.'));
      host.appendChild(h('h3', '', 'Aether'));
      host.appendChild(h('p', '', 'floor((lifetime Flux / ' + F().formatNumber(B().AETHER_DIV) + ') to the power 1/3) minus Aether already claimed. Lifetime Flux is never reset.'));
      host.appendChild(h('p', '', 'The prestige page opens only from the Prestige button, and that button appears only when a prestige is ready. There is no other way into the shop during a run. After you prestige you can stay on the page to spend Aether, then Return to Forge. Prestige upgrades show level/max, such as 12/40. Keep a Global lets you pick which owned globals survive the reset, up to 3. That choice stays until you change it.'));
      host.appendChild(h('h3', '', 'Full board'));
      host.appendChild(h('p', '', 'When a board has no empty cell, and it was not already full, you gain ' + B().KEYSTONE_NAME + ' (1, plus 1 more per 2048-sized exponent) and the sum of the faces is added to that board’s income until you prestige. Filling again within 90 seconds does not pay twice.'));
      host.appendChild(h('h3', '', 'Restoring boards'));
      host.appendChild(h('p', '', 'The next board is restored in order for Flux alone. There is no tile requirement. The button says Restore and shows the price. Restoring a board shows that guild’s description. Later boards can uncover a lore fragment.'));
      host.appendChild(h('h3', '', 'Chronicle'));
      host.appendChild(h('p', '', 'Chronicle sits beside Wiki. Found fragments show their text. Fragments not found yet stay as empty slots. Parts 1–3 can appear early. Part 4 opens after the first Returns. Part 5 opens later. Parts 6 and 7 open only near the end. After a Return, the prestige page says how many times the forge has gone cold. The Singularity ending can be replayed from the Chronicle, and the save keeps playing afterward.'));
      host.appendChild(h('h3', '', 'Remnants'));
      host.appendChild(h('p', '', 'Each prestige can uncover one Remnant, a buried tool. Each Remnant gives +2% Flux and stays after prestige. ' + B().KEYSTONE_NAME + ' also stay.'));
      host.appendChild(h('h3', '', 'Achievements'));
      host.appendChild(h('p', '', 'There are ' + (GF.registry.achievements || []).length + ' achievements. Each unlocked achievement gives +1% Flux, and that bonus stays after prestige. The Achievements page shows each bonus and the total. Hover the Flux rate to see the total achievement bonus. Older saves keep the achievements they already unlocked.'));
      host.appendChild(h('h3', '', 'Prestige cinematic'));
      host.appendChild(h('p', '', 'Prestige plays a full-screen cinematic. The run’s upgrades cross out, the boards darken and their tiles fall, a large burst throws particles outward, everything turns to ash, and the Hand Kiln returns. The save is written before the cinematic starts. Skip ends it. Reduced motion or a heavy frame load shortens it.'));
      host.appendChild(h('h3', '', 'Jam'));
      host.appendChild(h('p', '', 'If no slide is legal, about one third of the tiles on that board are removed at random: floor(tileCount / 3), at least 1. Crown Works uses that same scrap. If the board is emptied, one 2 is placed. Jam Insurance is a prestige upgrade. Cover starts at 10% and rises by 5% each level, up to 80%. Tiles removed = max(1, floor(tileCount × (1/3) × (1 − cover))).'));
      host.appendChild(h('h3', '', 'Hot ingot'));
      host.appendChild(h('p', '', 'A hot ingot falls from the top of the screen about once every 5 minutes. Lucky Hour makes that up to 50% sooner, and Ingot Bell adds 15% more often and a longer fall. Click it before it leaves the screen. An unclicked fall pays nothing unless Banked Ingots is owned.'));
      (B().INGOT_OUTCOMES || []).forEach(function (out) {
        host.appendChild(h('p', '', Math.round(out.chance * 100) + '% ' + out.name + ': ' + out.blurb));
      });
      host.appendChild(h('p', '', 'Banked Ingots pays 20% of a rolled outcome at level 1, plus 10% per extra level, up to 70%, when an ingot falls away unclicked, including while away.'));
      host.appendChild(h('h3', '', 'Board tools'));
      host.appendChild(h('p', '', 'Undo, Swap, and Erase are prestige upgrades. Once bought, each shows a pixel button on every board, including the Hand Kiln. The button shows 1 when a charge is ready, or 0 and the time left while it rests. Level 1 rests 24 hours. Levels 2 through 5 rest 12, 6, 3, and 1 hour. A charge is spent only when the tool succeeds. The rest time is saved and still applies after a reload or a prestige.'));
      host.appendChild(h('p', '', 'Undo puts the selected board’s tiles back to how they were before the last slide, spawn, swap, or erase, and takes back the Flux that action paid. Passive income earned after that action stays. The button is disabled when that board has no stored move, or when the charge is resting.'));
      host.appendChild(h('p', '', 'Swap: click the button, then two tiles. Their places exchange. Click the same tile again to clear the first pick. Click the button again, or press Esc, to cancel. Cancelling does not spend a charge. While a tool is waiting for a tile, that board does not auto-slide or auto-spawn, and arrow keys do not move it.'));
      host.appendChild(h('p', '', 'Erase: click the button, then a tile or one of the value chips. Every tile of that value leaves the board. If that empties the board, one 2 is placed so the line can start again. Cancelling spends nothing.'));
      host.appendChild(h('h3', '', 'Admin'));
      host.appendChild(h('p', '', 'Settings has an Admin button for testing. Each press grants 1e18 Flux, 5,000 Aether, and 2,000 ' + B().KEYSTONE_NAME + ', and marks the save. After that, Settings also shows Grant again and Unlock all boards. Admin does not change the rules. Aether from Admin is spendable and is not added to the claimed total, so a prestige can still become ready.'));
      host.appendChild(h('h3', '', 'Saves'));
      host.appendChild(h('p', '', 'The save key is forge2048-save-v3. A readable older forge save is migrated. A save that cannot be read is kept as a backup, and the previous good save is loaded when one exists. Settings can show that backup. A second open tab is warned and stops writing, so it does not replace the first tab’s save. ' + B().KEYSTONE_NAME + ', ' + B().KEYSTONE_NAME + ' purchases, Aether, and tool cooldowns are part of that save. Baked board income is not: it ends at prestige.'));
      function section(title, rows) {
        host.appendChild(h('h3', '', title));
        const table = h('table', 'stat-table');
        const hr = h('tr');
        ['Name', 'Cap', 'Cost', 'What it does'].forEach(function (n) { hr.appendChild(h('th', '', n)); });
        table.appendChild(hr);
        rows.forEach(function (up) {
          const tr = h('tr');
          tr.appendChild(h('td', '', up.name));
          tr.appendChild(h('td', '', up.once ? 'once' : String(up.max || '—')));
          tr.appendChild(h('td', '', named(up.formula || '')));
          tr.appendChild(h('td', '', named((up.effect || up.blurb || '') + (up.evolve ? ' ' + up.evolve : ''))));
          table.appendChild(tr);
        });
        host.appendChild(table);
      }
      section('Local upgrades', GF.registry.local);
      section('Global upgrades', GF.registry.global);
      section('Prestige upgrades', GF.registry.prestige);
      host.appendChild(h('h3', '', 'Boards'));
      host.appendChild(h('p', '', 'Hand Kiln merges pay the usual burst, plus ' + 'a share of the other boards’ current income. The share starts at 5%. Tithe Contract and Heavenly Tithe each add 0.5% per level, and Kiln Chorus adds 1% per level.'));
      GF.registry.boards.forEach(function (b) {
        host.appendChild(h('p', '', b.name + ': ' + b.blurb + (b.index ? ' Opens for Flux, in order.' : '')));
      });
      host.appendChild(h('h3', '', 'Page themes'));
      host.appendChild(h('p', '', B().THEMES.map(function (t) { return t.name; }).join(', ') + '. Palette Press unlocks them. The last level allows tile images uploaded from this browser.'));
      host.appendChild(h('h3', '', 'Tiles and boards'));
      host.appendChild(h('p', '', 'A golden tile keeps its normal face, with a yellow border and a slight gold tint. Each forge has a thicker frame in its own color, and each line paints the same tile value in its own palette. The Hand Kiln keeps the classic 2048 colors.'));
      host.appendChild(h('p', '', 'Custom tile images unlock at Palette Press 5. Choose the tile number, then upload. The image is cropped to a square. Photos are downscaled in steps and stored as JPEG. Pixel art is stored as PNG and drawn without smoothing. Stored size is 128px when any board is 4×4, 96px when the smallest board is 5×5 or 6×6, and 64px on larger grids. Older saves that stored a plain image list still load: the first image becomes tile 2, the second tile 4, and so on.'));
    });
  }

  function showThemes() {
    const s = state();
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'Themes'));
    const sw = h('div', 'swatches');
    B().themesUnlocked(s.aetherUpgrades.palette || 0).forEach(function (theme) {
      const b = h('button', 'swatch', theme.name);
      b.type = 'button';
      b.setAttribute('aria-pressed', s.settings.theme === theme.id ? 'true' : 'false');
      b.addEventListener('click', function () { api.setSetting('theme', theme.id); closeModal(); });
      sw.appendChild(b);
    });
    wrap.appendChild(sw);
    if ((s.aetherUpgrades.palette || 0) < 5) wrap.appendChild(h('p', '', 'More themes, and tile images, are prestige upgrades.'));
    else paintTileUpload(wrap, function () { closeModal(); showThemes(); });
    const done = h('button', 'primary', 'Close');
    done.type = 'button';
    done.addEventListener('click', closeModal);
    wrap.appendChild(h('div', 'actions')).appendChild(done);
    openModal(wrap);
  }

  function showIntro() {
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'The hand kiln'));
    wrap.appendChild(h('p', '', 'Slide with arrows, WASD, or a swipe. The kiln does not move itself. Heat it with your own hands and it out-earns a quiet line. The first automated board opens for Flux alone.'));
    wrap.appendChild(h('p', '', 'Lifetime Flux crystallizes into Aether. Prestige is slow, and it is supposed to be.'));
    const go = h('button', 'primary', 'Light it');
    go.type = 'button';
    go.addEventListener('click', function () { api.dismissIntro(); closeModal(); });
    wrap.appendChild(h('div', 'actions')).appendChild(go);
    openModal(wrap);
  }

  function showOffline(report, away) {
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'Welcome back'));
    const eff = report.efficiency != null ? report.efficiency : 1;
    wrap.appendChild(h('p', '', 'You were away ' + F().formatDuration(away) + '. The forge worked at ' + F().formatPct(eff) + (report.capped ? ', up to the offline cap.' : '.')));
    wrap.appendChild(h('div', 'offline-num', money(report.fluxGained)));
    wrap.appendChild(h('p', '', 'Flux minted while you were gone.'));
    const go = h('button', 'primary', 'Collect');
    go.type = 'button';
    go.addEventListener('click', closeModal);
    wrap.appendChild(h('div', 'actions')).appendChild(go);
    openModal(wrap);
  }

  function showSettings() {
    const s = state();
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'Settings'));
    function toggle(label, key) {
      const row = h('label');
      row.appendChild(document.createTextNode(label));
      const box = h('input');
      box.type = 'checkbox';
      box.checked = key === 'particles' ? s.settings.particles !== false : !!s.settings[key];
      box.addEventListener('change', function () { api.setSetting(key, box.checked); });
      row.appendChild(box);
      wrap.appendChild(row);
    }
    toggle('Sparks', 'particles');
    toggle('Reduce motion', 'reducedMotion');
    const note = h('label', '', 'Numbers ');
    const sel = h('select');
    [['aa', 'K M B T aa'], ['sci', 'Scientific after T']].forEach(function (opt) {
      const o = h('option', '', opt[1]);
      o.value = opt[0];
      if (s.settings.notation === opt[0]) o.selected = true;
      sel.appendChild(o);
    });
    sel.addEventListener('change', function () { api.setSetting('notation', sel.value); });
    note.appendChild(sel);
    wrap.appendChild(note);
    const out = h('textarea');
    out.readOnly = true;
    out.value = api.exportSave();
    wrap.appendChild(h('p', '', 'Export'));
    wrap.appendChild(out);
    const backup = api.corruptBackup && api.corruptBackup();
    if (backup) {
      wrap.appendChild(h('p', '', 'Unreadable save backup'));
      const box = h('textarea');
      box.readOnly = true;
      box.value = backup;
      wrap.appendChild(box);
    }
    const incoming = h('textarea');
    incoming.placeholder = 'FORGE2:…';
    wrap.appendChild(h('p', '', 'Import'));
    wrap.appendChild(incoming);
    const err = h('p', 'error', '');
    wrap.appendChild(err);
    const actions = h('div', 'actions');
    const save = h('button', '', 'Save now');
    save.type = 'button';
    save.addEventListener('click', function () { api.save(); });
    const load = h('button', '', 'Import');
    load.type = 'button';
    load.addEventListener('click', function () {
      try { api.importSave(incoming.value); err.textContent = ''; closeModal(); }
      catch (e) { err.textContent = e.message || 'Could not import'; }
    });
    const admin = h('button', '', 'Admin');
    admin.type = 'button';
    admin.addEventListener('click', function () { api.admin(); closeModal(); showSettings(); });
    const wipe = h('button', 'danger', 'Hard reset');
    wipe.type = 'button';
    wipe.addEventListener('click', confirmReset);
    const done = h('button', 'primary', 'Close');
    done.type = 'button';
    done.addEventListener('click', closeModal);
    [save, load, admin, wipe, done].forEach(function (b) { actions.appendChild(b); });
    if (s.admin) {
      wrap.appendChild(h('p', '', 'Admin controls'));
      const tools = h('div', 'actions');
      const again = h('button', '', 'Grant again');
      again.type = 'button';
      again.addEventListener('click', function () { api.admin(); closeModal(); showSettings(); });
      const unlock = h('button', '', 'Unlock all boards');
      unlock.type = 'button';
      unlock.addEventListener('click', function () { api.adminUnlockAll(); closeModal(); showSettings(); });
      tools.appendChild(again);
      tools.appendChild(unlock);
      wrap.appendChild(tools);
    }
    wrap.appendChild(actions);
    openModal(wrap);
  }

  function confirmReset() {
    const wrap = h('div');
    wrap.appendChild(h('h2', '', 'Scrap the forge?'));
    wrap.appendChild(h('p', '', 'This erases Flux, Aether, themes, and the save in this browser.'));
    const actions = h('div', 'actions');
    const yes = h('button', 'danger', 'Reset everything');
    yes.type = 'button';
    yes.addEventListener('click', function () { api.hardReset(); closeModal(); showForge(); });
    const no = h('button', 'primary', 'Keep it');
    no.type = 'button';
    no.addEventListener('click', closeModal);
    actions.appendChild(yes);
    actions.appendChild(no);
    wrap.appendChild(actions);
    openModal(wrap);
  }

  function toast(text) {
    const node = h('div', 'toast', text);
    els.toasts.appendChild(node);
    while (els.toasts.children.length > 3) els.toasts.firstChild.remove();
    setTimeout(function () { node.remove(); }, 3200);
  }

  function applySettings() {
    const s = state();
    document.body.dataset.theme = s.settings.theme || 'classic';
    document.body.classList.toggle('reduce-motion', !!s.settings.reducedMotion);
  }

  GF.ui = {
    mount: mount, rebuildBoards: rebuildBoards, refresh: refresh, play: play, syncTiles: syncTiles,
    flush: flush, nudge: nudge, frame: frame, toast: toast, showIntro: showIntro, showOffline: showOffline,
    showPrestige: showPrestige, showStats: showStats, showAchievements: showAchievements, showWiki: showWiki, showChronicle: showChronicle, showGuild: showGuild, showForge: showForge, closeModal: closeModal, paintIngot: paintIngot, playPrestigeCinematic: playPrestigeCinematic,
    applySettings: applySettings
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
