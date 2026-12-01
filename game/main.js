// main.js — boot and wiring for VOID HARVEST: input, HUD, overlays,
// pause, mute, restart, and the ?shot= staged scenes used for screenshots.
import { SoundBank } from './audio.js';
import { VoidHarvestGame } from './game.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const toastEl = document.getElementById('toast');
const scoreEl = document.getElementById('score');
const waveEl = document.getElementById('wave');
const livesEl = document.getElementById('lives');
const comboEl = document.getElementById('combo');
const shieldEl = document.getElementById('shield-note');

const sound = new SoundBank();

function hearts(n) {
  return n > 0 ? '♥ '.repeat(n).trim() : '—';
}

const hooks = {
  updateHud(game) {
    scoreEl.textContent = String(game.score);
    waveEl.textContent = String(game.wave);
    livesEl.textContent = hearts(game.lives);
    comboEl.textContent = `COMBO ×${game.combo}`;
    comboEl.classList.toggle('hot', game.combo >= 4);
    const notes = [];
    if (game.shield) notes.push('SHIELD');
    if (game.now < game.rapidUntil) notes.push('RAPID');
    if (game.now < game.magnetUntil) notes.push('MAGNET');
    shieldEl.textContent = notes.join(' · ');
  },
  showToast(text) {
    toastEl.textContent = text;
    toastEl.classList.toggle('show', text.length > 0);
  },
  setOverlay(html) {
    if (html === null) {
      overlay.classList.add('hidden');
      overlay.innerHTML = '';
    } else {
      overlay.innerHTML = html;
      overlay.classList.remove('hidden');
    }
  },
  showGameOver(score, best, wave, cause) {
    hooks.setOverlay(
      `<h1 class="pink">GAME OVER</h1>` +
      `<h2>${cause}</h2>` +
      `<p>FINAL SCORE</p>` +
      `<div class="final-score">${score}</div>` +
      `<p class="best-line">BEST ${best} &nbsp;·&nbsp; REACHED WAVE ${wave}</p>` +
      `<p><b>ENTER</b> — fly again &nbsp;·&nbsp; <b>R</b> — instant restart</p>` +
      `<p class="keys">Dodge the magenta rocks · collect gold cores · chain pickups for combo · graze rocks for bonus</p>`,
    );
  },
};

function showTitle() {
  hooks.setOverlay(
    `<h1>VOID HARVEST</h1>` +
    `<h2>A NEON ARCADE HARVEST</h2>` +
    `<p>Dodge the <b>magenta void rocks</b>. Blast them apart.<br>` +
    `Collect <b>gold cores</b> — chain them fast to raise your combo up to ×8.<br>` +
    `Graze a rock for a bonus. Survive the waves. 3 ships.</p>` +
    `<p><b>ENTER</b> — launch &nbsp;·&nbsp; <b>WASD / arrows</b> fly &nbsp;·&nbsp; <b>SPACE</b> fire &nbsp;·&nbsp; <b>MOUSE</b> steer</p>` +
    `<p class="keys">P pause · M sound · R restart · S / R / M power-ups drop from cores</p>`,
  );
}

const game = new VoidHarvestGame(canvas, sound, hooks);

function startGame() {
  sound.ensure();
  game.start();
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
    e.preventDefault();
  }
  if (key === 'enter') {
    if (game.state === 'title' || game.state === 'gameover') startGame();
    return;
  }
  if (key === 'r') {
    if (game.state === 'playing' || game.state === 'paused' || game.state === 'gameover') startGame();
    return;
  }
  if (key === 'p') {
    if (game.state === 'playing') {
      game.state = 'paused';
      sound.stopMusic();
    } else if (game.state === 'paused') {
      game.state = 'playing';
      sound.startMusic();
    }
    return;
  }
  if (key === 'm') {
    sound.ensure();
    sound.setMuted(!sound.muted);
    return;
  }
  game.keys.add(key);
});

window.addEventListener('keyup', (e) => {
  game.keys.delete(e.key.toLowerCase());
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((e.clientX - rect.left) / rect.width) * 960;
  game.mouse.y = ((e.clientY - rect.top) / rect.height) * 600;
  game.mouse.active = true;
});

canvas.addEventListener('mousedown', (e) => {
  sound.ensure();
  if (game.state === 'title' || game.state === 'gameover') {
    startGame();
    return;
  }
  game.mouse.down = true;
  const rect = canvas.getBoundingClientRect();
  game.mouse.x = ((e.clientX - rect.left) / rect.width) * 960;
  game.mouse.y = ((e.clientY - rect.top) / rect.height) * 600;
  game.mouse.active = true;
});

window.addEventListener('mouseup', () => {
  game.mouse.down = false;
});

// Screenshot staging: ?shot=play stages a busy mid-game frame,
// ?shot=play2 a harder late-game frame, ?shot=gameover stages the
// game-over screen, anything else is the title.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot === 'play' || shot === 'play2' || shot === 'gameover') {
  game.stageShot(shot);
  hooks.setOverlay(null);
  if (shot === 'gameover') hooks.showGameOver(3120, 3120, 4, 'Smashed by a void rock.');
  game.run();
} else {
  showTitle();
  hooks.updateHud(game);
  game.run();
}
