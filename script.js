/* ═══════════════════════════════════════════════════════════
   NEON VOID — Cyberpunk Space Runner
   script.js
   Full game logic: loading → menu → gameplay → game over
═══════════════════════════════════════════════════════════ */

/* ─── Global State ──────────────────────────────────────── */
const STATE = {
  LOADING:  'loading',
  MENU:     'menu',
  PLAYING:  'playing',
  PAUSED:   'paused',
  GAMEOVER: 'gameover'
};
let currentState = STATE.LOADING;

/* ─── DOM References ────────────────────────────────────── */
const screens = {
  loading:  document.getElementById('loading-screen'),
  start:    document.getElementById('start-screen'),
  game:     document.getElementById('game-screen'),
  gameover: document.getElementById('gameover-screen')
};
const loadBar      = document.getElementById('load-bar');
const loadText     = document.getElementById('load-text');
const menuCanvas   = document.getElementById('menu-canvas');
const gameCanvas   = document.getElementById('game-canvas');
const goCanvas     = document.getElementById('gameover-canvas');
const hudScore     = document.getElementById('hud-score');
const hudBest      = document.getElementById('hud-best');
const goScore      = document.getElementById('go-score');
const goBest       = document.getElementById('go-best');
const goNewBest    = document.getElementById('go-new-best');
const menuBest     = document.getElementById('menu-best');
const pauseOverlay = document.getElementById('pause-overlay');

/* ─── Audio Engine (WebAudio) ───────────────────────────── */
let audioCtx = null;
function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

/* Play a quick beep-style sound */
function playSound(type) {
  try {
    const ctx = getAudio();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'fly') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.start(); osc.stop(ctx.currentTime + 0.13);
    } else if (type === 'score') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.07);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.start(); osc.stop(ctx.currentTime + 0.2);
    } else if (type === 'crash') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.35);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start(); osc.stop(ctx.currentTime + 0.4);
      // second burst
      const o2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      o2.connect(g2); g2.connect(ctx.destination);
      o2.type = 'square';
      o2.frequency.setValueAtTime(80, ctx.currentTime + 0.05);
      g2.gain.setValueAtTime(0.12, ctx.currentTime + 0.05);
      g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      o2.start(ctx.currentTime + 0.05); o2.stop(ctx.currentTime + 0.5);
    }
  } catch(e) {}
}

/* Background ambient loop */
let bgMusicNode = null;
function startBGMusic() {
  try {
    const ctx = getAudio();
    if (bgMusicNode) return;
    // Build a pulsing low-frequency drone
    const bufSize = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      // layered sine waves for ambient drone
      data[i] = (
        Math.sin(2 * Math.PI * 55  * i / ctx.sampleRate) * 0.3 +
        Math.sin(2 * Math.PI * 110 * i / ctx.sampleRate) * 0.15 +
        Math.sin(2 * Math.PI * 220 * i / ctx.sampleRate) * 0.05
      ) * 0.06;
    }
    bgMusicNode = ctx.createBufferSource();
    bgMusicNode.buffer = buf;
    bgMusicNode.loop = true;
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.4;
    bgMusicNode.connect(masterGain);
    masterGain.connect(ctx.destination);
    bgMusicNode.start();
  } catch(e) {}
}
function stopBGMusic() {
  try { if (bgMusicNode) { bgMusicNode.stop(); bgMusicNode = null; } } catch(e) {}
}

/* ─── Screen Manager ────────────────────────────────────── */
function showScreen(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('active', k === name);
  });
}

/* ─── LocalStorage Best Score ───────────────────────────── */
function getBest() { return parseInt(localStorage.getItem('neonvoid_best') || '0', 10); }
function setBest(v) { localStorage.setItem('neonvoid_best', v); }

/* ══════════════════════════════════════════════════════════
   LOADING SCREEN
══════════════════════════════════════════════════════════ */
const loadMessages = [
  'INITIALIZING SYSTEMS…',
  'CALIBRATING LASER GATES…',
  'CHARGING NEON DRIVE…',
  'LOADING CYBERPUNK ASSETS…',
  'WARMING UP REACTOR…',
  'SYNC COMPLETE — GOOD LUCK, PILOT'
];

