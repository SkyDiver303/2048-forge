/* Lore progress. No DOM. Fragments, thoughts, and Remnants live on the save. */
(function (root) {
  'use strict';
  const GF = root.GF || (root.GF = {});

  function catalog() {
    return (GF.registry && GF.registry.lore) || { fragments: [], guilds: {}, remnants: [], upgradeLore: {}, thoughts: {} };
  }

  function ensure(state) {
    if (!state.lore || typeof state.lore !== 'object') {
      state.lore = { found: {}, log: [], thought: catalog().thoughts.start || '', endingSeen: false, kilnRolls: 0 };
    }
    if (!state.lore.found || typeof state.lore.found !== 'object') state.lore.found = {};
    if (!Array.isArray(state.lore.log)) state.lore.log = [];
    if (!state.remnants || typeof state.remnants !== 'object') state.remnants = {};
    return state.lore;
  }

  function stageOpen(state, part) {
    const prestiges = state.prestiges || 0;
    const boards = (state.boards || []).length;
    if (part <= 3) return true;
    if (part === 4) return prestiges >= 1;
    if (part === 5) return prestiges >= 4;
    if (part >= 6) return prestiges >= 5 && boards >= 15;
    return false;
  }

  function fragmentById(id) {
    const list = catalog().fragments;
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function canFind(state, frag) {
    if (!frag || !stageOpen(state, frag.part)) return false;
    if (frag.needPrestige && (state.prestiges || 0) < frag.needPrestige) return false;
    if (frag.event === 'ending' && !(state.lore && state.lore.endingSeen)) return false;
    if (frag.event === 'whole' && (state.boards || []).length < 15) return false;
    return true;
  }

  function shortThought(text) {
    const line = String(text || '').replace(/\s+/g, ' ').trim();
    if (line.length <= 42) return line;
    return '';
  }

  function speak(state, text, thought) {
    const lore = ensure(state);
    if (!text) return;
    const shown = shortThought(thought || text);
    if (shown) lore.thought = shown;
    lore.log.push(text);
    if (lore.log.length > 60) lore.log = lore.log.slice(lore.log.length - 60);
  }

  function reveal(state, id) {
    const lore = ensure(state);
    const frag = fragmentById(id);
    if (!frag || lore.found[id] || !canFind(state, frag)) return null;
    lore.found[id] = 1;
    lore.log.push(frag.title + '. ' + frag.text);
    if (lore.log.length > 60) lore.log = lore.log.slice(lore.log.length - 60);
    lore.thought = shortThought(catalog().thoughts[frag.event] || frag.title) || frag.title;
    return frag;
  }

  function revealEvent(state, event) {
    const list = catalog().fragments;
    let found = null;
    for (let i = 0; i < list.length; i++) {
      if (list[i].event === event) {
        const got = reveal(state, list[i].id);
        if (got) found = got;
      }
    }
    return found;
  }

  function note(state, kind, detail, rng) {
    ensure(state);
    const thoughts = catalog().thoughts;
    if (kind === 'start') {
      speak(state, thoughts.start);
      reveal(state, 'ash');
      return;
    }
    if (kind === 'merge') {
      if (!state.lore.found.law) {
        speak(state, thoughts.merge);
        reveal(state, 'law');
      }
      if (detail && detail.kiln && Math.random() < 0.08) {
        state.lore.kilnRolls = (state.lore.kilnRolls || 0) + 1;
        speak(state, thoughts.kiln);
        reveal(state, 'curse');
        reveal(state, 'threshold');
      }
      return;
    }
    if (kind === 'heat') {
      if (!state.lore.found.hands) {
        speak(state, thoughts.heat);
        reveal(state, 'hands');
      }
      return;
    }
    if (kind === 'restore') {
      speak(state, thoughts.restore);
      reveal(state, 'guild');
      if ((detail || 0) >= 10) reveal(state, 'ledger');
      if ((state.boards || []).length >= 15) {
        revealEvent(state, 'whole');
      }
      return;
    }
    if (kind === 'ingot') {
      speak(state, thoughts.ingot);
      reveal(state, 'ingot');
      return;
    }
    if (kind === 'keystone') {
      speak(state, thoughts.keystone);
      reveal(state, 'keystone');
      return;
    }
    if (kind === 'jam') {
      speak(state, thoughts.jam);
      reveal(state, 'jam');
      return;
    }
    if (kind === 'upgrade') {
      const line = catalog().upgradeLore[detail];
      if (line) speak(state, line, thoughts.upgrade);
      return;
    }
    if (kind === 'prestige') {
      speak(state, 'The forge has gone cold ' + (state.prestiges || 0) + ' times.', thoughts.prestige);
      revealEvent(state, 'prestige');
      return;
    }
    if (kind === 'ending') {
      state.lore.endingSeen = true;
      speak(state, thoughts.ending);
      reveal(state, 'last-return');
    }
  }

  function grantRemnant(state) {
    ensure(state);
    const list = catalog().remnants;
    for (let i = 0; i < list.length; i++) {
      if (!state.remnants[list[i].key]) {
        state.remnants[list[i].key] = 1;
        speak(state, 'I dug up a ' + list[i].name + '.');
        return list[i];
      }
    }
    return null;
  }

  function remnantMult(state) {
    const owned = (state && state.remnants) || {};
    let mult = 1;
    catalog().remnants.forEach(function (item) {
      if (owned[item.key]) mult += item.bonus;
    });
    return mult;
  }

  function coldLine(state) {
    const n = (state && state.prestiges) || 0;
    return 'The forge has gone cold ' + n + ' times.';
  }

  function guildText(index) {
    return catalog().guilds[index] || '';
  }

  function upgradeLine(key) {
    if (key === 'insurance') return '';
    return catalog().upgradeLore[key] || '';
  }

  GF.lore = {
    ensure: ensure,
    note: note,
    reveal: reveal,
    grantRemnant: grantRemnant,
    remnantMult: remnantMult,
    coldLine: coldLine,
    guildText: guildText,
    upgradeLine: upgradeLine,
    stageOpen: stageOpen,
    fragmentById: fragmentById,
    catalog: catalog
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
