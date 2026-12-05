(function (global) {
  'use strict';

  const XM = (global.XingMeng = global.XingMeng || {});

  class ParticleSystem {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.beams = [];
      this.rings = [];
      this.zaps = [];
      this.running = false;
      this.rafId = null;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      this.width = rect.width || 1;
      this.height = rect.height || 1;
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    _ensureLoop() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this._update(dt);
        this._draw();
        if (this.particles.length || this.beams.length || this.rings.length || this.zaps.length) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.running = false;
          this.ctx.clearRect(0, 0, this.width, this.height);
        }
      };
      this.rafId = requestAnimationFrame(tick);
    }

    clear() {
      this.particles = [];
      this.beams = [];
      this.rings = [];
      this.zaps = [];
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    spawnBurst(x, y, color, count = 12, kind = 'star') {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = 75 + Math.random() * 175;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 35,
          size: 4 + Math.random() * 6,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0.48 + Math.random() * 0.28,
          maxLife: 0.76,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 10,
          gravity: 260,
          kind,
        });
      }
      this._ensureLoop();
    }

    spawnIceShards(x, y) {
      const colors = ['#e0f2fe', '#bae6fd', '#7dd3fc', '#ffffff'];
      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 160;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 4 + Math.random() * 5,
          color: colors[i % colors.length],
          life: 0.55 + Math.random() * 0.25,
          maxLife: 0.8,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 12,
          gravity: 340,
          kind: 'diamond',
        });
      }
      this._ensureLoop();
    }

    spawnLaser(orientation, x, y, color) {
      this.beams.push({
        orientation,
        x,
        y,
        color: color || '#38bdf8',
        life: 0.36,
        maxLife: 0.36,
      });
      this._ensureLoop();
    }

    spawnShockwave(x, y, maxRadius, color) {
      this.rings.push({
        x,
        y,
        radius: 14,
        maxRadius: maxRadius || 120,
        color: color || '#fbbf24',
        life: 0.42,
        maxLife: 0.42,
      });
      this.spawnBurst(x, y, color || '#fbbf24', 22, 'star');
      this._ensureLoop();
    }

    spawnRainbowZaps(fromX, fromY, targets, color) {
      targets.forEach((pt) => {
        this.zaps.push({
          x1: fromX,
          y1: fromY,
          x2: pt.x,
          y2: pt.y,
          color: color || '#ff5c7c',
          life: 0.42,
          maxLife: 0.42,
        });
        this.spawnBurst(pt.x, pt.y, color || '#facc15', 10, 'star');
      });
      this.spawnShockwave(fromX, fromY, 95, '#facc15');
      this._ensureLoop();
    }

    spawnConfetti(count = 75) {
      const palette = ['#ff5c7c', '#fbbf24', '#34d399', '#38bdf8', '#c084fc', '#fb7185', '#fde047'];
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: -15 - Math.random() * 90,
          vx: (Math.random() - 0.5) * 140,
          vy: 110 + Math.random() * 190,
          size: 5 + Math.random() * 6,
          color: palette[i % palette.length],
          life: 1.8 + Math.random() * 1.4,
          maxLife: 3.2,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 9,
          gravity: 120,
          kind: i % 3 === 0 ? 'star' : 'confetti',
        });
      }
      this._ensureLoop();
    }

    _update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.radius = 16 + (r.maxRadius - 16) * (1 - Math.pow(1 - t, 3));
      }

      for (let i = this.zaps.length - 1; i >= 0; i--) {
        this.zaps[i].life -= dt;
        if (this.zaps[i].life <= 0) this.zaps.splice(i, 1);
      }
    }

    _drawStar(ctx, r) {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const outer = (i * 2 * Math.PI) / 5 - Math.PI / 2;
        const inner = outer + Math.PI / 5;
        if (i === 0) ctx.moveTo(Math.cos(outer) * r, Math.sin(outer) * r);
        else ctx.lineTo(Math.cos(outer) * r, Math.sin(outer) * r);
        ctx.lineTo(Math.cos(inner) * r * 0.45, Math.sin(inner) * r * 0.45);
      }
      ctx.closePath();
      ctx.fill();
    }

    _draw() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Beams
      this.beams.forEach((b) => {
        const alpha = Math.max(0, b.life / b.maxLife);
        const thickness = 26 * alpha + 6;
        ctx.save();
        ctx.globalAlpha = alpha * 0.85;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.fillStyle = b.color;
        if (b.orientation === 'row') {
          ctx.fillRect(0, b.y - thickness / 2, this.width, thickness);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, b.y - thickness * 0.24, this.width, thickness * 0.48);
        } else {
          ctx.fillRect(b.x - thickness / 2, 0, thickness, this.height);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(b.x - thickness * 0.24, 0, thickness * 0.48, this.height);
        }
        ctx.restore();
      });

      // Shockwave rings
      this.rings.forEach((r) => {
        const alpha = Math.max(0, r.life / r.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 8 * alpha + 2;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.82, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });

      // Rainbow lightning zaps
      this.zaps.forEach((z) => {
        const alpha = Math.max(0, z.life / z.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        const grad = ctx.createLinearGradient(z.x1, z.y1, z.x2, z.y2);
        grad.addColorStop(0, '#fde047');
        grad.addColorStop(0.5, z.color);
        grad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 6 * alpha + 2;
        ctx.lineCap = 'round';
        ctx.shadowColor = z.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(z.x1, z.y1);
        const mx = (z.x1 + z.x2) / 2 + (Math.random() - 0.5) * 26;
        const my = (z.y1 + z.y2) / 2 + (Math.random() - 0.5) * 26;
        ctx.quadraticCurveTo(mx, my, z.x2, z.y2);
        ctx.stroke();
        ctx.restore();
      });

      // Particles
      this.particles.forEach((p) => {
        const alpha = Math.min(1, p.life / (p.maxLife * 0.55));
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.kind === 'star') {
          this._drawStar(ctx, p.size);
        } else if (p.kind === 'diamond') {
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.7, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.7, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.35, p.size * 1.2, p.size * 0.7);
        }
        ctx.restore();
      });
    }
  }

  XM.ParticleSystem = ParticleSystem;
})(window);