function runLoadingScreen() {
  showScreen('loading');
  let pct = 0;
  let msgIdx = 0;
  const interval = setInterval(() => {
    pct += Math.random() * 18 + 5;
    if (pct >= 100) { pct = 100; clearInterval(interval); }
    loadBar.style.width = pct + '%';
    msgIdx = Math.floor(pct / (100 / loadMessages.length));
    loadText.textContent = loadMessages[Math.min(msgIdx, loadMessages.length - 1)];
    if (pct >= 100) {
      setTimeout(() => {
        initMenuCanvas();
        showScreen('start');
        currentState = STATE.MENU;
        updateMenuBest();
      }, 400);
    }
  }, 120);
}

function updateMenuBest() {
  menuBest.textContent = getBest();
}

/* ══════════════════════════════════════════════════════════
   MENU CANVAS — animated background
══════════════════════════════════════════════════════════ */
let menuAnimId = null;
const menuCtx = menuCanvas.getContext('2d');
const menuStars = [];
const menuParticles = [];
const menuBuildings = [];

function initMenuCanvas() {
  resizeCanvas(menuCanvas);
  generateMenuBuildings();
  generateMenuStars();
  menuAnimId && cancelAnimationFrame(menuAnimId);
  animateMenu();
}

function resizeCanvas(canvas) {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
}

function generateMenuBuildings() {
  menuBuildings.length = 0;
  const W = menuCanvas.width, H = menuCanvas.height;
  for (let i = 0; i < 22; i++) {
    menuBuildings.push({
      x: Math.random() * W,
      w: 30 + Math.random() * 80,
      h: 80 + Math.random() * (H * 0.55),
      color: Math.random() < 0.5 ? '#00f5ff' : '#ff2d78',
      speed: 0.2 + Math.random() * 0.4,
      windows: []
    });
  }
}

function generateMenuStars() {
  menuStars.length = 0;
  for (let i = 0; i < 200; i++) {
    menuStars.push({
      x: Math.random() * menuCanvas.width,
      y: Math.random() * menuCanvas.height,
      r: Math.random() * 1.5,
      speed: 0.1 + Math.random() * 0.4,
      alpha: Math.random()
    });
  }
}

