// entities.js — the moving things in VOID HARVEST: ship, rocks, cores,
// bolts, power-ups, particles and the parallax starfield. All art is drawn
// with canvas paths, no image files.
export const WORLD_W = 960;
export const WORLD_H = 600;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export class Starfield {
  constructor(random) {
    this.stars = [];
    for (let i = 0; i < 130; i++) {
      this.stars.push({
        x: random() * WORLD_W,
        y: random() * WORLD_H,
        size: 0.6 + random() * 1.8,
        speed: 12 + random() * 46,
        hue: random(),
      });
    }
  }

  update(dt) {
    for (const s of this.stars) {
      s.y += s.speed * dt;
      if (s.y > WORLD_H + 2) {
        s.y = -2;
        s.x = Math.random() * WORLD_W;
      }
    }
  }

  draw(ctx) {
    for (const s of this.stars) {
      ctx.fillStyle = s.hue < 0.6 ? '#9fd8ff' : s.hue < 0.85 ? '#ffd319' : '#ff2d95';
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(s.y * 0.05 + s.x));
      ctx.fillRect(s.x, s.y, s.size, s.size * 3);
    }
    ctx.globalAlpha = 1;
  }
}

export class Ship {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = WORLD_W / 2;
    this.y = WORLD_H - 90;
    this.vx = 0;
    this.vy = 0;
    this.radius = 16;
    this.invulnerableUntil = 0;
    this.thrust = 0;
  }

  steer(keys, mouse, dt) {
    const accel = 2600;
    let ax = 0;
    let ay = 0;
    if (keys.has('arrowleft') || keys.has('a')) ax -= 1;
    if (keys.has('arrowright') || keys.has('d')) ax += 1;
    if (keys.has('arrowup') || keys.has('w')) ay -= 1;
    if (keys.has('arrowdown') || keys.has('s')) ay += 1;
    if (ax !== 0 || ay !== 0) {
      const len = Math.hypot(ax, ay);
      this.vx += (ax / len) * accel * dt;
      this.vy += (ay / len) * accel * dt;
      this.thrust = 1;
    } else if (mouse.active) {
      const dx = mouse.x - this.x;
      const dy = mouse.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d > 6) {
        const pull = Math.min(1, d / 120) * 1500;
        this.vx += (dx / d) * pull * dt;
        this.vy += (dy / d) * pull * dt;
      }
      this.thrust = d > 24 ? 0.7 : 0;
    } else {
      this.thrust = 0;
    }
    this.vx *= Math.pow(0.12, dt);
    this.vy *= Math.pow(0.12, dt);
    this.x = clamp(this.x + this.vx * dt, 20, WORLD_W - 20);
    this.y = clamp(this.y + this.vy * dt, 20, WORLD_H - 20);
  }

  draw(ctx, now) {
    const blink = now < this.invulnerableUntil && Math.floor(now * 14) % 2 === 0;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (blink) ctx.globalAlpha = 0.3;
    if (this.thrust > 0) {
      const flame = 14 + Math.random() * 14 * this.thrust;
      ctx.beginPath();
      ctx.moveTo(-7, 14);
      ctx.lineTo(0, 14 + flame);
      ctx.lineTo(7, 14);
      ctx.closePath();
      ctx.fillStyle = '#ff9d00';
      ctx.shadowColor = '#ff6a00';
      ctx.shadowBlur = 18;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(14, 12);
    ctx.lineTo(6, 8);
    ctx.lineTo(-6, 8);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fillStyle = '#1de9ff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#1de9ff';
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd319';
    ctx.shadowColor = '#ffd319';
    ctx.fill();
    ctx.restore();
  }
}

