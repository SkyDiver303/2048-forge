/* Add an achievement by appending one object. `test` reads save state. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});
  R.achievements = [
    { id: 'first-buy', name: 'First buy', icon: 'buy', desc: 'Buy your first upgrade.', test: function (s) { return (s.stats.upgradesBought || 0) >= 1; } },
    { id: 'ten-buys', name: 'Ten buys', icon: 'buy', desc: 'Buy 10 upgrades in total.', test: function (s) { return (s.stats.upgradesBought || 0) >= 10; } },
    { id: 'first-merge', name: 'First merge', icon: 'pair', desc: 'Merge two tiles.', test: function (s) { return (s.stats.totalMerges || 0) >= 1; } },
    { id: 'tile-2048', name: '2048', icon: 'crown', desc: 'Make a 2048 tile on any board.', test: function (s) { return (s.stats.highestExpEver || 0) >= 11; } },
    { id: 'tile-big', name: '65536', icon: 'furnace', desc: 'Make a 65536 tile.', test: function (s) { return (s.stats.highestExpEver || 0) >= 16; } },
    { id: 'second-board', name: 'Second board', icon: 'line', desc: 'Open the Apprentice Line.', test: function (s) { return s.boards && s.boards.length >= 2; } },
    { id: 'five-boards', name: 'Five boards', icon: 'wide', desc: 'Own 5 boards.', test: function (s) { return s.boards && s.boards.length >= 5; } },
    { id: 'full-house', name: 'Full house', icon: 'lump', desc: 'Fill a board and earn a {name}.', test: function (s) { return (s.stats.keystonesEarned || 0) >= 1; } },
    { id: 'ingot', name: 'Hot ingot', icon: 'lucky', desc: 'Click a hot ingot.', test: function (s) { return (s.stats.goldenClicked || 0) >= 1; } },
    { id: 'prestige', name: 'First prestige', icon: 'aether', desc: 'Prestige once.', test: function (s) { return (s.prestiges || 0) >= 1; } },
    { id: 'heat', name: 'Full heat', icon: 'bellows', desc: 'Fill the Hand Kiln heat meter.', test: function (s) { return s.boards && s.boards[0] && s.boards[0].heat >= 6; } },
    { id: 'aether-10', name: 'Ten Aether', icon: 'aether', desc: 'Hold 10 Aether at once.', test: function (s) { return (s.aether || 0) >= 10; } }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
