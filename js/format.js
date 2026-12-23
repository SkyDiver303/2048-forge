/* Number formatting for 2048 Forge: K, M, B, T, then aa, ab, ac… */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});

  function trimFixed(scaled, digits) {
    let s = scaled.toFixed(digits);
    if (s.indexOf('.') !== -1) s = s.replace(/\.?0+$/, '');
    return s;
  }

  function aaSuffix(tier) {
    const index = tier - 5;
    const first = Math.floor(index / 26) % 26;
    const second = index % 26;
    return String.fromCharCode(97 + first) + String.fromCharCode(97 + second);
  }

  function suffixForTier(tier) {
    if (tier <= 0) return '';
    if (tier === 1) return 'K';
    if (tier === 2) return 'M';
    if (tier === 3) return 'B';
    if (tier === 4) return 'T';
    return aaSuffix(tier);
  }

  /**
   * Compact number. notation "aa" (default) or "sci" (scientific from 1e15).
   * Values under 1,000 stay as whole numbers so early Flux ticks one by one.
   */
  function formatNumber(n, notation) {
    if (n == null || !isFinite(n)) return '∞';
    const sign = n < 0 ? '-' : '';
    n = Math.abs(n);
    if (n < 1000) return sign + String(Math.floor(n + 1e-9));
    if (notation === 'sci' && n >= 1e15) {
      return sign + n.toExponential(2).replace('e+', 'e');
    }
    const log = Math.log10(n);
    let tier = Math.floor(log / 3);
    let scaled = n / Math.pow(10, tier * 3);
    if (scaled >= 999.5) {
      tier += 1;
      scaled /= 1000;
    }
    const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
    return sign + trimFixed(scaled, digits) + suffixForTier(tier);
  }

  function formatTile(exp, notation) {
    const e = exp | 0;
    if (e <= 0) return '';
    if (e <= 16) return String(Math.pow(2, e));
    return formatNumber(Math.pow(2, e), notation || 'aa');
  }

  function formatSeconds(s) {
    if (!isFinite(s)) return '—';
    if (s >= 10) return trimFixed(s, 1) + 's';
    return trimFixed(s, 2) + 's';
  }

  function formatPct(p) {
    if (!isFinite(p) || p <= 0) return '0%';
    const v = p * 100;
    const digits = v >= 10 ? 0 : 1;
    return trimFixed(v, digits) + '%';
  }

  function formatDuration(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    if (m < 60) return m + 'm ' + s + 's';
    const h = Math.floor(m / 60);
    const rm = m % 60;
    if (h < 48) return h + 'h ' + rm + 'm';
    const d = Math.floor(h / 24);
    return d + 'd ' + (h % 24) + 'h';
  }

  function formatCount(n) {
    n = Math.floor(n || 0);
    if (!isFinite(n)) return '∞';
    if (Math.abs(n) < 10000) {
      const sign = n < 0 ? '-' : '';
      const digits = String(Math.abs(n));
      return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }
    return formatNumber(n);
  }

  function formatMult(m) {
    if (!isFinite(m)) return '∞';
    return '×' + trimFixed(m, m >= 10 ? 1 : 2);
  }

  GF.format = {
    formatNumber: formatNumber,
    formatTile: formatTile,
    formatSeconds: formatSeconds,
    formatPct: formatPct,
    formatDuration: formatDuration,
    formatCount: formatCount,
    formatMult: formatMult
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
