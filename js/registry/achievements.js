/* Add an achievement by appending one object. `test` reads save state. Each unlock is +1% Flux. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});

  function found(s, id) { return !!(s.lore && s.lore.found && s.lore.found[id]); }
  function foundCount(s) {
    const bag = s.lore && s.lore.found;
    return bag ? Object.keys(bag).length : 0;
  }
  function remnantCount(s) {
    const bag = s.remnants || {};
    return Object.keys(bag).filter(function (k) { return bag[k]; }).length;
  }
  function evolveMax(s) {
    let best = 0;
    (s.boards || []).forEach(function (b) { best = Math.max(best, (b.upgrades && b.upgrades.evolve) || 0); });
    return best;
  }
  function goldenOnBoard(s) {
    return (s.boards || []).some(function (b) {
      return (b.tiles || []).some(function (t) { return t.golden; });
    });
  }

  R.achievements = [
    { id: 'first-buy', name: 'First buy', icon: 'buy', desc: 'Buy your first upgrade.', test: function (s) { return (s.stats.upgradesBought || 0) >= 1; } },
    { id: 'ten-buys', name: 'Ten buys', icon: 'buy', desc: 'Buy 10 upgrades in total.', test: function (s) { return (s.stats.upgradesBought || 0) >= 10; } },
    { id: 'first-merge', name: 'First merge', icon: 'pair', desc: 'Merge two tiles.', test: function (s) { return (s.stats.totalMerges || 0) >= 1; } },
    { id: 'tile-2048', name: '2048', icon: 'crown', desc: 'Make a 2048 tile on any board.', test: function (s) { return (s.stats.highestExpEver || 0) >= 11; } },
    { id: 'tile-big', name: '65536', icon: 'furnace', desc: 'Make a 65536 tile.', test: function (s) { return (s.stats.highestExpEver || 0) >= 16; } },
    { id: 'second-board', name: 'Second board', icon: 'line', desc: 'Restore the Apprentice Line.', test: function (s) { return s.boards && s.boards.length >= 2; } },
    { id: 'five-boards', name: 'Five boards', icon: 'wide', desc: 'Own 5 boards.', test: function (s) { return s.boards && s.boards.length >= 5; } },
    { id: 'full-house', name: 'Full house', icon: 'lump', desc: 'Fill a board and earn a {name}.', test: function (s) { return (s.stats.keystonesEarned || 0) >= 1; } },
    { id: 'ingot', name: 'Hot ingot', icon: 'lucky', desc: 'Click a hot ingot.', test: function (s) { return (s.stats.goldenClicked || 0) >= 1; } },
    { id: 'prestige', name: 'First prestige', icon: 'aether', desc: 'Prestige once.', test: function (s) { return (s.prestiges || 0) >= 1; } },
    { id: 'heat', name: 'Full heat', icon: 'bellows', desc: 'Fill the Hand Kiln heat meter.', test: function (s) { return s.boards && s.boards[0] && s.boards[0].heat >= 6; } },
    { id: 'aether-10', name: 'Ten Aether', icon: 'aether', desc: 'Hold 10 Aether at once.', test: function (s) { return (s.aether || 0) >= 10; } },

    { id: 'fifty-buys', name: 'Fifty buys', icon: 'buy', desc: 'Buy 50 upgrades in total.', test: function (s) { return (s.stats.upgradesBought || 0) >= 50; } },
    { id: 'hundred-merges', name: 'Hundred merges', icon: 'pair', desc: 'Merge 100 times.', test: function (s) { return (s.stats.totalMerges || 0) >= 100; } },
    { id: 'thousand-merges', name: 'Thousand merges', icon: 'cascade', desc: 'Merge 1,000 times.', test: function (s) { return (s.stats.totalMerges || 0) >= 1000; } },
    { id: 'tile-128', name: '128', icon: 'heavy', desc: 'Make a 128 tile.', test: function (s) { return (s.stats.highestExpEver || 0) >= 7; } },
    { id: 'tile-4096', name: '4096', icon: 'crown', desc: 'Make a 4096 tile.', test: function (s) { return (s.stats.highestExpEver || 0) >= 12; } },
    { id: 'tile-131k', name: '131072', icon: 'furnace', desc: 'Make a 131072 tile.', test: function (s) { return (s.stats.highestExpEver || 0) >= 17; } },
    { id: 'ten-boards', name: 'Ten boards', icon: 'bulk', desc: 'Own 10 boards.', test: function (s) { return s.boards && s.boards.length >= 10; } },
    { id: 'all-boards', name: 'Whole forge', icon: 'crown', desc: 'Restore all 15 boards.', test: function (s) { return s.boards && s.boards.length >= 15; } },
    { id: 'crown-open', name: 'Crown restored', icon: 'crown', desc: 'Restore Crown Works.', test: function (s) { return s.boards && s.boards.length >= 15; } },
    { id: 'ten-keystones', name: 'Ten Keystones', icon: 'lump', desc: 'Earn 10 {name} in total.', test: function (s) { return (s.stats.keystonesEarned || 0) >= 10; } },
    { id: 'five-ingots', name: 'Five ingots', icon: 'ingot', desc: 'Click 5 hot ingots.', test: function (s) { return (s.stats.goldenClicked || 0) >= 5; } },
    { id: 'missed-ingot', name: 'Cold iron', icon: 'embers', desc: 'Let a hot ingot fall away.', test: function (s) { return (s.stats.goldenMissed || 0) >= 1; } },
    { id: 'five-prestiges', name: 'Five cold forges', icon: 'aether', desc: 'Prestige 5 times.', test: function (s) { return (s.prestiges || 0) >= 5; } },
    { id: 'ten-prestiges', name: 'Ten cold forges', icon: 'aether', desc: 'Prestige 10 times.', test: function (s) { return (s.prestiges || 0) >= 10; } },
    { id: 'aether-100', name: 'Hundred Aether', icon: 'aether', desc: 'Hold 100 Aether at once.', test: function (s) { return (s.aether || 0) >= 100; } },
    { id: 'first-jam', name: 'First jam', icon: 'jam', desc: 'Clear a jammed board.', test: function (s) { return (s.stats.softLocks || 0) >= 1; } },
    { id: 'ten-jams', name: 'Ten jams', icon: 'jam', desc: 'Clear 10 jams.', test: function (s) { return (s.stats.softLocks || 0) >= 10; } },
    { id: 'kiln-slides', name: 'Busy hands', icon: 'hands', desc: 'Slide the Hand Kiln 100 times.', test: function (s) { return (s.stats.manualMoves || 0) >= 100; } },
    { id: 'golden-tile', name: 'Gold in the fire', icon: 'golden', desc: 'Have a golden tile on a board.', test: goldenOnBoard },
    { id: 'evolve-8', name: 'No more 2s', icon: 'spawn', desc: 'Raise Spawn Evolution to level 8.', test: function (s) { return evolveMax(s) >= 8; } },
    { id: 'evolve-16', name: 'No more 4s', icon: 'spawn', desc: 'Raise Spawn Evolution to level 16.', test: function (s) { return evolveMax(s) >= 16; } },
    { id: 'evolve-40', name: 'Last floor', icon: 'spawn', desc: 'Raise Spawn Evolution to level 40.', test: function (s) { return evolveMax(s) >= 40; } },
    { id: 'wide-grid', name: 'Wide floor', icon: 'size', desc: 'Grow a board to 8×8 or larger.', test: function (s) { return (s.boards || []).some(function (b) { return b.size >= 8; }); } },
    { id: 'buy-all', name: 'Buy All', icon: 'plus', desc: 'Unlock Buy All.', test: function (s) { return !!(s.aetherUpgrades && s.aetherUpgrades.buyAll); } },
    { id: 'flux-million', name: 'A million Flux', icon: 'flux', desc: 'Earn 1,000,000 lifetime Flux.', test: function (s) { return (s.totalFlux || 0) >= 1e6; } },
    { id: 'flux-billion', name: 'A billion Flux', icon: 'flux', desc: 'Earn 1,000,000,000 lifetime Flux.', test: function (s) { return (s.totalFlux || 0) >= 1e9; } },
    { id: 'odd-pair', name: 'Two and two', icon: 'pair', desc: 'Make a merge after the forge has been quiet.', test: function (s) { return (s.stats.totalMerges || 0) >= 2; } },
    { id: 'quiet-kiln', name: 'Quiet kiln', icon: 'kiln', desc: 'Leave the Hand Kiln cold after it has been worked.', test: function (s) { return (s.stats.manualMoves || 0) >= 1 && s.boards && s.boards[0] && !(s.boards[0].heat > 0); } },

    { id: 'lore-law', name: 'Law of Pairs', icon: 'chronicle', desc: 'Find the Law of Pairs fragment.', test: function (s) { return found(s, 'law'); } },
    { id: 'lore-ash', name: 'Under the ash', icon: 'chronicle', desc: 'Find the opening fragment.', test: function (s) { return found(s, 'ash'); } },
    { id: 'lore-guild', name: 'A guild returns', icon: 'line', desc: 'Find the guild fragment.', test: function (s) { return found(s, 'guild'); } },
    { id: 'lore-five', name: 'Five fragments', icon: 'chronicle', desc: 'Find 5 lore fragments.', test: function (s) { return foundCount(s) >= 5; } },
    { id: 'lore-part4', name: 'The ash remembers', icon: 'remnant', desc: 'Find a Part Four fragment.', test: function (s) { return found(s, 'ash-memory'); } },
    { id: 'lore-part5', name: 'The choice', icon: 'chronicle', desc: 'Find a Part Five fragment.', test: function (s) { return found(s, 'set-down') || found(s, 'ledger') || found(s, 'threshold'); } },
    { id: 'remnant-one', name: 'First Remnant', icon: 'remnant', desc: 'Dig up a Remnant.', test: function (s) { return remnantCount(s) >= 1; } },
    { id: 'remnant-all', name: 'Every Remnant', icon: 'remnant', desc: 'Dig up every Remnant.', test: function (s) { return remnantCount(s) >= 7; } },
    { id: 'singularity', name: 'Singularity', icon: 'aether', desc: 'Find the Singularity fragments.', test: function (s) { return found(s, 'singularity') && found(s, 'mark') && found(s, 'letters'); } },
    { id: 'last-return', name: 'Last Return', icon: 'kiln', desc: 'See the Last Return.', test: function (s) { return !!(s.lore && s.lore.endingSeen) || found(s, 'last-return'); } },
    { id: 'guild-downwell', name: 'Downwell guild', icon: 'well', desc: 'Restore the Downwell.', test: function (s) { return s.boards && s.boards.length >= 3; } },
    { id: 'guild-tithe', name: 'Tithe guild', icon: 'tithe', desc: 'Restore the Tithe Engine.', test: function (s) { return s.boards && s.boards.length >= 8; } },
    { id: 'guild-split', name: 'Split Hearth guild', icon: 'split', desc: 'Restore the Split Hearth.', test: function (s) { return s.boards && s.boards.length >= 14; } }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