export function makeRock(random, wave, big) {
  const radius = big ? 30 + random() * 16 : 14 + random() * 10;
  const verts = [];
  const n = 9 + Math.floor(random() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    verts.push({ a, r: radius * (0.72 + random() * 0.5) });
  }
  return {
    kind: 'rock',
    big,
    x: 30 + random() * (WORLD_W - 60),
    y: -radius - random() * 120,
    vx: (random() - 0.5) * 70,
    vy: 55 + wave * 9 + random() * 55,
    radius,
    verts,
    rot: random() * Math.PI * 2,
    spin: (random() - 0.5) * 2.4,
    hp: big ? 3 : 1,
    grazed: false,
    dead: false,
  };
}

export function makeCore(random, x, y) {
  return {
    kind: 'core',
    x: x ?? 30 + random() * (WORLD_W - 60),
    y: y ?? -20 - random() * 80,
    vx: (random() - 0.5) * 30,
    vy: 46 + random() * 40,
    radius: 11,
    phase: random() * Math.PI * 2,
    dead: false,
  };
}

export function makeBolt(x, y) {
  return { kind: 'bolt', x, y, vx: 0, vy: -620, radius: 4, dead: false };
}

export function makePowerup(random, x, y, type) {
  const types = ['shield', 'rapid', 'magnet'];
  return {
    kind: 'powerup',
    type: type ?? types[Math.floor(random() * types.length)],
    x,
    y,
    vx: 0,
    vy: 60,
    radius: 14,
    phase: random() * Math.PI * 2,
    dead: false,
  };
}

export class ParticleBurst {
  constructor(x, y, color, count, speed) {
    this.parts = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.9);
      this.parts.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.4 + Math.random() * 0.5,
        age: 0,
        size: 2 + Math.random() * 3.5,
        color,
      });
    }
  }

  get done() { return this.parts.length === 0; }

  update(dt) {
    for (const p of this.parts) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.2, dt);
      p.vy *= Math.pow(0.2, dt);
    }
    this.parts = this.parts.filter((p) => p.age < p.life);
  }

  draw(ctx) {
    for (const p of this.parts) {
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawRock(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.rot);
  ctx.beginPath();
  rock.verts.forEach((v, i) => {
    const px = Math.cos(v.a) * v.r;
    const py = Math.sin(v.a) * v.r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = '#3d0a2e';
  ctx.strokeStyle = rock.big ? '#ff2d95' : '#ff5c39';
  ctx.lineWidth = rock.big ? 3.5 : 2.5;
  ctx.shadowColor = '#ff2d95';
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 92, 57, 0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(rock.radius * 0.3, rock.radius * 0.25, rock.radius * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 45, 149, 0.5)';
  ctx.fill();
  ctx.restore();
}

export function drawCore(ctx, core, now) {
  const pulse = 1 + 0.18 * Math.sin(now * 6 + core.phase);
  ctx.save();
  ctx.translate(core.x, core.y);
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(9, -3);
  ctx.lineTo(9, 6);
  ctx.lineTo(0, 13);
  ctx.lineTo(-9, 6);
  ctx.lineTo(-9, -3);
  ctx.closePath();
  ctx.fillStyle = '#ffd319';
  ctx.strokeStyle = '#fff3b0';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#ffd319';
  ctx.shadowBlur = 22;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBolt(ctx, bolt) {
  ctx.save();
  ctx.translate(bolt.x, bolt.y);
  ctx.fillStyle = '#aef7ff';
  ctx.shadowColor = '#1de9ff';
  ctx.shadowBlur = 14;
  ctx.fillRect(-2, -12, 4, 22);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1, -10, 2, 16);
  ctx.restore();
}

export function drawPowerup(ctx, p, now) {
  const bob = Math.sin(now * 4 + p.phase) * 3;
  const colors = { shield: '#39ff9c', rapid: '#ff9d00', magnet: '#b26bff' };
  const labels = { shield: 'S', rapid: 'R', magnet: 'M' };
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0a24';
  ctx.strokeStyle = colors[p.type];
  ctx.lineWidth = 2.5;
  ctx.shadowColor = colors[p.type];
  ctx.shadowBlur = 16;
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = colors[p.type];
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[p.type], 0, 1);
  ctx.restore();
}
