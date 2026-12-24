/* 8×8 pixel icons. Add a picture by adding one entry. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});
  const R = GF.registry || (GF.registry = {});
  const PAL = {
    '.': '',
    k: '#24180f',
    y: '#edc22e',
    b: '#8a6232',
    w: '#f7f1e4',
    r: '#c4552a',
    g: '#3f6b45',
    n: '#c4a46a',
    c: '#2f4a5c',
    p: '#6a3a5a',
    o: '#e07a3d'
  };
  const ART = {
    flux: ['...yy...', '..yyyy..', '.yykkyy.', 'yyk..kyy', 'yyk..kyy', '.yykkyy.', '..yyyy..', '...yy...'],
    aether: ['...kk...', '..kwwk..', '.kwyywk.', 'kwywwywk', 'kwywwywk', '.kwyywk.', '..kwwk..', '...kk...'],
    lump: ['........', '..kkk...', '.krrrk..', 'krrrrrk.', 'krrrrrk.', '.krrrk..', '..kkk...', '........'],
    kiln: ['kkkkkkkk', 'k......k', 'k.yyyy.k', 'k.ywwy.k', 'k.yyyy.k', 'k......k', 'kkkkkkkk', '.kkkkkk.'],
    line: ['kkkkkkkk', 'kwwwwwwk', 'kwyyyywk', 'kwyyyywk', 'kwwwwwwk', 'kkkkkkkk', '..k..k..', '..k..k..'],
    well: ['..kkkk..', '.k....k.', 'k.yyyy.k', 'k.y..y.k', 'k.yyyy.k', '.k....k.', '..kkkk..', '........'],
    pair: ['kk..kk..', 'yy..yy..', 'kk..kk..', '........', '..kk..kk', '..yy..yy', '..kk..kk', '........'],
    wide: ['kkkkkkkk', 'kwwwwwwk', 'kwyyyywk', 'kwyyyywk', 'kwwwwwwk', 'kkkkkkkk', '........', '........'],
    echo: ['..yy....', '.yyyy...', 'yykkyy..', '.yyyy...', '..yy.yy.', '.....yy.', '....yy..', '...yy...'],
    heavy: ['kkkk....', 'kwwk....', 'kwwk....', 'kkkkkkkk', '..kwwk..', '..kwwk..', '..kkkk..', '........'],
    tithe: ['...yy...', '..yyyy..', '.yykkyy.', 'yy.kk.yy', '.yykkyy.', '..yyyy..', '...yy...', '..kkkk..'],
    corner: ['kkkkk...', 'kwwyk...', 'kwyyk...', 'kyyyk...', 'kkkkk...', '........', '........', '........'],
    furnace: ['kkkkkkkk', 'krrrrrrk', 'krkkkrrk', 'krrrrrrk', 'krkkkrrk', 'krrrrrrk', 'kkkkkkkk', '.kk..kk.'],
    cascade: ['kk......', 'kkkk....', 'kkkkkk..', 'kkkkkkkk', 'kkkkkk..', 'kkkk....', 'kk......', '........'],
    gilded: ['...yy...', '..ywwy..', '.ywkkwy.', 'ywkwwkwy', 'ywkwwkwy', '.ywkkwy.', '..ywwy..', '...yy...'],
    bulk: ['kkkkkkkk', 'kwwwwwwk', 'kwwwwwwk', 'kwwwwwwk', 'kwwwwwwk', 'kkkkkkkk', 'kkkkkkkk', 'kkkkkkkk'],
    split: ['kk....kk', 'kk....kk', '.kk..kk.', '..kkkk..', '..kkkk..', '.kk..kk.', 'kk....kk', 'kk....kk'],
    crown: ['y.y..y.y', 'yyyyyyyy', '.yyyyyy.', '..yyyy..', '...yy...', '........', '........', '........'],
    spawn: ['...kk...', '..kwwk..', '..kwwk..', 'kkwwwwkk', 'kkwwwwkk', '..kwwk..', '..kwwk..', '...kk...'],
    slide: ['..kkkk..', '.kkkkkk.', 'kk....kk', 'kk.yy.kk', 'kk....kk', '.kkkkkk.', '..kkkk..', '........'],
    auto: ['kk.kk.kk', '.k.kk.k.', 'kk.kk.kk', '........', 'yyyyyyyy', '..yyyy..', '...yy...', '........'],
    size: ['k..kk..k', '.k.kk.k.', '..kkkk..', 'kkkkkkkk', 'kkkkkkkk', '..kkkk..', '.k.kk.k.', 'k..kk..k'],
    golden: ['...yy...', '..ywwy..', '.ywyywy.', 'yywwwwyy', 'yywwwwyy', '.ywyywy.', '..ywwy..', '...yy...'],
    stoke: ['...rr...', '..roor..', '.roooor.', '..roor..', '...rr...', '..kkkk..', '.kwwwwk.', '..kkkk..'],
    hands: ['kk....kk', 'kk....kk', '.kk..kk.', '..kkkk..', '..kkkk..', '.kk..kk.', 'kk....kk', 'kk....kk'],
    bellows: ['..kkkk..', '.kwwwk..', 'kwwwwk..', 'kwwwwkkk', 'kwwwwk..', '.kwwwk..', '..kkkk..', '........'],
    keen: ['...kk...', '..kwwk..', '.kwyywk.', 'kwywwywk', '.kwyywk.', '..kwwk..', '...kk...', '........'],
    conduit: ['kk....kk', 'kkyyykk.', '.yyyyyy.', '..yyyy..', '..yyyy..', '.yyyyyy.', '.kkyykk.', 'kk....kk'],
    gears: ['..kkkk..', '.kwwwwk.', 'kwkwwkwk', 'kwwwwwwk', 'kwwwwwwk', 'kwkwwkwk', '.kwwwwk.', '..kkkk..'],
    bursar: ['kkkkkkkk', 'kwwwwwwk', 'kwyyyywk', 'kwwwwwwk', 'kwyyyywk', 'kwwwwwwk', 'kkkkkkkk', '........'],
    ledger: ['kkkkkkkk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kkkkkkkk', '........'],
    spark: ['...yy...', '..yyyy..', '.yykkyy.', '..yyyy..', '.yy..yy.', 'yy....yy', 'y......y', '........'],
    bell: ['...kk...', '..kwwk..', '.kwwwk..', '.kwwwk..', 'kkwwwwkk', '.kkkkkk.', '..k..k..', '.kkkkkk.'],
    frugal: ['kkkkkk..', 'k....k..', 'k.yy.k..', 'k....k..', 'kkkkkkkk', '....kwwk', '....k..k', '....kkkk'],
    over: ['kkkkkkkk', 'k......k', 'k.yyyy.k', 'k.ywwy.k', 'k.yyyy.k', 'k......k', 'kkkkkkkk', '...kk...'],
    eta: ['kkkkkkkk', 'k......k', 'k.yyyy.k', 'k..yy..k', 'k..yy..k', 'k......k', 'kkkkkkkk', '........'],
    skim: ['yyyyyyyy', '..kkkk..', '..kwwk..', '..kwwk..', '..kkkk..', '........', 'kkkkkkkk', 'kwwwwwwk'],
    plus: ['...kk...', '...kk...', '.kkkkkk.', '.kkkkkk.', '...kk...', '...kk...', '........', '........'],
    amp: ['kk......', 'kkkk....', 'kkkkkk..', 'kkkkkkkk', 'kkkkkk..', 'kkkk....', 'kk......', '........'],
    ratio: ['kk....kk', 'kk...kk.', '.kk.kk..', '..kk....', '..kk....', '.kk.kk..', 'kk...kk.', 'kk....kk'],
    hearth: ['...rr...', '..roor..', '.roooor.', 'rooooorr', '.kkkkkk.', '..kwwk..', '..kwwk..', '..kkkk..'],
    seed: ['...gg...', '..gggg..', '.gggggg.', '..gggg..', '...gg...', '..kkkk..', '.kkkkkk.', '..kkkk..'],
    vault: ['kkkkkkkk', 'kwwwwwwk', 'kwkkkwwk', 'kwk..kwk', 'kwkkkwwk', 'kwwwwwwk', 'kkkkkkkk', '........'],
    embers: ['........', '...r....', '..ror...', '.rooor..', '..ror...', '...r....', '..kkkk..', '.kkkkkk.'],
    lucky: ['...yy...', '..ywwy..', '.ywyywy.', '..ywwy..', '...yy...', '..y..y..', '.y....y.', 'y......y'],
    crumbs: ['........', '..kk.kk.', '.kwwkwwk', '.kwwkwwk', '..kk.kk.', '........', '..kkkk..', '........'],
    charter: ['kkkkkkkk', 'kyyyywwk', 'kyyyywwk', 'kkkkkkkk', 'kwwkyyyk', 'kwwkyyyk', 'kkkkkkkk', '........'],
    palette: ['rrbbyygg', 'rrbbyygg', 'rrbbyygg', '........', 'kkkkkkkk', 'kwwwwwwk', 'kwwwwwwk', 'kkkkkkkk'],
    dragon: ['kk....kk', '.kk..kk.', '..kkkk..', '.kwwwk..', 'kwwwwwwk', '.kkkkkk.', '..k..k..', '.kk..kk.'],
    keep: ['kkkkkkkk', 'k......k', 'k.yyyy.k', 'k.ywwy.k', 'k.yyyy.k', 'k......k', 'kkkkkkkk', 'kkkkkkkk'],
    undo: ['..kkkk..', '.kk.....', 'kk.yyyy.', 'kk.y..y.', '.kk.yy..', '..kkkk..', '........', '........'],
    swap: ['kk....kk', '.kk..kk.', '..kkkk..', '...kk...', '..kkkk..', '.kk..kk.', 'kk....kk', '........'],
    del: ['kk....kk', '.kk..kk.', '..kkkk..', '...kk...', '...kk...', '...kk...', '..kkkk..', '.kkkkkk.'],
    meter: ['kkkkkkkk', 'k......k', 'k.yyyy.k', 'k.yyyy.k', 'k......k', 'kkkkkkkk', '........', '........'],
    buy: ['kkkkkkkk', 'kwwwwwwk', 'kwyyyywk', 'kwwwwwwk', 'kkkkkkkk', '..k..k..', '..k..k..', '.kkkkkk.'],
    achieve: ['...yy...', '..yyyy..', '.yykkyy.', 'yyyyyyyy', '.yykkyy.', '..yyyy..', '...yy...', '..kkkk..'],
    jam: ['kkkkkkkk', 'krrrrrrk', 'kr.rr.rk', 'krrrrrrk', 'kr.rr.rk', 'krrrrrrk', 'kkkkkkkk', '........'],
    wiki: ['kkkkkkkk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kwkkkwwk', 'kkkkkkkk'],
    ingot: ['........', '..yyyy..', '.yooooy.', 'yooyyooy', 'yooyyooy', '.yooooy.', '..yyyy..', '........'],
    chronicle: ['kkkkkkkk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kwkkkwwk', 'kwwwwwwk', 'kwwwwwwk', 'kkkkkkkk'],
    remnant: ['........', '..kkkk..', '.kwwwwk.', 'kwwyywwk', '.kwwwwk.', '..kkkk..', '...kk...', '..kkkk..']
  };

  function svg(id) {
    const rows = ART[id] || ART.flux;
    const n = rows.length;
    let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" class="px" aria-hidden="true">';
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const col = PAL[rows[y][x]];
        if (!col) continue;
        out += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="' + col + '"/>';
      }
    }
    return out + '</svg>';
  }

  R.icons = { svg: svg, ART: ART };
})(typeof globalThis !== 'undefined' ? globalThis : this);
