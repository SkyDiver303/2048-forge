/* One entry per board. index 0 is the Hand Kiln and cannot be automated. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});

  function pal(rows, superPair) {
    const out = { super: superPair };
    for (let i = 0; i < rows.length; i++) out[i + 1] = rows[i];
    return out;
  }

  R.boards = [
    { index: 0, name: 'Hand Kiln', icon: 'kiln', twist: 'manual', band: 0, accent: '#8a6232', prod: 1, gateExp: 0, blurb: 'Manual only. Stays 4×4. Heat raises its income. Each merge also pays a share of the other boards’ income.' },
    { index: 1, name: 'Apprentice Line', icon: 'line', twist: 'standard', band: 1, accent: '#2f4a5c', prod: 1, gateExp: 11, blurb: 'First automated line. Copies 40% of the Hand Kiln’s income.',
      palette: pal([
        ['#d5e2ea', '#2f4a5c'], ['#b7cddb', '#243848'], ['#8fb0c4', '#1c2c38'], ['#6a93ad', '#f4f8fb'],
        ['#4d7c99', '#f4f8fb'], ['#3a6784', '#f4f8fb'], ['#2f5670', '#f4f8fb'], ['#27485e', '#f4f8fb'],
        ['#1f3b4e', '#e7f1f6'], ['#183140', '#e7f1f6'], ['#122836', '#d5e8f2']
      ], ['#0d1c26', '#d5e8f2']) },
    { index: 2, name: 'Downwell', icon: 'well', twist: 'downwell', band: 1, accent: '#8c3b2a', prod: 1.1, gateExp: 12, blurb: 'Every merge that makes 16 or more pays that tile’s value a second time.',
      palette: pal([
        ['#f3ddd4', '#6a2c20'], ['#e8c2b4', '#6a2c20'], ['#dc9f8a', '#4a1c14'], ['#cf7d66', '#fff6f2'],
        ['#c45f48', '#fff6f2'], ['#b24a36', '#fff6f2'], ['#9c3c2c', '#fff6f2'], ['#863226', '#fff6f2'],
        ['#72291f', '#f8e4dc'], ['#5e2119', '#f8e4dc'], ['#4c1a14', '#f3d2c6']
      ], ['#2c100c', '#f3d2c6']) },
    { index: 3, name: 'Pair Press', icon: 'pair', twist: 'pair', band: 1, accent: '#8a6a20', prod: 1, gateExp: 12, blurb: 'Extra golden chance that grows with Golden Forge.',
      palette: pal([
        ['#f4ead0', '#6a5218'], ['#ead7a4', '#6a5218'], ['#dfc47a', '#4a3810'], ['#d2b056', '#2a200c'],
        ['#c49a38', '#2a200c'], ['#b48628', '#fff8e8'], ['#9e7320', '#fff8e8'], ['#88621a', '#fff8e8'],
        ['#735216', '#f8ecc8'], ['#5e4312', '#f8ecc8'], ['#4c360e', '#f4e2b0']
      ], ['#2a1e08', '#f4e2b0']) },
    { index: 4, name: 'Wide Floor', icon: 'wide', twist: 'wide', band: 1, accent: '#3f5c45', prod: 1.05, startSize: 5, gateExp: 13, blurb: 'Always larger than every other board. Starts at 5×5 and can grow to 9×9. Highest-tile bonus uses 0.70.',
      palette: pal([
        ['#dce8dc', '#2c4432'], ['#c3d6c4', '#2c4432'], ['#a4c2a8', '#243828'], ['#86ad8c', '#f4faf4'],
        ['#6a9872', '#f4faf4'], ['#54845e', '#f4faf4'], ['#45704e', '#f4faf4'], ['#385c40', '#f4faf4'],
        ['#2d4c34', '#e4f0e4'], ['#243e2a', '#e4f0e4'], ['#1c3222', '#d5e8d6']
      ], ['#122016', '#d5e8d6']) },
    { index: 5, name: 'Echo Kiln', icon: 'echo', twist: 'echo', band: 1, accent: '#5c4632', prod: 1, gateExp: 13, blurb: 'Every merge also pays half the new tile’s face value.',
      palette: pal([
        ['#efe4d6', '#5c4632'], ['#e2d0ba', '#5c4632'], ['#d2b898', '#4a3828'], ['#c2a07c', '#fffaf4'],
        ['#b08a66', '#fffaf4'], ['#9c7654', '#fffaf4'], ['#866446', '#fffaf4'], ['#72543a', '#fffaf4'],
        ['#5e4530', '#f3e6d6'], ['#4c3826', '#f3e6d6'], ['#3c2c1e', '#ead8c4']
      ], ['#24180f', '#ead8c4']) },
    { index: 6, name: 'Heavy Ingots', icon: 'heavy', twist: 'heavy', band: 1, accent: '#7a3e2e', prod: 1.05, gateExp: 14, blurb: 'Spawns 4s, and 8s once it holds a 32. Merges pay 50% extra.',
      palette: pal([
        ['#f0ddd4', '#6a3428'], ['#e4c4b6', '#6a3428'], ['#d4a894', '#4e261c'], ['#c48c74', '#fff8f4'],
        ['#b4745c', '#fff8f4'], ['#a0604a', '#fff8f4'], ['#8a4e3c', '#fff8f4'], ['#744032', '#fff8f4'],
        ['#603428', '#f6e2d8'], ['#4e2a20', '#f6e2d8'], ['#3e2119', '#efd2c6']
      ], ['#24120e', '#efd2c6']) },
    { index: 7, name: 'Tithe Engine', icon: 'tithe', twist: 'tithe', band: 1, accent: '#1f6a62', prod: 1, gateExp: 14, blurb: 'Counts twice in the Hand Kiln tithe. Its own income is not reduced.',
      palette: pal([
        ['#d5ece8', '#1a524c'], ['#b7dcd6', '#1a524c'], ['#94c8c0', '#143e3a'], ['#72b2aa', '#f3fbfa'],
        ['#549c94', '#f3fbfa'], ['#3e8680', '#f3fbfa'], ['#32706c', '#f3fbfa'], ['#285c58', '#f3fbfa'],
        ['#204a48', '#dcefec'], ['#193c3a', '#dcefec'], ['#132e2c', '#cce6e2']
      ], ['#0c1e1c', '#cce6e2']) },
    { index: 8, name: 'Cornered', icon: 'corner', twist: 'corner', band: 1, accent: '#4a3b2a', prod: 1, gateExp: 15, blurb: 'Pays ×1.75 while its biggest tile sits in a corner.',
      palette: pal([
        ['#ebe3d6', '#4a3b2a'], ['#ddd0bc', '#4a3b2a'], ['#ccba9e', '#3a2e22'], ['#bba482', '#fffaf2'],
        ['#a88e6a', '#fffaf2'], ['#947858', '#fffaf2'], ['#7e6448', '#fffaf2'], ['#6a523a', '#fffaf2'],
        ['#56422e', '#f0e6d6'], ['#443424', '#f0e6d6'], ['#34281c', '#e6d8c4']
      ], ['#1c140e', '#e6d8c4']) },
    { index: 9, name: 'Black Furnace', icon: 'furnace', twist: 'furnace', band: 2, accent: '#1c140e', prod: 1.15, gateExp: 15, blurb: 'Pays ×1.5 while it holds 2048 or higher.',
      palette: pal([
        ['#3a3028', '#f3e6c8'], ['#4a3a2c', '#f3e6c8'], ['#5c4634', '#f3e6c8'], ['#6e5238', '#fff6e4'],
        ['#825c38', '#fff6e4'], ['#966438', '#fff6e4'], ['#a86c34', '#1c140e'], ['#b87830', '#1c140e'],
        ['#c4842c', '#1c140e'], ['#d09028', '#1c140e'], ['#dc9c24', '#1c140e']
      ], ['#0e0a08', '#edc22e']) },
    { index: 10, name: 'Cascade', icon: 'cascade', twist: 'cascade', band: 2, accent: '#0e2a28', prod: 1.1, gateExp: 16, blurb: 'Every fourth auto-slide immediately slides again.',
      palette: pal([
        ['#d4e6e2', '#0e2a28'], ['#b5d4ce', '#0e2a28'], ['#92c0b8', '#0c2422'], ['#70aaa2', '#f4fbf9'],
        ['#52948c', '#f4fbf9'], ['#3c7e78', '#f4fbf9'], ['#2e6864', '#f4fbf9'], ['#245450', '#f4fbf9'],
        ['#1c4440', '#d7f0ea'], ['#153632', '#d7f0ea'], ['#0f2826', '#c6e6e0']
      ], ['#081816', '#c6e6e0']) },
    { index: 11, name: 'Gilded Press', icon: 'gilded', twist: 'gilded', band: 2, accent: '#c4a46a', prod: 1, gateExp: 16, blurb: 'Golden chance +18%. Golden tiles are worth +2 more, and each golden tile adds 8% to this board.',
      palette: pal([
        ['#f7f0dc', '#6a5430'], ['#efe2bc', '#6a5430'], ['#e4d098', '#4a3a20'], ['#d8be78', '#2a2010'],
        ['#ccac5c', '#2a2010'], ['#c09a46', '#2a2010'], ['#b08838', '#fffaf0'], ['#9c762e', '#fffaf0'],
        ['#886426', '#f6ebc8'], ['#74541e', '#f6ebc8'], ['#604418', '#f0e0b0']
      ], ['#2a1e0c', '#f0e0b0']) },
    { index: 12, name: 'Bulk Crucible', icon: 'bulk', twist: 'bulk', band: 2, accent: '#6a1020', prod: 1.2, gateExp: 17, blurb: 'Highest-tile bonus uses 0.85 instead of 0.50.',
      palette: pal([
        ['#f0d8dc', '#6a1020'], ['#e4bcc4', '#6a1020'], ['#d498a4', '#4a0c18'], ['#c47888', '#fff6f7'],
        ['#b45c70', '#fff6f7'], ['#a0445a', '#fff6f7'], ['#8c3448', '#fff6f7'], ['#76283a', '#fff6f7'],
        ['#621e2e', '#f6dde2'], ['#4e1824', '#f6dde2'], ['#3c121c', '#efccd4']
      ], ['#220a10', '#efccd4']) },
    { index: 13, name: 'Split Hearth', icon: 'split', twist: 'split', band: 2, accent: '#102018', prod: 1.1, gateExp: 17, blurb: 'Each merge has a 35% chance to split off a bonus tile one step smaller, if a cell is empty.',
      palette: pal([
        ['#d8eadc', '#163828'], ['#b8d8c0', '#163828'], ['#94c4a2', '#123020'], ['#72ae84', '#f4fbf6'],
        ['#54986a', '#f4fbf6'], ['#3e8256', '#f4fbf6'], ['#306c46', '#f4fbf6'], ['#265838', '#f4fbf6'],
        ['#1e462c', '#e7f0d8'], ['#173624', '#e7f0d8'], ['#11281a', '#d5e6c8']
      ], ['#0a1810', '#d5e6c8']) },
    { index: 14, name: 'Crown Works', icon: 'crown', twist: 'crown', band: 2, accent: '#edc22e', prod: 2.1, gateExp: 18, blurb: 'The strongest line. Boosts every other board by 6% times Crown Works’ highest tile exponent.',
      palette: pal([
        ['#2a2418', '#f3e6c8'], ['#3a3220', '#f3e6c8'], ['#4c4028', '#f3e6c8'], ['#625230', '#fff6dc'],
        ['#786434', '#fff6dc'], ['#8e7638', '#1c140e'], ['#a4883a', '#1c140e'], ['#b8983a', '#1c140e'],
        ['#c8a83a', '#1c140e'], ['#d6b83c', '#1c140e'], ['#e4c84a', '#1c140e']
      ], ['#100c08', '#edc22e']) }
  ];
})(typeof globalThis !== 'undefined' ? globalThis : this);
