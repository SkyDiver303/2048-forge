/* One entry per board. index 0 is the Hand Kiln and cannot be automated. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});
  R.boards = [
    { index: 0, name: 'Hand Kiln', icon: 'kiln', twist: 'manual', band: 0, accent: '#8a6232', prod: 1, gateExp: 0, blurb: 'Manual only. Stays 4×4. Active play raises Heat and pays the most.' },
    { index: 1, name: 'Apprentice Line', icon: 'line', twist: 'standard', band: 1, accent: '#2f4a5c', prod: 1, gateExp: 11, blurb: 'First automated line. Plain merges.' },
    { index: 2, name: 'Downwell', icon: 'well', twist: 'downwell', band: 1, accent: '#8c3b2a', prod: 1.1, gateExp: 12, blurb: 'A merge that makes 16 or higher pays that face value again.' },
    { index: 3, name: 'Pair Press', icon: 'pair', twist: 'pair', band: 1, accent: '#8a6a20', prod: 0.9, gateExp: 12, blurb: 'Extra golden chance. Spawns are slower.' },
    { index: 4, name: 'Wide Floor', icon: 'wide', twist: 'wide', band: 1, accent: '#3f5c45', prod: 1.05, startSize: 5, gateExp: 13, blurb: 'Starts at 5×5. Highest-tile bonus uses 0.70 instead of 0.50.' },
    { index: 5, name: 'Echo Kiln', icon: 'echo', twist: 'echo', band: 1, accent: '#5c4632', prod: 1, gateExp: 13, blurb: 'Every merge also pays half the new tile’s face value.' },
    { index: 6, name: 'Heavy Ingots', icon: 'heavy', twist: 'heavy', band: 1, accent: '#7a3e2e', prod: 1.05, gateExp: 14, blurb: 'Slides are slower. No extra spawn luck of its own.' },
    { index: 7, name: 'Tithe Engine', icon: 'tithe', twist: 'tithe', band: 1, accent: '#2f4a5c', prod: 0.85, gateExp: 14, blurb: 'Lower own income. Counts twice in the Hand Kiln tithe.' },
    { index: 8, name: 'Cornered', icon: 'corner', twist: 'corner', band: 1, accent: '#4a3b2a', prod: 1, gateExp: 15, blurb: 'Pays ×1.25 while its biggest tile sits in a corner.' },
    { index: 9, name: 'Black Furnace', icon: 'furnace', twist: 'furnace', band: 2, accent: '#1c140e', prod: 1.15, gateExp: 15, blurb: 'Pays ×1.5 while it holds 2048 or higher.' },
    { index: 10, name: 'Cascade', icon: 'cascade', twist: 'cascade', band: 2, accent: '#0e2a28', prod: 1.1, gateExp: 16, blurb: 'Every fourth auto-slide immediately slides again.' },
    { index: 11, name: 'Gilded Press', icon: 'gilded', twist: 'gilded', band: 2, accent: '#c4a46a', prod: 1, gateExp: 16, blurb: 'Golden tiles are more common and worth +1 more here.' },
    { index: 12, name: 'Bulk Crucible', icon: 'bulk', twist: 'bulk', band: 2, accent: '#6a1020', prod: 1.2, startSize: 6, gateExp: 17, blurb: 'Starts at 6×6. Spawns slower. Highest-tile bonus uses 0.85.' },
    { index: 13, name: 'Split Hearth', icon: 'split', twist: 'split', band: 2, accent: '#102018', prod: 1.1, gateExp: 17, blurb: 'One spawn in ten is a second tile, if a cell is empty.' },
    { index: 14, name: 'Crown Works', icon: 'crown', twist: 'crown', band: 2, accent: '#edc22e', prod: 1.7, gateExp: 18, blurb: 'High income. Jams use the same one-third scrap as every other board.' }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
