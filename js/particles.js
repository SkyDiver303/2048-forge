/* Full-viewport sparks. Coordinates are viewport pixels, matching a fixed canvas. */
(function (root) {
  'use strict';

  const GF = root.GF || (root.GF = {});

  function Field(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.parts = [];
    this.w = 1;
    this.h = 1;
  }

  Field.prototype.resize = function () {
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = Math.max(1, root.innerWidth || 1);
    const h = Math.max(1, root.innerHeight || 1);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  };

  Field.prototype.burst = function (x, y, colors, magnitude) {
    const mag = magnitude || 1;
    const n = Math.max(5, Math.round(7 + mag * 1.5));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (55 + Math.random() * 120) * (1 + mag * 0.06);
      this.parts.push({
        x: x,
        y: y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 28,
        life: 0.38 + Math.random() * 0.38,
        age: 0,
        size: 1.6 + Math.random() * 2.4 + mag * 0.22,
        color: colors[i % colors.length]
      });
    }
    if (this.parts.length > 700) this.parts.splice(0, this.parts.length - 700);
  };

  Field.prototype.tick = function (dt) {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.w, this.h);
    if (!this.parts.length) return;
    const next = [];
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 90 * dt;
      const t = p.age / p.life;
      ctx.globalAlpha = (1 - t) * 0.95;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, p.size * (1 - t * 0.45)), 0, Math.PI * 2);
      ctx.fill();
      next.push(p);
    }
    ctx.globalAlpha = 1;
    this.parts = next;
  };

  Field.prototype.clear = function () {
    this.parts = [];
    if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h);
  };

  GF.particles = { Field: Field };
})(typeof globalThis !== 'undefined' ? globalThis : this);
