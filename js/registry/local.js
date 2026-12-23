/* Local upgrades. `where` is manual, auto, or both. Cost is before the per-board multiplier. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});

  function round(n) { return Math.round(n); }

  R.local = [
    { key: 'spawn', name: 'Spawn Rate', icon: 'spawn', where: 'auto', max: 60, repeat: true,
      blurb: 'Shortens the wait before this line makes a new tile.',
      formula: '8000 × 1.72^level, then × 1.55^(board index − 1)',
      effect: 'Interval = max(0.5s, 7s × 0.94^level), slower on Pair Press and Bulk Crucible, then sped up by Shared Gears and Overseer.',
      cost: function (level) { return level >= 60 ? null : round(8000 * Math.pow(1.72, level)); } },
    { key: 'slide', name: 'Slide Engine', icon: 'slide', where: 'auto', max: 60, repeat: true,
      blurb: 'This line auto-slides more often.',
      formula: '12000 × 1.74^level, then × board scale',
      effect: 'Interval = max(0.4s, 5.5s × 0.94^level). Heavy Ingots slides 30% slower. Same gear bonus as Spawn Rate.',
      cost: function (level) { return level >= 60 ? null : round(12000 * Math.pow(1.74, level)); } },
    { key: 'auto', name: 'Auto', icon: 'auto', where: 'auto', max: 6, repeat: true,
      blurb: 'Level 1 rotates directions. Higher levels choose better slides. The Hand Kiln can never buy this.',
      formula: 'Fixed steps: 80K, 600K, 4M, 24M, 120M, 600M, then × board scale',
      effect: 'Lv 1 cycle. Lv 2 most merges. Lv 3 merge value. Lv 4 corners and empty cells. Lv 5–6 add lookahead.',
      evolve: 'Level 1 is the old Cycle. There is no separate Cycle button.',
      steps: [80000, 600000, 4e6, 24e6, 1.2e8, 6e8],
      cost: function (level) {
        const steps = [80000, 600000, 4e6, 24e6, 1.2e8, 6e8];
        return level >= 6 ? null : steps[level];
      } },
    { key: 'size', name: 'Expand Grid', icon: 'size', where: 'auto', max: 4, repeat: true,
      blurb: 'Adds a row and a column, up to 8×8. Existing tiles stay put.',
      formula: '200K, 1.6M, 12M, 80M, then × board scale. Stops at 8×8.',
      effect: 'Grid grows by 1. Wide Floor and Bulk Crucible start larger, so they have fewer steps left.',
      steps: [200000, 1.6e6, 12e6, 8e7],
      cost: function (level) {
        const steps = [200000, 1.6e6, 12e6, 8e7];
        return level >= 4 ? null : steps[level];
      } },
    { key: 'golden', name: 'Golden Forge', icon: 'golden', where: 'both', max: 16, repeat: true,
      blurb: 'Chance a new tile is golden. Gold pays more and adds 4% to that board per golden tile on it.',
      formula: '50000 × 2.25^level, then × board scale (×1 on the Hand Kiln)',
      effect: 'Chance = min(42%, 3% × level), plus the board’s own twist, never above 60%.',
      cost: function (level) { return level >= 16 ? null : round(50000 * Math.pow(2.25, level)); } },
    { key: 'stoke', name: 'Stoke', icon: 'stoke', where: 'both', max: 12, repeat: true,
      blurb: 'Click Stoke to store a charge. The next tile you spawn spends a charge and comes out one step higher. Every 4 levels the bump becomes two steps.',
      formula: '40000 × 2.3^level, then × board scale',
      effect: 'Max charges = level. Cooldown = 8s / (1 + 0.08×level). Bump = 1 + floor(level / 4).',
      evolve: 'Replaces Hot Ingots. Nothing happens unless you click.',
      cost: function (level) { return level >= 12 ? null : round(40000 * Math.pow(2.3, level)); } },
    { key: 'hands', name: 'Heavy Hands', icon: 'hands', where: 'manual', max: 8, repeat: true,
      blurb: 'Hand Kiln merge bursts pay more.',
      formula: '80000 × 2.6^level',
      effect: 'Burst multiplier × (1 + 0.5 × level), on top of the base 1.15.',
      cost: function (level) { return level >= 8 ? null : round(80000 * Math.pow(2.6, level)); } },
    { key: 'bellows', name: 'Heat Bellows', icon: 'bellows', where: 'manual', max: 8, repeat: true,
      blurb: 'Heat lasts longer and the meter can fill higher.',
      formula: '100000 × 2.5^level',
      effect: 'Heat cap = 6 + level. Decay time also × (1 + 0.35 × level).',
      cost: function (level) { return level >= 8 ? null : round(100000 * Math.pow(2.5, level)); } },
    { key: 'keen', name: 'Keen Eye', icon: 'keen', where: 'manual', max: 8, repeat: true,
      blurb: 'Tiles you spawn by hand on the Hand Kiln are more often 4s.',
      formula: '70000 × 2.55^level',
      effect: '+6 percentage points of a 4 per level, still inside the 80% spawn cap.',
      cost: function (level) { return level >= 8 ? null : round(70000 * Math.pow(2.55, level)); } }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
