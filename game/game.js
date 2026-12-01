// game.js — VOID HARVEST core: states, loop, waves, collisions, scoring.
// One rule to learn: dodge the magenta rocks, grab the gold cores, and
// chain pickups fast to raise the combo. Risk pays: flying close to a rock
// scores a GRAZE bonus, and big rocks split when shot.
import {
  WORLD_W, WORLD_H, clamp, dist2, mulberry32,
  Starfield, Ship, ParticleBurst,
  makeRock, makeCore, makeBolt, makePowerup,
  drawRock, drawCore, drawBolt, drawPowerup,
} from './entities.js';

const COMBO_WINDOW = 3.0;
const MAX_COMBO = 8;

export class VoidHarvestGame {
  constructor(canvas, sound, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = sound;
    this.hooks = hooks;
    this.state = 'title';
    this.score = 0;
    this.best = 0;
    this.lives = 3;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.comboChain = 0;
    this.shield = false;
    this.rapidUntil = 0;
    this.magnetUntil = 0;
    this.keys = new Set();
    this.mouse = { x: WORLD_W / 2, y: WORLD_H - 120, active: false, down: false };
    this.ship = new Ship();
    this.rocks = [];
    this.cores = [];
    this.bolts = [];
    this.powerups = [];
    this.bursts = [];
    this.stars = new Starfield(Math.random);
    this.spawnTimer = 0;
    this.coreTimer = 0;
    this.fireTimer = 0;
    this.waveTimer = 0;
    this.waveGoal = 0;
    this.waveKills = 0;
    this.shake = 0;
    this.now = 0;
    this.last = 0;
    this.raf = 0;
    this.random = Math.random;
    this.toastTimer = null;
    this.deathCause = '';
  }

  start() {
    this.state = 'playing';
    this.score = 0;
    this.lives = 3;
    this.wave = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.comboChain = 0;
    this.shield = false;
    this.rapidUntil = 0;
    this.magnetUntil = 0;
    this.ship.reset();
    this.rocks = [];
    this.cores = [];
    this.bolts = [];
    this.powerups = [];
    this.bursts = [];
    this.spawnTimer = 0;
    this.coreTimer = 1.2;
    this.fireTimer = 0;
    this.waveTimer = 0;
    this.waveKills = 0;
    this.waveGoal = this.waveTarget(1);
    this.shake = 0;
    this.hooks.setOverlay(null);
    this.hooks.updateHud(this);
    this.sound.ensure();
    this.sound.startMusic();
    this.showToast(`WAVE 1 — HARVEST!`);
  }

  waveTarget(wave) {
    return 6 + wave * 4;
  }

  beginWave(wave) {
    this.wave = wave;
    this.waveKills = 0;
    this.waveGoal = this.waveTarget(wave);
    this.waveTimer = 0;
    this.showToast(`WAVE ${wave}`);
    this.sound.waveClear();
    this.hooks.updateHud(this);
  }

  gameOver(cause) {
    this.state = 'gameover';
    this.deathCause = cause;
    if (this.score > this.best) this.best = this.score;
    this.sound.stopMusic();
    this.sound.gameOver();
    this.hooks.updateHud(this);
    this.hooks.showGameOver(this.score, this.best, this.wave, cause);
  }

  showToast(text) {
    this.hooks.showToast(text);
    if (this.toastTimer) globalThis.clearTimeout(this.toastTimer);
    this.toastTimer = globalThis.setTimeout(() => this.hooks.showToast(''), 1400);
  }

  addScore(base, label) {
    const gained = base * this.combo;
    this.score += gained;
    if (label) this.showToast(`${label} +${gained}`);
    this.hooks.updateHud(this);
    return gained;
  }

  bumpCombo() {
    this.comboChain += 1;
    this.comboTimer = COMBO_WINDOW;
    this.combo = Math.min(MAX_COMBO, 1 + Math.floor(this.comboChain / 2));
    this.hooks.updateHud(this);
  }

  spawnRock(big) {
    this.rocks.push(makeRock(this.random, this.wave, big));
  }

  spawnCore(x, y) {
    this.cores.push(makeCore(this.random, x, y));
  }

