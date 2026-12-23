/* Global (this-run) upgrades. Hidden until Flux is near the price, unless `always` or the board exists. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});

  function round(n) { return Math.round(n); }
  const list = [
    { key: 'ledger', name: 'Open Ledger', icon: 'ledger', once: true, always: true,
      blurb: 'One-time. +3% Flux.',
      formula: '20000 once',
      effect: '×1.03 Flux.',
      cost: function (level) { return level ? null : 20000; } },
    { key: 'estimator', name: 'Estimator', icon: 'eta', once: true, always: true,
      blurb: 'One-time. Shows about how long until you can afford an upgrade.',
      formula: '75000 once',
      effect: 'Upgrade rows gain a time estimate from current Flux per second.',
      cost: function (level) { return level ? null : 75000; } },
    { key: 'conduit', name: 'Flux Conduit', icon: 'conduit', once: false, max: 40, reveal: 0.35,
      blurb: 'Repeatable. +5% Flux per level.',
      formula: '60000 × 2.25^level, cap 40',
      effect: '+5% Flux per level.',
      cost: function (level) { return level >= 40 ? null : round(60000 * Math.pow(2.25, level)); } },
    { key: 'gears', name: 'Shared Gears', icon: 'gears', once: false, max: 20, reveal: 0.4,
      blurb: 'Repeatable. Automated lines spawn and slide faster.',
      formula: '150000 × 2.35^level, cap 20',
      effect: '3% faster spawn and slide per level.',
      cost: function (level) { return level >= 20 ? null : round(150000 * Math.pow(2.35, level)); } },
    { key: 'tithe', name: 'Tithe Contract', icon: 'tithe', once: false, max: 10, reveal: 0.4,
      blurb: 'Repeatable. The Hand Kiln skims more of automated income, and Hand Kiln merges pay a larger share of the lines.',
      formula: '120000 × 2.4^level, cap 10',
      effect: '+1.5% tithe per level. Base tithe is 6%. Also +0.5% Hand Kiln merge share per level.',
      cost: function (level) { return level >= 10 ? null : round(120000 * Math.pow(2.4, level)); } },
    { key: 'chorus', name: 'Kiln Chorus', icon: 'echo', once: false, max: 10, reveal: 0.4,
      blurb: 'Repeatable. Each Hand Kiln merge pays a larger share of the other boards’ income.',
      formula: '90000 × 2.3^level, cap 10',
      effect: '+1% Hand Kiln merge share per level. Base share is 5%.',
      cost: function (level) { return level >= 10 ? null : round(90000 * Math.pow(2.3, level)); } },
    { key: 'bursar', name: 'Bursar', icon: 'bursar', once: false, max: 10, reveal: 0.45,
      blurb: 'Repeatable. Raises the highest-tile bonus. Later one-time upgrades raise the rate from 2.5% to 5%, then 10%.',
      formula: '400000 × 2.4^level, cap 10',
      effect: '+2.5% of the highest-tile bonus per level, until Bursar II or III is owned.',
      cost: function (level) { return level >= 10 ? null : round(400000 * Math.pow(2.4, level)); } },
    { key: 'frugal', name: 'Frugal Press', icon: 'frugal', once: true, reveal: 0.5,
      blurb: 'One-time. All local upgrades are 2% cheaper. Mid-game, and meant to be hard on a first run.',
      formula: '250000000 once',
      effect: 'Local prices × 0.98.',
      cost: function (level) { return level ? null : 250000000; } },
    { key: 'sparkManual', name: 'Manual Spark', icon: 'spark', once: true, reveal: 0.4,
      blurb: 'One-time. Hand Kiln bursts pay double.',
      formula: '2000000 once',
      effect: 'Burst ×2.',
      cost: function (level) { return level ? null : 2000000; } },
    { key: 'bell', name: 'Ingot Bell', icon: 'bell', once: true, reveal: 0.45,
      blurb: 'One-time. Hot ingots show up a bit more often and fall more slowly.',
      formula: '8000000 once',
      effect: '+15% ingot rate and ×1.5 fall time.',
      cost: function (level) { return level ? null : 8000000; } },
    { key: 'overseer', name: 'Overseer', icon: 'over', once: true, reveal: 0.5,
      blurb: 'One-time. Every automated line slides and spawns 8% faster.',
      formula: '40000000 once',
      effect: 'Extra 8% speed on spawn and slide intervals.',
      cost: function (level) { return level ? null : 40000000; } },
    { key: 'lumpOven', name: 'Keystone Kiln', icon: 'lump', once: false, max: 10, pay: 'keystones', persistent: true, reveal: 1,
      blurb: 'Repeatable. Spend {name}. +8% to income baked in by full boards. The levels stay after prestige.',
      formula: '1 + level {name}, cap 10. Not reset on prestige.',
      effect: 'Baked income × (1 + 0.08 × level).',
      cost: function (level) { return level >= 10 ? null : 1 + level; } },
    { key: 'bursar2', name: 'Bursar II', icon: 'bursar', once: true, extra: true, reveal: 0.6,
      blurb: 'One-time. Bursar’s bonus per level becomes 5%. Needs the prestige unlock for extra globals.',
      formula: '500000000 once',
      effect: 'Bursar rate becomes 5% per level.',
      cost: function (level) { return level ? null : 500000000; } },
    { key: 'bursar3', name: 'Bursar III', icon: 'bursar', once: true, extra: true, reveal: 0.7,
      blurb: 'One-time. Bursar’s bonus per level becomes 10%. End-game.',
      formula: '5000000000 once',
      effect: 'Bursar rate becomes 10% per level.',
      cost: function (level) { return level ? null : 5000000000; } }
  ];

  for (let i = 1; i <= 14; i++) {
    list.push({
      key: 'skim' + i,
      name: 'Skim line ' + (i + 1),
      icon: 'skim',
      once: true,
      board: i,
      blurb: 'One-time. This line sends 15% of each merge’s face value to the Hand Kiln as Flux.',
      formula: round(500000 * Math.pow(2.3, i - 1)) + ' once, after that line exists',
      effect: '15% of that board’s merge value is paid to Flux on every merge.',
      cost: (function (boardIndex) {
        return function (level) { return level ? null : round(500000 * Math.pow(2.3, boardIndex - 1)); };
      })(i)
    });
  }

  for (let n = 1; n <= 4; n++) {
    list.push({
      key: 'spark' + n,
      name: 'Extra Flux ' + n,
      icon: 'plus',
      once: true,
      extra: true,
      reveal: 0.55,
      blurb: 'One-time. +5% Flux. Hidden until the prestige upgrade that unlocks extra globals.',
      formula: round(1e6 * Math.pow(8, n - 1)) + ' once',
      effect: '+5% Flux.',
      cost: (function (k) {
        return function (level) { return level ? null : round(1e6 * Math.pow(8, k - 1)); };
      })(n)
    });
  }

  R.global = list;
})(typeof globalThis !== 'undefined' ? globalThis : this);
