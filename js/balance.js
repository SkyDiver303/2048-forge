/* 2048 Forge economy. Tuning lives here; the engine only applies it. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});
  const F = function () { return GF.format; };

  /* Cookie Clicker uses 1e12. That made the first Aether unreachable in a long
     session of this smaller game, so the divisor is 1e8: still a cube-root
     grind, but the first prestige is a real goal rather than a rumor. */
  const AETHER_DIV = 1e8;
  const BOARD_CAP = 15;
  /* Display name for the persistent full-board currency. Rename only here. */
  const KEYSTONE_NAME = 'Keystones';

  const BOARD_DEFS = (GF.registry && GF.registry.boards) || [
    { name: 'Hand Kiln', twist: 'manual', band: 0, blurb: 'Manual only, forever 4×4. Idle it is quiet. Worked by hand it out-earns the lines, and it skims a cut of every automated board.' },
    { name: 'Apprentice Line', twist: 'standard', band: 1, gateExp: 9, prod: 1, blurb: 'The first automated line. Plain 2048, no tricks.' },
    { name: 'Downwell', twist: 'downwell', band: 1, gateExp: 8, prod: 1.12, blurb: 'Merges that make 16 or higher pay the merge value again as Flux.' },
    { name: 'Pair Press', twist: 'pair', band: 1, gateExp: 9, prod: 0.92, blurb: 'Innate golden chance, but new tiles arrive more slowly.' },
    { name: 'Wide Floor', twist: 'wide', band: 1, gateExp: 9, prod: 1.08, startSize: 5, blurb: 'Opens at 5×5. The highest tile pays a fatter bonus.' },
    { name: 'Echo Kiln', twist: 'echo', band: 1, gateExp: 10, prod: 1, blurb: 'Every merge rings the till for half the merge value.' },
    { name: 'Heavy Ingots', twist: 'heavy', band: 1, gateExp: 10, prod: 1.05, blurb: 'Casts more 4s. The slide is sluggish.' },
    { name: 'Tithe Engine', twist: 'tithe', band: 1, gateExp: 11, prod: 0.88, blurb: 'Earns a bit less, but counts double toward the Hand Kiln’s cut.' },
    { name: 'Cornered', twist: 'corner', band: 1, gateExp: 11, prod: 1, blurb: 'Pays 25% more while its biggest tile sits in a corner.' },
    { name: 'Black Furnace', twist: 'furnace', band: 2, gateExp: 12, prod: 1.2, blurb: 'Holding a 2048 or higher stokes the whole board to 1.5×.' },
    { name: 'Cascade', twist: 'cascade', band: 2, gateExp: 12, prod: 1.1, blurb: 'Every fourth auto-slide immediately slides again.' },
    { name: 'Gilded Press', twist: 'gilded', band: 2, gateExp: 13, prod: 1, blurb: 'Golden tiles are likelier and worth more on this board alone.' },
    { name: 'Bulk Crucible', twist: 'bulk', band: 2, gateExp: 13, prod: 1.25, startSize: 6, blurb: 'Opens at 6×6, spawns slowly, and pays a heavy highest-tile bonus.' },
    { name: 'Split Hearth', twist: 'split', band: 2, gateExp: 14, prod: 1.12, blurb: 'One spawn in ten is a pair, if there is room.' },
    { name: 'Crown Works', twist: 'crown', band: 2, gateExp: 14, prod: 1.8, blurb: 'Nearly double income. A jam also scraps an extra tenth of the board.' }
  ];

  const THEMES = [
    { id: 'classic', name: 'Classic', need: 0 },
    { id: 'brass', name: 'Brass', need: 1 },
    { id: 'ink', name: 'Ink', need: 1 },
    { id: 'moss', name: 'Moss', need: 2 },
    { id: 'clay', name: 'Clay', need: 2 },
    { id: 'dusk', name: 'Dusk', need: 3 },
    { id: 'parchment', name: 'Parchment', need: 3 },
    { id: 'midnight', name: 'Midnight', need: 4 },
    { id: 'bone', name: 'Bone', need: 4 },
    { id: 'custom', name: 'Custom tiles', need: 5 }
  ];

  const AUTO_UPS = [
    { key: 'spawn', name: 'Spawn Rate', blurb: 'Shortens the wait for a new tile on this line.' },
    { key: 'slide', name: 'Slide Engine', blurb: 'This line auto-slides more often.' },
    { key: 'smart', name: 'Merge Computer', blurb: 'Unlocks Auto, then teaches it. Level 4 looks one slide ahead while the forge is keeping up.' },
    { key: 'size', name: 'Expand Grid', blurb: 'Adds a row and a column, up to 8×8. Tiles stay where they are.' },
    { key: 'golden', name: 'Golden Forge', blurb: 'Chance that a new tile is golden. Gold counts extra and adds +4% to this board per golden tile.' },
    { key: 'tier', name: 'Hotter Ingots', blurb: 'Chance to cast a 4, and later an 8, instead of a 2.' }
  ];

  const MANUAL_UPS = [
    { key: 'hands', name: 'Heavy Hands', blurb: 'Manual merges on the Hand Kiln pay a larger instant burst.' },
    { key: 'bellows', name: 'Heat Bellows', blurb: 'Heat lasts longer and the kiln can run hotter.' },
    { key: 'keen', name: 'Keen Eye', blurb: 'Hands-on spawns on this kiln are more often 4s.' },
    { key: 'golden', name: 'Golden Touch', blurb: 'Chance that a tile you forge by hand is golden.' }
  ];

  const GLOBAL_UPS = [
    { key: 'conduit', name: 'Flux Conduit', once: false, blurb: 'Repeatable. +8% Flux on every board this run.' },
    { key: 'gears', name: 'Shared Gears', once: false, blurb: 'Repeatable. Automated lines spawn and slide 3% faster per level.' },
    { key: 'tithe', name: 'Tithe Contract', once: false, blurb: 'Repeatable. The Hand Kiln skims an extra 1.5% of automated income.' },
    { key: 'bursar', name: 'Bursar', once: false, blurb: 'Repeatable. +5% to every board’s highest-tile bonus.' },
    { key: 'ledger', name: 'Open Ledger', once: true, blurb: 'One-time. +3% Flux. The stats page already shows the math; this just pays you for reading it.' },
    { key: 'sparkManual', name: 'Manual Spark', once: true, blurb: 'One-time. Hand Kiln bursts pay double.' },
    { key: 'bell', name: 'Ingot Bell', once: true, blurb: 'One-time. Hot ingots show up a bit more often and stay longer.' },
    { key: 'insurance', name: 'Jam Insurance', once: true, blurb: 'One-time. A soft-lock refunds half the face value of the tiles it destroys.' },
    { key: 'foundation', name: 'Wide Foundations', once: true, blurb: 'One-time. The first grid expansion on each automated board is half price.' },
    { key: 'overseer', name: 'Overseer', once: true, blurb: 'One-time. Every automated line slides 8% faster.' }
  ];

  const AETHER_UPS = [
    { key: 'amp', name: 'Flux Amplifier', once: false, blurb: 'Permanent +12% Flux per level on every board.' },
    { key: 'echo', name: 'Kiln Memory', once: false, blurb: 'Each level adds 1% × your prestige count to all Flux. At one prestige that is +1% per level. Later prestiges make levels you already own stronger.' },
    { key: 'spark', name: 'Golden Ratio', once: false, blurb: 'Golden tiles count for more. They start at ×2 and gain +0.2 per level.' },
    { key: 'hearth', name: 'Warm Start', once: false, blurb: 'Every new automated line begins with this many Spawn Rate and Slide Engine levels. The Hand Kiln stays manual.' },
    { key: 'seed', name: 'Rich Seed', once: false, blurb: 'Permanent +4% chance per level to spawn a 4 instead of a 2.' },
    { key: 'tithe', name: 'Heavenly Tithe', once: false, blurb: 'The Hand Kiln’s cut of automated income grows by +2% per level.' },
    { key: 'seasoned', name: 'Seasoned Hands', once: false, blurb: 'Hand Kiln bursts pay +25% per level, forever.' },
    { key: 'heat', name: 'Lasting Heat', once: false, blurb: 'Heat on the Hand Kiln decays 25% slower per level.' },
    { key: 'vault', name: 'Deep Vault', once: false, blurb: 'Offline cap starts at 20 minutes and grows by 15 minutes per level. Time away is still only partly worked.' },
    { key: 'embers', name: 'Idle Embers', once: false, blurb: 'Offline work starts at 10% speed. Each level adds 4%, up to 90%. Intentionally weak at first.' },
    { key: 'lucky', name: 'Lucky Hour', once: false, blurb: 'Hot ingots arrive 12% sooner per level.' },
    { key: 'crumbs', name: 'Starter Crumbs', once: false, blurb: 'Each prestige begins with a pile of Flux. The pile gains a zero each level.' },
    { key: 'charter', name: 'Factory Charter', once: false, blurb: 'Each level cuts the Flux cost of the next board by 6%, compounding.' },
    { key: 'palette', name: 'Palette Press', once: false, blurb: 'Unlocks forge themes. Early levels are a few inks. The last level lets you upload images for the tiles.' },
    { key: 'bulk', name: 'Bulk Lever', once: true, blurb: 'One-time and expensive. Unlocks Buy Max for Spawn Rate and Slide Engine.' },
    { key: 'dragon', name: 'Banked Ingots', once: true, blurb: 'One-time. A hot ingot you miss while away still pays a quarter of its lucky payout.' }
  ];

  const LIMITS = {
    spawn: 48,
    slide: 48,
    smart: 6,
    golden: 14,
    tier: 18,
    hands: 8,
    bellows: 6,
    keen: 8,
    evolve: 40,
    conduit: 40,
    gears: 25,
    tithe: 12,
    bursar: 20,
    amp: 30,
    echo: 20,
    spark: 15,
    hearth: 20,
    seed: 12,
    titheA: 10,
    seasoned: 8,
    heat: 10,
    vault: 16,
    embers: 20,
    lucky: 12,
    crumbs: 5,
    charter: 15,
    palette: 5
  };

  const SMART_COST = [25000, 160000, 900000, 5e6, 2.8e7, 1.4e8];
  const SIZE_COST = [50000, 420000, 3.6e6, 2.8e7];
  const PALETTE_COST = [2, 6, 16, 40, 90];

  function def(index) { return BOARD_DEFS[index] || BOARD_DEFS[0]; }

  function startSize(index) { return def(index).startSize || 4; }

  function maxSize(index) {
    if (index === 0) return 4;
    if (def(index).twist === 'wide') return 9;
    return 8;
  }

  function sizeCap(index) { return maxSize(index) - startSize(index); }

  function boardCostScale(index) {
    if (index <= 0) return 1;
    return Math.pow(1.75, index - 1);
  }

  function boardProdScale(index) {
    if (index <= 0) return 1;
    return Math.pow(1.42, index - 1) * (def(index).prod || 1);
  }

  function unlockCost(index, charter) {
    if (index <= 0 || index >= BOARD_CAP) return null;
    const base = Math.round(2200000 * Math.pow(2.25, index - 1));
    const cut = Math.min(0.3, 0.05 * (charter || 0));
    return Math.max(1, Math.round(base * (1 - cut)));
  }

  function localEntry(key) {
    const list = (GF.registry && GF.registry.local) || [];
    for (let i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  function rawCost(key, level) {
    const entry = localEntry(key);
    if (entry) return entry.cost(level || 0);
    return null;
  }

  function upgradeCost(key, level, boardIndex, state) {
    if (key === 'size' && boardIndex > 0 && level >= sizeCap(boardIndex)) return null;
    if (key === 'auto' && boardIndex === 0) return null;
    const raw = rawCost(key, level);
    if (raw == null) return null;
    let cost = raw * boardCostScale(boardIndex);
    if (state && state.global && state.global.frugal) cost *= 0.98;
    return Math.max(1, Math.round(cost));
  }

  function globalEntry(key) {
    const list = (GF.registry && GF.registry.global) || [];
    for (let i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  function globalCost(key, level) {
    const entry = globalEntry(key);
    if (!entry) return null;
    return entry.cost(level || 0);
  }

  function aetherEntry(key) {
    const list = (GF.registry && GF.registry.prestige) || [];
    for (let i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    return null;
  }

  function aetherCost(key, level) {
    const entry = aetherEntry(key);
    if (!entry) return null;
    return entry.cost(level || 0);
  }

  function spawnInterval(level, index, state) {
    let t = Math.max(0.45, 6 * Math.pow(0.935, level || 0));
    const gears = state && state.global ? (state.global.gears || 0) : 0;
    const over = state && state.global && state.global.overseer ? 0.08 : 0;
    return t / (1 + 0.03 * gears + over);
  }

  function slideInterval(level, index, state) {
    let t = Math.max(0.35, 4.5 * Math.pow(0.935, level || 0));
    const gears = state && state.global ? (state.global.gears || 0) : 0;
    const over = state && state.global && state.global.overseer ? 0.08 : 0;
    return t / (1 + 0.03 * gears + over);
  }

  function goldenChance(level, index) {
    let p = Math.min(0.035 * (level || 0), 0.42);
    const twist = def(index).twist;
    if (twist === 'pair') p += 0.10 + 0.012 * (level || 0);
    if (twist === 'gilded') p += 0.18;
    return Math.min(0.7, p);
  }

  function goldenValueMult(spark, index) {
    let m = 2 + 0.2 * (spark || 0);
    if (def(index).twist === 'gilded') m += 2;
    return m;
  }

  function bursarRate(state) {
    if (state.global && state.global.bursar3) return 0.1;
    if (state.global && state.global.bursar2) return 0.05;
    return 0.025;
  }

  function BTwist(board) {
    return def(board && board.index).twist;
  }

  function spawnFloor(board) {
    const level = (board && board.upgrades && board.upgrades.evolve) || 0;
    return 1 + Math.floor(Math.max(0, level) / 8);
  }

  function spawnChances(board, state) {
    const seed = (state.aetherUpgrades && state.aetherUpgrades.seed) || 0;
    const keen = board.index === 0 ? (board.upgrades.keen || 0) : 0;
    const level = (board.upgrades && board.upgrades.evolve) || 0;
    const floor = spawnFloor(board);
    const step = level % 8;
    const fours = Math.min(10, seed);
    const eights = Math.max(0, Math.min(10, seed - 10));
    const sixteens = Math.max(0, Math.min(10, seed - 20));
    let p1 = 0.06 + 0.02 * step + 0.04 * fours + 0.06 * keen;
    let p2 = 0.015 * step + 0.03 * eights;
    let p3 = 0.02 * sixteens;
    if (BTwist(board) === 'heavy') {
      p1 = Math.max(p1, 0.4);
      if ((board.highestExp || 0) >= floor + 4) p2 = Math.max(p2, 0.18);
    }
    if (p1 + p2 + p3 > 0.92) {
      const scale = 0.92 / (p1 + p2 + p3);
      p1 *= scale;
      p2 *= scale;
      p3 *= scale;
    }
    const odds = [
      { exp: floor, p: Math.max(0, 1 - p1 - p2 - p3) },
      { exp: floor + 1, p: p1 },
      { exp: floor + 2, p: p2 },
      { exp: floor + 3, p: p3 }
    ];
    return {
      floor: floor,
      odds: odds,
      p2: floor === 1 ? odds[0].p : 0,
      p4: floor <= 2 ? (odds.filter(function (row) { return row.exp === 2; })[0] || { p: 0 }).p : 0,
      p8: (odds.filter(function (row) { return row.exp === 3; })[0] || { p: 0 }).p,
      p16: (odds.filter(function (row) { return row.exp === 4; })[0] || { p: 0 }).p
    };
  }

  function spawnOddsText(board, state, formatTile) {
    const table = spawnChances(board, state);
    return table.odds.filter(function (row) { return row.p > 0.0005; }).map(function (row) {
      const face = formatTile ? formatTile(row.exp) : String(Math.pow(2, row.exp));
      return Math.round(row.p * 100) + '% ' + face;
    }).join(' · ');
  }

  function bonusCoeff(index) {
    const twist = def(index).twist;
    if (twist === 'wide') return 0.7;
    if (twist === 'bulk') return 0.85;
    return 0.5;
  }

  function heatCap(board) {
    return 6 + (board.upgrades.bellows || 0);
  }

  function heatEvery(board, state) {
    const slower = 1 + 0.2 * ((state.aetherUpgrades && state.aetherUpgrades.heat) || 0) + 0.35 * (board.upgrades.bellows || 0);
    return 3.2 * slower;
  }

  function activityMult(board) {
    if (board.index !== 0) return 1;
    const cap = heatCap(board);
    const heat = Math.max(0, Math.min(cap, board.heat || 0));
    return 0.15 + (heat / cap) * 2.35;
  }

  function permanentMult(state) {
    const amp = 1 + 0.05 * ((state.aetherUpgrades && state.aetherUpgrades.amp) || 0);
    const echo = 1 + 0.01 * (state.prestiges || 0) * ((state.aetherUpgrades && state.aetherUpgrades.echo) || 0);
    let sparks = 0;
    if (state.global) {
      for (let i = 1; i <= 4; i++) if (state.global['spark' + i]) sparks += 1;
    }
    const conduit = 1 + 0.05 * ((state.global && state.global.conduit) || 0) + 0.05 * sparks;
    const ledger = state.global && state.global.ledger ? 1.03 : 1;
    const remnants = GF.lore && GF.lore.remnantMult ? GF.lore.remnantMult(state) : 1;
    const owned = state.achievements || {};
    let ach = 0;
    ((GF.registry && GF.registry.achievements) || []).forEach(function (a) { if (owned[a.id]) ach += 1; });
    return amp * echo * conduit * ledger * remnants * (1 + 0.01 * ach);
  }

  function frenzyOn(state) {
    const now = state.timePlayed || 0;
    const buffs = state.buffs || [];
    for (let i = 0; i < buffs.length; i++) {
      if (buffs[i].type === 'frenzy' && buffs[i].until > now) return true;
    }
    return false;
  }

  function handsBuff(state) {
    const now = state.timePlayed || 0;
    const buffs = state.buffs || [];
    for (let i = 0; i < buffs.length; i++) {
      if (buffs[i].type === 'hands' && buffs[i].until > now) return true;
    }
    return false;
  }

  function clickStormOn(state) {
    const now = state.timePlayed || 0;
    const buffs = state.buffs || [];
    for (let i = 0; i < buffs.length; i++) {
      if (buffs[i].type === 'click' && buffs[i].until > now) return true;
    }
    return false;
  }

  function titheRate(state) {
    return 0.06
      + 0.015 * ((state.global && state.global.tithe) || 0)
      + 0.02 * ((state.aetherUpgrades && state.aetherUpgrades.tithe) || 0);
  }

  function offlineCap(state) {
    const vault = (state.aetherUpgrades && state.aetherUpgrades.vault) || 0;
    return (45 + 30 * vault) * 60;
  }

  function offlineEff(state) {
    const embers = (state.aetherUpgrades && state.aetherUpgrades.embers) || 0;
    return Math.min(0.92, 0.2 + 0.06 * embers);
  }

  function aetherFromFlux(totalFlux) {
    if (!isFinite(totalFlux) || totalFlux < AETHER_DIV) return 0;
    return Math.floor(Math.pow(totalFlux / AETHER_DIV, 1 / 3));
  }

  function fluxForAether(n) {
    return Math.pow(Math.max(0, n), 3) * AETHER_DIV;
  }

  function crumbsFlux(level) {
    if (!level) return 0;
    return Math.pow(10, 3 + level);
  }

  function goldenMean(state) {
    const lucky = (state.aetherUpgrades && state.aetherUpgrades.lucky) || 0;
    const bell = state.global && state.global.bell ? 0.15 : 0;
    const haste = Math.min(0.5, 0.1 * lucky);
    return 300 / (1 + haste + bell);
  }

  function bannerSeconds(state) {
    return 13 * (state.global && state.global.bell ? 1.5 : 1);
  }

  const INGOT_OUTCOMES = [
    { id: 'frenzy', name: 'Frenzy', chance: 0.30, blurb: '×7 Flux for 77 seconds.' },
    { id: 'lucky', name: 'Lucky', chance: 0.24, blurb: 'Instant Flux equal to 1,200 seconds of current income.' },
    { id: 'hands', name: 'Hot Hands', chance: 0.14, blurb: 'Heat fills, and Hand Kiln bursts pay ×8 for 33 seconds.' },
    { id: 'surge', name: 'Line Surge', chance: 0.12, blurb: 'Every automated line gains a 4, or an 8 one time in three.' },
    { id: 'click', name: 'Click Storm', chance: 0.08, blurb: 'Hand Kiln bursts pay ×15 for 15 seconds.' },
    { id: 'vein', name: 'Rich Vein', chance: 0.06, blurb: 'Pays 8% of Flux on hand, at least 90 seconds of income and at most 20 minutes.' },
    { id: 'twin', name: 'Twin Fall', chance: 0.04, blurb: 'Another hot ingot follows in 12 to 20 seconds.' },
    { id: 'roar', name: 'Foundry Roar', chance: 0.02, blurb: 'Frenzy ×7 for 30 seconds, full heat, and 600 seconds of income.' }
  ];

  function rollIngot(rng) {
    let roll = rng();
    for (let i = 0; i < INGOT_OUTCOMES.length; i++) {
      roll -= INGOT_OUTCOMES[i].chance;
      if (roll < 0) return INGOT_OUTCOMES[i].id;
    }
    return INGOT_OUTCOMES[INGOT_OUTCOMES.length - 1].id;
  }

  function ingotOutcome(id) {
    for (let i = 0; i < INGOT_OUTCOMES.length; i++) if (INGOT_OUTCOMES[i].id === id) return INGOT_OUTCOMES[i];
    return INGOT_OUTCOMES[0];
  }

  function burstMult(board, state) {
    const hands = 1 + 0.5 * ((board.upgrades && board.upgrades.hands) || 0);
    const spark = state.global && state.global.sparkManual ? 2 : 1;
    const seasoned = 1 + 0.25 * ((state.aetherUpgrades && state.aetherUpgrades.seasoned) || 0);
    const buff = handsBuff(state) ? 8 : 1;
    const storm = clickStormOn(state) ? 15 : 1;
    return 1.15 * hands * spark * seasoned * buff * storm;
  }

  function themesUnlocked(paletteLevel) {
    return THEMES.filter(function (t) { return t.need <= (paletteLevel || 0); });
  }

  function smartText(level) {
    return [
      'Auto locked. This line follows the direction you set, or Cycle.',
      'Auto picks the slide with the most merges.',
      'Auto weighs merge value over raw count.',
      'Auto also shelters big tiles in corners and keeps space.',
      'Auto looks one slide ahead when the forge is keeping up.',
      'Auto weights the follow-up more heavily.',
      'The computer is as sharp as it gets.'
    ][level] || '';
  }

  GF.balance = {
    AETHER_DIV: AETHER_DIV,
    BOARD_CAP: BOARD_CAP,
    KEYSTONE_NAME: KEYSTONE_NAME,
    BOARD_DEFS: BOARD_DEFS,
    THEMES: THEMES,
    AUTO_UPS: (GF.registry && GF.registry.local || []).filter(function (u) { return u.where === 'auto' || u.where === 'both'; }),
    MANUAL_UPS: (GF.registry && GF.registry.local || []).filter(function (u) { return u.where === 'manual' || u.where === 'both'; }),
    GLOBAL_UPS: (GF.registry && GF.registry.global) || [],
    AETHER_UPS: (GF.registry && GF.registry.prestige) || [],
    LIMITS: LIMITS,
    def: def,
    startSize: startSize,
    maxSize: maxSize,
    sizeCap: sizeCap,
    kilnShare: function (state) {
      const tithe = (state.global && state.global.tithe) || 0;
      const chorus = (state.global && state.global.chorus) || 0;
      const heaven = (state.aetherUpgrades && state.aetherUpgrades.tithe) || 0;
      return 0.05 + 0.005 * tithe + 0.005 * heaven + 0.01 * chorus;
    },
    apprenticeShare: 0.4,
    crownBoost: function (highestExp) {
      return 1 + 0.06 * Math.max(0, highestExp || 0);
    },
    boardCostScale: boardCostScale,
    boardProdScale: boardProdScale,
    unlockCost: unlockCost,
    upgradeCost: upgradeCost,
    globalCost: globalCost,
    globalEntry: globalEntry,
    aetherCost: aetherCost,
    spawnInterval: spawnInterval,
    slideInterval: slideInterval,
    goldenChance: goldenChance,
    goldenValueMult: goldenValueMult,
    spawnChances: spawnChances,
    spawnFloor: spawnFloor,
    spawnOddsText: spawnOddsText,
    bonusCoeff: bonusCoeff,
    heatCap: heatCap,
    heatEvery: heatEvery,
    activityMult: activityMult,
    permanentMult: permanentMult,
    frenzyOn: frenzyOn,
    handsBuff: handsBuff,
    titheRate: titheRate,
    offlineCap: offlineCap,
    offlineEff: offlineEff,
    aetherFromFlux: aetherFromFlux,
    fluxForAether: fluxForAether,
    crumbsFlux: crumbsFlux,
    goldenMean: goldenMean,
    bannerSeconds: bannerSeconds,
    INGOT_OUTCOMES: INGOT_OUTCOMES,
    rollIngot: rollIngot,
    ingotOutcome: ingotOutcome,
    clickStormOn: clickStormOn,
    burstMult: burstMult,
    bursarRate: bursarRate,
    jamCover: function (state) {
      const lv = (state.aetherUpgrades && state.aetherUpgrades.insurance) || 0;
      if (!lv) return 0;
      return Math.min(0.8, 0.1 + 0.05 * (lv - 1));
    },
    jamRemoveFraction: function (state) {
      const cover = this.jamCover(state);
      return (1 / 3) * (1 - cover);
    },
    jamRefund: function () {
      return 0;
    },
    bankedPower: function (state) {
      const lv = (state.aetherUpgrades && state.aetherUpgrades.dragon) || 0;
      if (!lv) return 0;
      return Math.min(0.7, 0.2 + 0.1 * (lv - 1));
    },
    toolHours: function (level) {
      return [24, 12, 6, 3, 1][Math.max(0, (level || 1) - 1)] || 24;
    },
    globalVisible: function (state, entry) {
      const level = (state.global && state.global[entry.key]) || 0;
      if (level > 0) return true;
      if (entry.board && state.boards.length <= entry.board) return false;
      if (entry.extra) {
        const extras = (GF.registry.global || []).filter(function (g) { return g.extra; });
        let idx = 0;
        for (let i = 0; i < extras.length; i++) if (extras[i].key === entry.key) idx = i;
        if (idx >= ((state.aetherUpgrades && state.aetherUpgrades.extras) || 0)) return false;
      }
      if (entry.always) return true;
      const price = entry.cost(0);
      if (price == null) return false;
      if (entry.pay === 'keystones') return (state.keystones || 0) > 0;
      const reveal = entry.reveal == null ? 0.4 : entry.reveal;
      return state.flux >= price * reveal || (state.totalFlux || 0) >= price * reveal;
    },
    themesUnlocked: themesUnlocked,
    smartText: smartText,
    format: F
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