  fireBolt() {
    if (this.state !== 'playing') return;
    const rate = this.now < this.rapidUntil ? 0.11 : 0.22;
    if (this.now - this.fireTimer < rate) return;
    this.fireTimer = this.now;
    this.bolts.push(makeBolt(this.ship.x - 10, this.ship.y - 8));
    this.bolts.push(makeBolt(this.ship.x + 10, this.ship.y - 8));
    this.sound.shoot();
  }

  loseLife(cause) {
    if (this.now < this.ship.invulnerableUntil) return;
    if (this.shield) {
      this.shield = false;
      this.ship.invulnerableUntil = this.now + 2;
      this.bursts.push(new ParticleBurst(this.ship.x, this.ship.y, '#39ff9c', 26, 260));
      this.showToast('SHIELD ABSORBED IT!');
      this.sound.explodeSmall();
      this.hooks.updateHud(this);
      return;
    }
    this.lives -= 1;
    this.combo = 1;
    this.comboChain = 0;
    this.comboTimer = 0;
    this.shake = 14;
    this.bursts.push(new ParticleBurst(this.ship.x, this.ship.y, '#ff4d6d', 42, 340));
    this.bursts.push(new ParticleBurst(this.ship.x, this.ship.y, '#1de9ff', 24, 220));
    this.sound.hurt();
    this.hooks.updateHud(this);
    if (this.lives <= 0) {
      this.gameOver(cause);
    } else {
      this.ship.invulnerableUntil = this.now + 2.5;
      this.ship.x = WORLD_W / 2;
      this.ship.y = WORLD_H - 90;
      this.ship.vx = 0;
      this.ship.vy = 0;
    }
  }

  collectCore(core) {
    core.dead = true;
    this.bumpCombo();
    this.addScore(100, null);
    this.bursts.push(new ParticleBurst(core.x, core.y, '#ffd319', 14, 180));
    this.sound.collect(this.comboChain);
    if (this.comboChain % 6 === 0) {
      this.spawnPowerup(core.x, core.y);
    }
  }

  spawnPowerup(x, y) {
    this.powerups.push(makePowerup(this.random, clamp(x, 30, WORLD_W - 30), y));
  }

  applyPowerup(p) {
    p.dead = true;
    this.sound.powerup();
    if (p.type === 'shield') {
      this.shield = true;
      this.showToast('SHIELD UP!');
    } else if (p.type === 'rapid') {
      this.rapidUntil = this.now + 8;
      this.showToast('RAPID FIRE 8s!');
    } else {
      this.magnetUntil = this.now + 8;
      this.showToast('CORE MAGNET 8s!');
    }
    this.hooks.updateHud(this);
  }

  destroyRock(rock, byBolt) {
    rock.dead = true;
    this.waveKills += 1;
    const color = rock.big ? '#ff2d95' : '#ff5c39';
    this.bursts.push(new ParticleBurst(rock.x, rock.y, color, rock.big ? 34 : 18, rock.big ? 300 : 220));
    if (rock.big) {
      this.sound.explodeBig();
      this.addScore(50, null);
      for (let i = 0; i < 2; i++) {
        const small = makeRock(this.random, this.wave, false);
        small.x = clamp(rock.x + (i === 0 ? -24 : 24), 20, WORLD_W - 20);
        small.y = rock.y;
        small.vy = rock.vy * 0.9;
        this.rocks.push(small);
      }
      if (this.random() < 0.35) this.spawnCore(rock.x, rock.y);
    } else {
      this.sound.explodeSmall();
      this.addScore(25, null);
      if (this.random() < 0.12) this.spawnCore(rock.x, rock.y);
    }
    if (byBolt && this.random() < 0.06) this.spawnPowerup(rock.x, rock.y);
  }

  update(dt) {
    this.now += dt;
    this.stars.update(dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboChain = 0;
        this.hooks.updateHud(this);
      }
    }
    if (this.state !== 'playing') {
      for (const b of this.bursts) b.update(dt);
      this.bursts = this.bursts.filter((b) => !b.done);
      return;
    }