function animateMenu() {
  const W = menuCanvas.width, H = menuCanvas.height;
  const ctx = menuCtx;

  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#000010');
  sky.addColorStop(0.6, '#03030a');
  sky.addColorStop(1, '#0a0020');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars
  menuStars.forEach(s => {
    s.x -= s.speed;
    if (s.x < 0) { s.x = W; s.y = Math.random() * H; }
    s.alpha = 0.4 + 0.6 * Math.abs(Math.sin(Date.now() * 0.001 + s.x));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(200,230,255,${s.alpha})`;
    ctx.fill();
  });

  // Buildings (silhouettes)
  menuBuildings.forEach(b => {
    b.x -= b.speed;
    if (b.x + b.w < 0) { b.x = W + Math.random() * 100; b.h = 80 + Math.random() * (H * 0.55); }
    const bTop = H - b.h;
    ctx.fillStyle = '#07071a';
    ctx.fillRect(b.x, bTop, b.w, b.h);
    // Neon trim
    ctx.shadowBlur = 6;
    ctx.shadowColor = b.color;
    ctx.strokeStyle = b.color.replace(')', ',0.25)').replace('rgb', 'rgba');
    ctx.lineWidth = 1;
    ctx.strokeRect(b.x, bTop, b.w, b.h);
    // Window grid
    ctx.shadowBlur = 0;
    for (let wy = bTop + 8; wy < H - 10; wy += 14) {
      for (let wx = b.x + 6; wx < b.x + b.w - 6; wx += 10) {
        if (Math.random() < 0.008) {
          // flicker
        }
        ctx.fillStyle = Math.sin(Date.now()*0.001 + wx + wy) > 0.7
          ? b.color.replace(')', ',0.7)').replace('rgb','rgba')
          : 'rgba(255,255,255,0.06)';
        ctx.fillRect(wx, wy, 4, 6);
      }
    }
    ctx.shadowBlur = 0;
  });

  // Floating particles
  if (Math.random() < 0.25) {
    menuParticles.push({
      x: Math.random() * W, y: H,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -0.5 - Math.random() * 1.2,
      life: 1, color: Math.random() < 0.5 ? '#00f5ff' : '#ff2d78',
      r: 1 + Math.random() * 2
    });
  }
  for (let i = menuParticles.length - 1; i >= 0; i--) {
    const p = menuParticles[i];
    p.x += p.vx; p.y += p.vy; p.life -= 0.005;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = p.color.replace(')', `,${p.life})`).replace('rgb','rgba');
    ctx.shadowBlur = 8; ctx.shadowColor = p.color;
    ctx.fill(); ctx.shadowBlur = 0;
    if (p.life <= 0 || p.y < 0) menuParticles.splice(i, 1);
  }

  menuAnimId = requestAnimationFrame(animateMenu);
}

/* ══════════════════════════════════════════════════════════
   GAME ENGINE
══════════════════════════════════════════════════════════ */
const gCtx = gameCanvas.getContext('2d');
let gameAnimId = null;

/* ── Game Config (difficulty) ───────────────────────────── */
const CFG = {
  gravity:        0.38,
  flapStrength:  -7.2,
  pipeSpeed:      3.0,
  pipeInterval:   110,  // frames between pipes
  gapMin:         130,
  gapMax:         190,
  speedIncrement: 0.0012,
  maxSpeed:       7.0,
};

/* ── Game Variables ─────────────────────────────────────── */
let W, H;
let score, best, frames;
let player;
let pipes = [];
let particles = [];
let stars = [];
let bgBuildings = [];
let bgOffset = 0;
let gameOver = false;
let paused = false;
let pipeTimer = 0;
let speed;        // current horizontal speed
let lastScore;    // for detecting score increase

/* ── Rocket Player Object ───────────────────────────────── */
function createPlayer() {
  return {
    x: W * 0.22,
    y: H / 2,
    vy: 0,
    width:  44,
    height: 24,
    tilt: 0,        // visual tilt angle
    alive: true,
    flameFrame: 0,
    invincible: 0   // brief post-spawn invincibility
  };
}

/* ── Pipe / Gate Object ─────────────────────────────────── */
function createPipe() {
  const gapSize  = CFG.gapMin + Math.random() * (CFG.gapMax - CFG.gapMin);
  const gapTop   = 60 + Math.random() * (H - gapSize - 120);
  return {
    x: W + 20,
    gapTop,
    gapBot: gapTop + gapSize,
    width: 52,
    scored: false,
    // animated laser phase
    phase: Math.random() * Math.PI * 2,
    color: Math.random() < 0.6 ? '#00f5ff' : '#ff2d78'
  };
}

/* ── Star field ──────────────────────────────────────────── */
function createStars() {
  stars = [];
  for (let i = 0; i < 160; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.6,
      speed: 0.15 + Math.random() * 0.5 * (Math.random() < 0.2 ? 2 : 1),
      alpha: 0.3 + Math.random() * 0.7
    });
  }
}

/* ── BG Buildings ───────────────────────────────────────── */
function createBuildings() {
  bgBuildings = [];
  for (let i = 0; i < 18; i++) {
    bgBuildings.push({
      x: Math.random() * W,
      w: 35 + Math.random() * 90,
      h: 60 + Math.random() * (H * 0.52),
      color: Math.random() < 0.5 ? '#00f5ff' : '#ff2d78',
      layer: Math.random() < 0.5 ? 1 : 2   // parallax layers
    });
  }
}

/* ─────────────────────────────────────────────────────────
   INIT GAME
───────────────────────────────────────────────────────── */
function initGame() {
  resizeCanvas(gameCanvas);
  W = gameCanvas.width;
  H = gameCanvas.height;

  score    = 0;
  frames   = 0;
  pipeTimer = 0;
  gameOver = false;
  paused   = false;
  speed    = CFG.pipeSpeed;
  lastScore = -1;

  player   = createPlayer();
  pipes    = [];
  particles = [];
  pauseOverlay.classList.remove('visible');

  createStars();
  createBuildings();
  updateHUD();

  best = getBest();
  hudBest.textContent = best;

  startBGMusic();
  gameAnimId && cancelAnimationFrame(gameAnimId);
  gameLoop();
}

/* ─────────────────────────────────────────────────────────
   MAIN GAME LOOP
───────────────────────────────────────────────────────────*/
function gameLoop() {
  if (paused) { gameAnimId = requestAnimationFrame(gameLoop); return; }

  frames++;
  speed = Math.min(CFG.maxSpeed, CFG.pipeSpeed + frames * CFG.speedIncrement);

  update();
  render();

  if (!gameOver) {
    gameAnimId = requestAnimationFrame(gameLoop);
  } else {
    triggerGameOver();
  }
}

/* ─────────────────────────────────────────────────────────
   UPDATE
───────────────────────────────────────────────────────── */
function update() {
  // ── Player physics ──
  player.vy += CFG.gravity;
  player.y  += player.vy;

  // Tilt based on velocity
  player.tilt = Math.max(-0.5, Math.min(0.9, player.vy * 0.06));
  player.flameFrame = (player.flameFrame + 1) % 6;

  // Ceiling / floor
  if (player.y - player.height / 2 < 0) {
    player.y = player.height / 2;
    player.vy = 0;
  }
  if (player.y + player.height / 2 > H) {
    player.y = H - player.height / 2;
    killPlayer();
    return;
  }

  // ── Pipes ──
  pipeTimer++;
  if (pipeTimer >= CFG.pipeInterval - Math.min(30, frames * 0.025)) {
    pipes.push(createPipe());
    pipeTimer = 0;
  }

  for (let i = pipes.length - 1; i >= 0; i--) {
    const p = pipes[i];
    p.x -= speed;
    p.phase += 0.05;

    // Scoring
    if (!p.scored && p.x + p.width < player.x) {
      p.scored = true;
      score++;
      if (score > best) { best = score; setBest(best); }
      updateHUD();
      playSound('score');
      // HUD flash
      hudScore.classList.add('scored');
      setTimeout(() => hudScore.classList.remove('scored'), 200);
    }

    // Collision
    if (!gameOver && player.alive && player.invincible <= 0) {
      if (checkCollision(player, p)) {
        killPlayer();
        return;
      }
    }

    // Remove off-screen
    if (p.x + p.width < -20) pipes.splice(i, 1);
  }

  // ── Particles ──
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x  += pt.vx;
    pt.y  += pt.vy;
    pt.vy += 0.12;
    pt.life -= pt.decay;
    if (pt.life <= 0) particles.splice(i, 1);
  }

  if (player.invincible > 0) player.invincible--;

  // ── Scroll background ──
  bgOffset = (bgOffset + speed * 0.35) % W;
}

/* ── Collision Detection (AABB on rocket body) ─────────── */
function checkCollision(pl, pipe) {
  // Shrink hitbox slightly for fairness
  const margin = 6;
  const px = pl.x - pl.width  / 2 + margin;
  const py = pl.y - pl.height / 2 + margin;
  const pw = pl.width  - margin * 2;
  const ph = pl.height - margin * 2;

  const inX = px + pw > pipe.x && px < pipe.x + pipe.width;
  if (!inX) return false;

  // Hit top segment or bottom segment
  return (py < pipe.gapTop) || (py + ph > pipe.gapBot);
}

/* ── Kill Player ─────────────────────────────────────────── */
function killPlayer() {
  if (gameOver) return;
  gameOver = true;
  player.alive = false;
  playSound('crash');
  spawnExplosion(player.x, player.y);
  stopBGMusic();
  // Screen shake
  document.body.classList.remove('shake');
  void document.body.offsetWidth; // reflow
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 400);
}

/* ── Spawn Explosion Particles ──────────────────────────── */
function spawnExplosion(x, y) {
  const colors = ['#00f5ff','#ff2d78','#ffe600','#a855f7','#ffffff'];
  for (let i = 0; i < 60; i++) {
    const angle = (Math.PI * 2 / 60) * i + Math.random() * 0.3;
    const spd   = 1.5 + Math.random() * 5;
    particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 1,
      color: colors[Math.floor(Math.random() * colors.length)],
      r: 2 + Math.random() * 4,
      life: 1,
      decay: 0.018 + Math.random() * 0.025
    });
  }
}

/* ── HUD Update ──────────────────────────────────────────── */
function updateHUD() {
  hudScore.textContent = score;
  hudBest.textContent  = Math.max(score, getBest());
}

/* ─────────────────────────────────────────────────────────
   RENDER
───────────────────────────────────────────────────────── */
function render() {
  // Background
  const sky = gCtx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#000010');
  sky.addColorStop(0.65, '#03030a');
  sky.addColorStop(1, '#0a0020');
  gCtx.fillStyle = sky;
  gCtx.fillRect(0, 0, W, H);

  // Stars
  renderStars();

  // Buildings (parallax back layer)
  renderBuildings(1, speed * 0.18);

  // Ground line
  gCtx.strokeStyle = '#00f5ff33';
  gCtx.lineWidth = 1;
  gCtx.beginPath(); gCtx.moveTo(0, H - 1); gCtx.lineTo(W, H - 1); gCtx.stroke();

  // Buildings (parallax front layer)
  renderBuildings(2, speed * 0.32);

  // Pipes
  pipes.forEach(p => renderPipe(p));

  // Player
  if (!gameOver || particles.length > 0) {
    if (!gameOver) renderPlayer();
  }

  // Particles
  renderParticles();
}

function renderStars() {
  stars.forEach(s => {
    s.x -= s.speed * (speed / CFG.pipeSpeed);
    if (s.x < 0) { s.x = W; s.y = Math.random() * H; }
    const flicker = 0.5 + 0.5 * Math.sin(Date.now() * 0.003 + s.x);
    gCtx.beginPath();
    gCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    gCtx.fillStyle = `rgba(200,230,255,${s.alpha * flicker})`;
    gCtx.fill();
  });
}

function renderBuildings(layer, scrollSpd) {
  bgBuildings.filter(b => b.layer === layer).forEach(b => {
    b.x -= scrollSpd / 60; // slow drift
    if (b.x + b.w < -bgOffset) b.x = W + Math.random() * 200;

    const bTop = H - b.h;
    gCtx.fillStyle = layer === 1 ? '#050515' : '#07071e';
    gCtx.fillRect(b.x, bTop, b.w, b.h);

    gCtx.shadowBlur = 4;
    gCtx.shadowColor = b.color;
    gCtx.strokeStyle = b.color.replace('#', 'rgba(').replace(/(..)(..)(..)/, (_, r, g, bl) =>
      `${parseInt(r,16)},${parseInt(g,16)},${parseInt(bl,16)},0.15)`);
    gCtx.lineWidth = 0.5;
    gCtx.strokeRect(b.x, bTop, b.w, b.h);
    gCtx.shadowBlur = 0;

    // windows
    for (let wy = bTop + 8; wy < H - 8; wy += 12) {
      for (let wx = b.x + 4; wx < b.x + b.w - 4; wx += 9) {
        const on = Math.sin(wx * 0.3 + wy * 0.5 + frames * 0.005) > 0.6;
        gCtx.fillStyle = on ? (layer===1?'rgba(0,245,255,0.25)':'rgba(255,45,120,0.2)') : 'rgba(255,255,255,0.03)';
        gCtx.fillRect(wx, wy, 3, 5);
      }
    }
  });
}

/* ── Pipe (Laser Gate) ──────────────────────────────────── */
function renderPipe(p) {
  const ctx = gCtx;
  const c = p.color;
  const alpha = 0.6 + 0.4 * Math.sin(p.phase);
  const glowColor = c === '#00f5ff' ? 'rgba(0,245,255,' : 'rgba(255,45,120,';

  // ─ Top segment ─
  drawGateSegment(ctx, p.x, 0, p.width, p.gapTop, c, glowColor, p.phase);

  // ─ Bottom segment ─
  drawGateSegment(ctx, p.x, p.gapBot, p.width, H - p.gapBot, c, glowColor, p.phase + 0.5);

  // ─ Laser beam in gap (animated) ─
  ctx.save();
  ctx.globalAlpha = 0.18 + 0.12 * Math.sin(p.phase * 2);
  ctx.fillStyle = c;
  ctx.shadowBlur = 15;
  ctx.shadowColor = c;
  ctx.fillRect(p.x + p.width / 2 - 1.5, p.gapTop, 3, p.gapBot - p.gapTop);
  ctx.restore();

  // ─ Gap edge glows ─
  ctx.save();
  ctx.shadowBlur = 16;
  ctx.shadowColor = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 2.5;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(p.x, p.gapTop);
  ctx.lineTo(p.x + p.width, p.gapTop);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x, p.gapBot);
  ctx.lineTo(p.x + p.width, p.gapBot);
  ctx.stroke();
  ctx.restore();
}

function drawGateSegment(ctx, x, y, w, h, c, glowColor, phase) {
  if (h <= 0) return;

  // Background fill
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, glowColor + '0.15)');
  grad.addColorStop(0.5, glowColor + '0.25)');
  grad.addColorStop(1, glowColor + '0.1)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Border
  ctx.save();
  ctx.shadowBlur = 10;
  ctx.shadowColor = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.7;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();

  // Circuit pattern lines
  ctx.save();
  ctx.globalAlpha = 0.15;
  ctx.strokeStyle = c;
  ctx.lineWidth = 1;
  const step = 12;
  for (let ly = y + step; ly < y + h; ly += step) {
    ctx.beginPath(); ctx.moveTo(x + 4, ly); ctx.lineTo(x + w - 4, ly); ctx.stroke();
  }
  ctx.restore();

  // Pulsing top/bottom node lights
  const nodeY = (y === 0) ? y + h : y;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + w / 2, nodeY, 5 + 2 * Math.sin(phase), 0, Math.PI * 2);
  ctx.fillStyle = c;
  ctx.shadowBlur = 14; ctx.shadowColor = c;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.restore();
}

/* ── Rocket Player ──────────────────────────────────────── */
function renderPlayer() {
  const ctx = gCtx;
  const px = player.x;
  const py = player.y;
  const tilt = player.tilt;
  const w = player.width, h = player.height;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(tilt);

  // ─ Flame (animated) ─
  const flameAnim = player.flameFrame < 3 ? 1 : 0.7;
  const flameLen = 12 + 8 * flameAnim;

  const flameGrad = ctx.createLinearGradient(-w / 2, 0, -w / 2 - flameLen, 0);
  flameGrad.addColorStop(0, 'rgba(255,160,0,0.9)');
  flameGrad.addColorStop(0.4, 'rgba(255,80,0,0.7)');
  flameGrad.addColorStop(1, 'rgba(255,40,0,0)');
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h * 0.25);
  ctx.lineTo(-w / 2 - flameLen * flameAnim, 0);
  ctx.lineTo(-w / 2, h * 0.25);
  ctx.fillStyle = flameGrad;
  ctx.shadowBlur = 12; ctx.shadowColor = '#ff7700';
  ctx.fill();

  // ─ Rocket body ─
  ctx.shadowBlur = 18; ctx.shadowColor = '#00f5ff';
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);                  // nose
  ctx.lineTo(w * 0.25, -h / 2);         // top front
  ctx.lineTo(-w / 2, -h / 2.5);         // top back
  ctx.lineTo(-w / 2 - 4, 0);            // tail center
  ctx.lineTo(-w / 2, h / 2.5);          // bottom back
  ctx.lineTo(w * 0.25, h / 2);          // bottom front
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-w/2, -h/2, w/2, h/2);
  bodyGrad.addColorStop(0, '#0a1a3a');
  bodyGrad.addColorStop(0.5, '#0d2550');
  bodyGrad.addColorStop(1, '#050f20');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Body outline (neon cyan)
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // ─ Cockpit ─
  ctx.beginPath();
  ctx.ellipse(w * 0.1, 0, w * 0.16, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,245,255,0.15)';
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 1;
  ctx.shadowBlur = 6; ctx.shadowColor = '#00f5ff';
  ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;

  // ─ Fin (bottom) ─
  ctx.beginPath();
  ctx.moveTo(-w / 2, h / 2.5);
  ctx.lineTo(-w / 2 - 8, h / 1.5);
  ctx.lineTo(-w / 4, h / 2.5);
  ctx.closePath();
  ctx.fillStyle = '#0d2550';
  ctx.strokeStyle = '#00f5ff88';
  ctx.lineWidth = 1;
  ctx.fill(); ctx.stroke();

  // ─ Fin (top) ─
  ctx.beginPath();
  ctx.moveTo(-w / 2, -h / 2.5);
  ctx.lineTo(-w / 2 - 8, -h / 1.5);
  ctx.lineTo(-w / 4, -h / 2.5);
  ctx.closePath();
  ctx.fillStyle = '#0d2550';
  ctx.strokeStyle = '#00f5ff88';
  ctx.fill(); ctx.stroke();

  // ─ Engine glow ring ─
  const ringGrad = ctx.createRadialGradient(-w/2, 0, 0, -w/2, 0, 10);
  ringGrad.addColorStop(0, 'rgba(0,245,255,0.5)');
  ringGrad.addColorStop(1, 'rgba(0,245,255,0)');
  ctx.beginPath();
  ctx.arc(-w / 2, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = ringGrad;
  ctx.fill();

  ctx.restore();
}

/* ── Particles ──────────────────────────────────────────── */
function renderParticles() {
  particles.forEach(p => {
    gCtx.save();
    gCtx.globalAlpha = p.life;
    gCtx.beginPath();
    gCtx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
    gCtx.fillStyle = p.color;
    gCtx.shadowBlur = 8; gCtx.shadowColor = p.color;
    gCtx.fill();
    gCtx.restore();
  });
}

/* ─────────────────────────────────────────────────────────
   GAME OVER TRANSITION
───────────────────────────────────────────────────────── */
function triggerGameOver() {
  // Wait for explosion to settle a bit
  setTimeout(() => {
    const finalScore = score;
    const finalBest  = getBest();

    goScore.textContent = finalScore;
    goBest.textContent  = finalBest;

    if (finalScore >= finalBest && finalScore > 0) {
      goNewBest.classList.add('visible');
    } else {
      goNewBest.classList.remove('visible');
    }

    // Animate gameover canvas with same bg
    initGameOverCanvas();
    showScreen('gameover');
    currentState = STATE.GAMEOVER;
    stopBGMusic();
  }, 600);
}

/* ── Game Over Background Canvas ────────────────────────── */
let goAnimId = null;
const goCtx = goCanvas.getContext('2d');
const goStars = [];

function initGameOverCanvas() {
  resizeCanvas(goCanvas);
  goStars.length = 0;
  for (let i = 0; i < 150; i++) {
    goStars.push({
      x: Math.random() * goCanvas.width,
      y: Math.random() * goCanvas.height,
      r: Math.random() * 1.4,
      speed: 0.1 + Math.random() * 0.3
    });
  }
  goAnimId && cancelAnimationFrame(goAnimId);
  animateGO();
}

function animateGO() {
  const W = goCanvas.width, H = goCanvas.height;
  const ctx = goCtx;
  const sky = ctx.createLinearGradient(0,0,0,H);
  sky.addColorStop(0,'#000010'); sky.addColorStop(1,'#0a0020');
  ctx.fillStyle = sky; ctx.fillRect(0,0,W,H);

  goStars.forEach(s => {
    s.x -= s.speed;
    if (s.x < 0) { s.x = W; s.y = Math.random()*H; }
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI*2);
    ctx.fillStyle = `rgba(200,230,255,0.6)`;
    ctx.fill();
  });

  goAnimId = requestAnimationFrame(animateGO);
}

/* ─────────────────────────────────────────────────────────
   FLAP INPUT
───────────────────────────────────────────────────────── */
function flap() {
  if (currentState === STATE.MENU) {
    startGame();
    return;
  }
  if (currentState === STATE.PLAYING && !paused && !gameOver) {
    player.vy = CFG.flapStrength;
    playSound('fly');
  }
  if (currentState === STATE.GAMEOVER) {
    restartGame();
  }
}

function startGame() {
  if (menuAnimId) { cancelAnimationFrame(menuAnimId); menuAnimId = null; }
  showScreen('game');
  currentState = STATE.PLAYING;
  initGame();
}

function restartGame() {
  if (goAnimId) { cancelAnimationFrame(goAnimId); goAnimId = null; }
  if (gameAnimId) { cancelAnimationFrame(gameAnimId); gameAnimId = null; }
  showScreen('game');
  currentState = STATE.PLAYING;
  initGame();
}

function goToMenu() {
  if (goAnimId)  { cancelAnimationFrame(goAnimId);  goAnimId  = null; }
  if (gameAnimId){ cancelAnimationFrame(gameAnimId); gameAnimId = null; }
  paused = false;
  stopBGMusic();
  initMenuCanvas();
  showScreen('start');
  currentState = STATE.MENU;
  updateMenuBest();
  pauseOverlay.classList.remove('visible');
}

function togglePause() {
  if (currentState !== STATE.PLAYING) return;
  paused = !paused;
  pauseOverlay.classList.toggle('visible', paused);
  document.getElementById('btn-pause').textContent = paused ? '▶' : '⏸';
}

/* ─────────────────────────────────────────────────────────
   EVENT LISTENERS
───────────────────────────────────────────────────────── */
// Keyboard
document.addEventListener('keydown', e => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    flap();
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    togglePause();
  }
});

// Touch / Click on canvas (game screen)
gameCanvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  if (!paused) flap();
}, { passive: false });

// Touch on menu (anywhere)
screens.start.addEventListener('pointerdown', e => {
  // Don't trigger if they clicked the button
  if (e.target.closest('.btn-start')) return;
  if (currentState === STATE.MENU) startGame();
});

// Buttons
document.getElementById('btn-start').addEventListener('click', e => {
  e.stopPropagation();
  if (currentState === STATE.MENU) startGame();
});
document.getElementById('btn-pause').addEventListener('click', e => {
  e.stopPropagation();
  togglePause();
});
document.getElementById('btn-resume').addEventListener('click', e => {
  e.stopPropagation();
  if (paused) togglePause();
});
document.getElementById('btn-menu-from-pause').addEventListener('click', goToMenu);
document.getElementById('btn-restart').addEventListener('click', restartGame);
document.getElementById('btn-menu-from-go').addEventListener('click', goToMenu);

// Prevent context menu on long press mobile
document.addEventListener('contextmenu', e => e.preventDefault());

// Resize
window.addEventListener('resize', () => {
  if (currentState === STATE.MENU)     { resizeCanvas(menuCanvas); generateMenuBuildings(); generateMenuStars(); }
  if (currentState === STATE.PLAYING || currentState === STATE.PAUSED) {
    // Adjust dimensions but keep game running
    resizeCanvas(gameCanvas);
    W = gameCanvas.width; H = gameCanvas.height;
  }
  if (currentState === STATE.GAMEOVER) resizeCanvas(goCanvas);
});

/* ─────────────────────────────────────────────────────────
   BOOT
───────────────────────────────────────────────────────── */
runLoadingScreen();