    // Spawning: rocks get denser and faster every wave; cores keep flowing.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.28, 0.95 - this.wave * 0.07) * (0.7 + this.random() * 0.6);
      this.spawnRock(this.random() < 0.3 + this.wave * 0.02);
    }
    this.coreTimer -= dt;
    if (this.coreTimer <= 0) {
      this.coreTimer = 1.4 + this.random() * 1.2;
      this.spawnCore();
    }

    // Firing while space or mouse is held.
    if (this.keys.has(' ') || this.mouse.down) this.fireBolt();

    this.ship.steer(this.keys, this.mouse, dt);

    // Bolts.
    for (const b of this.bolts) b.y += b.vy * dt;
    this.bolts = this.bolts.filter((b) => b.y > -20 && !b.dead);

    // Rocks drift and tumble.
    for (const r of this.rocks) {
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.rot += r.spin * dt;
      if (r.x < -r.radius - 10) r.x = WORLD_W + r.radius;
      if (r.x > WORLD_W + r.radius + 10) r.x = -r.radius;
      if (r.y > WORLD_H + r.radius + 20) {
        r.dead = true;
        if (r.big) this.waveKills += 1;
      }
    }

    // Cores drift down; the magnet pulls them in.
    for (const c of this.cores) {
      if (this.now < this.magnetUntil) {
        const dx = this.ship.x - c.x;
        const dy = this.ship.y - c.y;
        const d = Math.hypot(dx, dy) || 1;
        c.x += (dx / d) * 320 * dt;
        c.y += (dy / d) * 320 * dt;
      } else {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      }
      if (c.y > WORLD_H + 24) c.dead = true;
    }

    // Power-ups drift down.
    for (const p of this.powerups) {
      p.y += p.vy * dt;
      if (p.y > WORLD_H + 24) p.dead = true;
    }

    // Bolt hits a rock.
    for (const b of this.bolts) {
      for (const r of this.rocks) {
        if (r.dead || b.dead) continue;
        const rr = r.radius + b.radius;
        if (dist2(b.x, b.y, r.x, r.y) < rr * rr) {
          b.dead = true;
          r.hp -= 1;
          if (r.hp <= 0) this.destroyRock(r, true);
          else this.bursts.push(new ParticleBurst(b.x, b.y, '#aef7ff', 6, 140));
          break;
        }
      }
    }

    // Ship touches a rock: clear cause of death, shown on the game-over screen.
    for (const r of this.rocks) {
      if (r.dead) continue;
      const rr = r.radius + this.ship.radius - 6;
      if (dist2(this.ship.x, this.ship.y, r.x, r.y) < rr * rr) {
        this.destroyRock(r, false);
        this.loseLife('Smashed by a void rock.');
        break;
      }
      // Near miss: flying close to a rock pays a GRAZE bonus.
      if (!r.grazed) {
        const grazeR = r.radius + this.ship.radius + 26;
        if (dist2(this.ship.x, this.ship.y, r.x, r.y) < grazeR * grazeR) {
          r.grazed = true;
          this.addScore(25, 'GRAZE');
          this.sound.graze();
        }
      }
    }

    // Ship collects a core.
    for (const c of this.cores) {
      if (c.dead) continue;
      const rr = c.radius + this.ship.radius + 4;
      if (dist2(this.ship.x, this.ship.y, c.x, c.y) < rr * rr) this.collectCore(c);
    }

    // Ship grabs a power-up.
    for (const p of this.powerups) {
      if (p.dead) continue;
      const rr = p.radius + this.ship.radius + 4;
      if (dist2(this.ship.x, this.ship.y, p.x, p.y) < rr * rr) this.applyPowerup(p);
    }

    this.rocks = this.rocks.filter((r) => !r.dead);
    this.cores = this.cores.filter((c) => !c.dead);
    this.powerups = this.powerups.filter((p) => !p.dead);
    for (const b of this.bursts) b.update(dt);
    this.bursts = this.bursts.filter((b) => !b.done);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 40);

    // Wave cleared: bonus, then the next wave.
    if (this.waveKills >= this.waveGoal) {
      const bonus = 200 + this.wave * 100;
      this.score += bonus;
      this.showToast(`WAVE ${this.wave} CLEAR  +${bonus}`);
      this.hooks.updateHud(this);
      this.beginWave(this.wave + 1);
    }
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, '#0a0a2e');
    grad.addColorStop(0.55, '#050514');
    grad.addColorStop(1, '#160a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    this.stars.draw(ctx);

    // Danger tint: the lower half glows red when rocks crowd the ship.
    for (const r of this.rocks) drawRock(ctx, r);
    for (const c of this.cores) drawCore(ctx, c, this.now);
    for (const p of this.powerups) drawPowerup(ctx, p, this.now);
    for (const b of this.bolts) drawBolt(ctx, b);
    for (const burst of this.bursts) burst.draw(ctx);

    if (this.state === 'playing' || this.state === 'paused') {
      this.ship.draw(ctx, this.now);
      if (this.shield) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(this.ship.x, this.ship.y, 30 + Math.sin(this.now * 5) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(57, 255, 156, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#39ff9c';
        ctx.shadowBlur = 14;
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();

    if (this.state === 'paused') {
      ctx.save();
      ctx.fillStyle = 'rgba(3, 3, 12, 0.6)';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.fillStyle = '#1de9ff';
      ctx.font = '900 54px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#1de9ff';
      ctx.shadowBlur = 24;
      ctx.fillText('PAUSED', WORLD_W / 2, WORLD_H / 2 - 8);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#cfe8ff';
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText('Press P to resume — score, wave and ships are kept', WORLD_W / 2, WORLD_H / 2 + 30);
      ctx.restore();
    }
  }

  loop = (t) => {
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0.016);
    this.last = t;
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  run() {
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // Deterministic staged scenes for screenshots (?shot=play / gameover / start).
  stageShot(mode) {
    const lateGame = mode === 'play2';
    this.random = mulberry32(lateGame ? 777001 : 20261201);
    this.stars = new Starfield(this.random);
    if (mode === 'gameover') {
      this.score = 3120;
      this.best = 3120;
      this.lives = 0;
      this.wave = 4;
      this.combo = 1;
      this.state = 'gameover';
      this.hooks.updateHud(this);
      this.hooks.showGameOver(3120, 3120, 4, 'Smashed by a void rock.');
      return;
    }
    // A busy mid-game frame: wave 3, a combo running, rocks, cores and bolts.
    // play2 stages a harder late-game frame: wave 5, one ship left, shield up.
    this.state = 'playing';
    this.score = lateGame ? 5120 : 2450;
    this.lives = lateGame ? 1 : 2;
    this.wave = lateGame ? 5 : 3;
    this.combo = lateGame ? 6 : 4;
    this.comboChain = lateGame ? 11 : 7;
    this.comboTimer = 2.2;
    this.waveKills = lateGame ? 14 : 9;
    this.waveGoal = this.waveTarget(this.wave);
    this.ship.x = lateGame ? 300 : 480;
    this.ship.y = lateGame ? 470 : 430;
    this.ship.vx = 0;
    this.ship.vy = 0;
    this.shield = lateGame;
    this.rocks = [];
    this.cores = [];
    this.bolts = [];
    this.powerups = [];
    this.bursts = [];
    const rockCount = lateGame ? 14 : 9;
    for (let i = 0; i < rockCount; i++) this.spawnRock(i % 3 === 0);
    this.rocks[0].y = 120; this.rocks[0].x = 300;
    this.rocks[1].y = 210; this.rocks[1].x = 640;
    this.rocks[2].y = 90; this.rocks[2].x = 520;
    this.rocks[3].y = 300; this.rocks[3].x = 180;
    this.rocks[4].y = 160; this.rocks[4].x = 800;
    for (let i = 0; i < 6; i++) this.spawnCore();
    this.cores[0].x = 430; this.cores[0].y = 350;
    this.cores[1].x = 560; this.cores[1].y = 300;
    this.cores[2].x = 380; this.cores[2].y = 210;
    this.bolts.push(makeBolt(470, 380));
    this.bolts.push(makeBolt(500, 330));
    this.bursts.push(new ParticleBurst(640, 210, '#ff2d95', 20, 260));
    this.powerups.push(makePowerup(this.random, 700, 180, 'shield'));
    this.hooks.updateHud(this);
    this.showToast(lateGame ? 'COMBO ×6 — LAST SHIP!' : 'COMBO ×4');
    this.random = Math.random;
  }
}
