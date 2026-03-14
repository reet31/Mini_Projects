// ═══════════════════════════════════════════════
//  FLOATING LANTERNS  —  script.js
// ═══════════════════════════════════════════════

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// ── STATE ──────────────────────────────────────
let W, H, WATER_Y;
let lanterns = [];
let ripples = [];
let fireflies = [];
let raindrops = [];
let stars = [];

let wind = { x: 0.04, y: 0 };
let windTimer = 0;
let windChangeDuration = 240;
let windTarget = { x: 0.04, y: 0 };

let moonX, moonY, moonT = 0;
let muted = false;
let rainMode = false;
let moreFireflies = false;
let firstClick = true;
let time = 0;

// ── LANTERN COLORS ─────────────────────────────
const LANTERN_COLORS = [
  { inner: '#ffe566', outer: '#ff8800', glow: 'rgba(255,160,40,' },     // amber
  { inner: '#ffaaaa', outer: '#cc2244', glow: 'rgba(220,80,100,' },     // rose
  { inner: '#aaddff', outer: '#3366cc', glow: 'rgba(80,150,255,' },     // moon
  { inner: '#aaffcc', outer: '#22aa66', glow: 'rgba(80,220,140,' },     // jade
  { inner: '#ffdda0', outer: '#cc7733', glow: 'rgba(220,160,80,' },     // peach
];

// ── AUDIO ──────────────────────────────────────
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx, masterGain;
let audioReady = false;

function initAudio() {
  if (audioReady) return;
  audioCtx = new AudioCtx();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.35;
  masterGain.connect(audioCtx.destination);
  createAmbience();
  audioReady = true;
}

function createAmbience() {
  // Low rumble (water base)
  makeNoise(60, 0.04, 'lowpass', 80);
  // Mid shimmer (breeze)
  makeNoise(400, 0.018, 'bandpass', 600);
  // High sparkle (night insects)
  makeNoise(2800, 0.008, 'bandpass', 200);
  // Very slow LFO wobble on a second bass noise
  makeModulatedNoise(40, 0.03, 'lowpass', 120, 0.05);
}

function makeNoise(freq, amp, filterType, filterFreq) {
  const bufferSize = audioCtx.sampleRate * 3;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * amp;
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  src.connect(filter);
  filter.connect(masterGain);
  src.start();
}

function makeModulatedNoise(baseFreq, amp, filterType, filterFreq, lfoRate) {
  const bufferSize = audioCtx.sampleRate * 2;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * amp;
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = audioCtx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = filterFreq;
  const gainNode = audioCtx.createGain();
  gainNode.gain.value = 1;
  const lfo = audioCtx.createOscillator();
  lfo.frequency.value = lfoRate;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 0.5;
  lfo.connect(lfoGain);
  lfoGain.connect(gainNode.gain);
  src.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(masterGain);
  src.start();
  lfo.start();
}

function playRippleSound() {
  if (!audioReady || muted) return;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.connect(g);
  g.connect(masterGain);
  osc.frequency.value = 400 + Math.random() * 200;
  osc.type = 'sine';
  g.gain.setValueAtTime(0.08, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 1.2);
  osc.start();
  osc.stop(audioCtx.currentTime + 1.2);
}

// ── RESIZE ─────────────────────────────────────
function resize() {
  const side = document.getElementById('game-side');
  W = canvas.width = side.clientWidth * window.devicePixelRatio;
  H = canvas.height = side.clientHeight * window.devicePixelRatio;
  canvas.style.width = side.clientWidth + 'px';
  canvas.style.height = side.clientHeight + 'px';
  WATER_Y = H * 0.52;
  moonX = W * 0.15;
  moonY = H * 0.18;
  initStars();
  initFireflies();
}

// ── STARS ──────────────────────────────────────
function initStars() {
  stars = [];
  const count = Math.floor((W * H) / 14000);
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * W,
      y: Math.random() * WATER_Y * 0.9,
      r: Math.random() * 1.4 + 0.3,
      phase: Math.random() * Math.PI * 2,
      speed: 0.005 + Math.random() * 0.01,
    });
  }
}

// ── FIREFLIES ──────────────────────────────────
function initFireflies() {
  const count = moreFireflies ? 40 : 14;
  fireflies = [];
  for (let i = 0; i < count; i++) spawnFirefly();
}

function spawnFirefly() {
  fireflies.push({
    x: Math.random() * W,
    y: Math.random() * WATER_Y,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.3,
    r: 1.5 + Math.random() * 1.5,
    phase: Math.random() * Math.PI * 2,
    blinkSpeed: 0.02 + Math.random() * 0.03,
    color: Math.random() < 0.7 ? '#88ffaa' : '#ccffaa',
  });
}

// ── LANTERN ────────────────────────────────────
function createLantern(x, y) {
  const col = LANTERN_COLORS[Math.floor(Math.random() * LANTERN_COLORS.length)];
  lanterns.push({
    x, y,
    vx: (Math.random() - 0.5) * 0.3 + wind.x,
    vy: 0,
    phase: Math.random() * Math.PI * 2,
    bobAmp: 2 + Math.random() * 2,
    bobSpeed: 0.015 + Math.random() * 0.01,
    col,
    alpha: 0,
    fadeIn: true,
    size: 18 + Math.random() * 8,
  });
  createRipple(x, y);
  playRippleSound();
  if (firstClick) {
    firstClick = false;
    document.getElementById('hint').classList.add('hidden');
  }
}

// ── RIPPLE ─────────────────────────────────────
function createRipple(x, y) {
  for (let i = 0; i < 3; i++) {
    ripples.push({ x, y, r: 2, maxR: 60 + i * 30, alpha: 0.5 - i * 0.1, speed: 0.6 + i * 0.3 });
  }
}

// ── RAIN ───────────────────────────────────────
function spawnRain() {
  if (!rainMode) return;
  for (let i = 0; i < 3; i++) {
    raindrops.push({
      x: Math.random() * W,
      y: -10,
      length: 12 + Math.random() * 16,
      speed: 6 + Math.random() * 5,
      alpha: 0.2 + Math.random() * 0.25,
    });
  }
}

// ── WIND UPDATE ────────────────────────────────
function updateWind() {
  windTimer++;
  if (windTimer >= windChangeDuration) {
    windTimer = 0;
    windChangeDuration = 180 + Math.random() * 300;
    windTarget.x = (Math.random() - 0.4) * 0.15;
    windTarget.y = (Math.random() - 0.5) * 0.04;
  }
  wind.x += (windTarget.x - wind.x) * 0.005;
  wind.y += (windTarget.y - wind.y) * 0.005;
}

// ── DRAWING ────────────────────────────────────
function drawSky() {
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  grad.addColorStop(0, '#010810');
  grad.addColorStop(0.5, '#030f25');
  grad.addColorStop(1, '#071530');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y);
}

function drawWater() {
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, '#061428');
  grad.addColorStop(0.3, '#040e1e');
  grad.addColorStop(1, '#020810');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Subtle wave shimmer
  for (let i = 0; i < 6; i++) {
    const yOff = WATER_Y + i * ((H - WATER_Y) / 6);
    const waveAlpha = 0.03 + i * 0.008;
    ctx.strokeStyle = `rgba(80,130,200,${waveAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const y = yOff + Math.sin((x / W) * Math.PI * 6 + time * 0.3 + i) * (1.5 + i * 0.5);
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawHorizonGlow() {
  const grad = ctx.createLinearGradient(0, WATER_Y - 40, 0, WATER_Y + 40);
  grad.addColorStop(0, 'rgba(20, 60, 120, 0)');
  grad.addColorStop(0.5, 'rgba(30, 80, 150, 0.08)');
  grad.addColorStop(1, 'rgba(20, 60, 120, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y - 40, W, 80);
}

function drawMoon() {
  moonT += 0.0003;
  const mx = W * 0.1 + Math.sin(moonT) * W * 0.7;
  const my = H * 0.08 + Math.sin(moonT * 0.5) * H * 0.06;

  // Soft halo
  const halo = ctx.createRadialGradient(mx, my, 20, mx, my, 80);
  halo.addColorStop(0, 'rgba(255, 250, 200, 0.12)');
  halo.addColorStop(1, 'rgba(255, 250, 200, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(mx, my, 80, 0, Math.PI * 2);
  ctx.fill();

  // Moon disk
  const moonGrad = ctx.createRadialGradient(mx - 8, my - 8, 2, mx, my, 26);
  moonGrad.addColorStop(0, '#fffff0');
  moonGrad.addColorStop(0.5, '#fffcd0');
  moonGrad.addColorStop(1, 'rgba(255, 248, 200, 0.85)');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(mx, my, 26, 0, Math.PI * 2);
  ctx.fill();

  // Moon reflection on water
  const reflY = WATER_Y + (WATER_Y - my) * 0.25;
  const reflAlpha = 0.12 + Math.sin(time * 0.05) * 0.03;
  const rGrad = ctx.createRadialGradient(mx, reflY, 0, mx, reflY, 30);
  rGrad.addColorStop(0, `rgba(255,250,190,${reflAlpha})`);
  rGrad.addColorStop(1, 'rgba(255,250,190,0)');
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.ellipse(mx, reflY, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Shimmering moon trail on water
  for (let i = 0; i < 8; i++) {
    const ty = WATER_Y + 15 + i * 18;
    const xOff = Math.sin(time * 0.08 + i) * 10;
    const a = (0.06 - i * 0.006) * reflAlpha * 6;
    ctx.strokeStyle = `rgba(255,250,190,${a})`;
    ctx.lineWidth = 2 - i * 0.15;
    ctx.beginPath();
    ctx.moveTo(mx - 8 + xOff, ty);
    ctx.lineTo(mx + 8 + xOff, ty);
    ctx.stroke();
  }

  moonX = mx; moonY = my;
}

function drawStars() {
  stars.forEach(s => {
    const alpha = 0.4 + Math.sin(s.phase + time * s.speed) * 0.3;
    ctx.fillStyle = `rgba(220, 235, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawFireflies() {
  fireflies.forEach(f => {
    f.x += f.vx + (Math.random() - 0.5) * 0.15;
    f.y += f.vy + (Math.random() - 0.5) * 0.12;
    if (f.x < 0) f.x = W;
    if (f.x > W) f.x = 0;
    if (f.y < 10) f.y = WATER_Y * 0.9;
    if (f.y > WATER_Y) f.y = 10;

    const glow = Math.max(0, Math.sin(f.phase + time * f.blinkSpeed));
    f.phase += 0.02;

    if (glow < 0.05) return;
    const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 5);
    grad.addColorStop(0, f.color);
    grad.addColorStop(0.4, f.color.replace(')', `,${glow * 0.4})`).replace('rgb', 'rgba'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255,255,255,${glow * 0.9})`;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r * 0.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawRipples() {
  ripples = ripples.filter(r => r.alpha > 0.005);
  ripples.forEach(r => {
    r.r += r.speed;
    r.alpha *= 0.96;
    ctx.strokeStyle = `rgba(100, 170, 240, ${r.alpha})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
}

function drawLantern(l) {
  const sz = l.size * (W / 800);
  const bx = l.x;
  const by = l.y + Math.sin(l.phase + time * l.bobSpeed) * l.bobAmp;
  const a = l.alpha;

  // Glow bloom
  const bloom = ctx.createRadialGradient(bx, by, sz * 0.2, bx, by, sz * 3.5);
  bloom.addColorStop(0, l.col.glow + (a * 0.4) + ')');
  bloom.addColorStop(0.4, l.col.glow + (a * 0.15) + ')');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(bx, by, sz * 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Lantern body
  ctx.save();
  ctx.globalAlpha = a;

  // Body gradient
  const bodyGrad = ctx.createRadialGradient(bx - sz * 0.2, by - sz * 0.2, sz * 0.1, bx, by, sz * 0.9);
  bodyGrad.addColorStop(0, l.col.inner);
  bodyGrad.addColorStop(0.6, l.col.outer);
  bodyGrad.addColorStop(1, 'rgba(30,5,0,0.7)');

  ctx.fillStyle = bodyGrad;
  ctx.shadowColor = l.col.outer;
  ctx.shadowBlur = sz * 1.5;

  // Rounded lantern shape
  const hw = sz * 0.55, hh = sz * 0.75;
  ctx.beginPath();
  ctx.moveTo(bx, by - hh);
  ctx.bezierCurveTo(bx + hw * 1.1, by - hh * 0.6, bx + hw * 1.1, by + hh * 0.6, bx, by + hh);
  ctx.bezierCurveTo(bx - hw * 1.1, by + hh * 0.6, bx - hw * 1.1, by - hh * 0.6, bx, by - hh);
  ctx.fill();

  // Horizontal bands
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `rgba(0,0,0,${a * 0.25})`;
  ctx.lineWidth = sz * 0.1;
  for (let i = -1; i <= 1; i++) {
    const bandY = by + i * hh * 0.38;
    const bw = Math.sqrt(1 - (i * 0.38) ** 2) * hw * 1.1;
    ctx.beginPath();
    ctx.moveTo(bx - bw, bandY);
    ctx.lineTo(bx + bw, bandY);
    ctx.stroke();
  }

  // Top cap
  ctx.fillStyle = `rgba(0,0,0,${a * 0.5})`;
  ctx.beginPath();
  ctx.ellipse(bx, by - hh, hw * 0.5, sz * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bottom tassel
  ctx.strokeStyle = l.col.outer;
  ctx.lineWidth = sz * 0.06;
  ctx.beginPath();
  ctx.moveTo(bx, by + hh);
  ctx.lineTo(bx, by + hh + sz * 0.5);
  ctx.stroke();
  ctx.fillStyle = l.col.inner;
  ctx.beginPath();
  ctx.arc(bx, by + hh + sz * 0.5, sz * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Water reflection
  ctx.save();
  ctx.globalAlpha = a * 0.22;
  ctx.scale(1, -0.35);
  const reflectY = -(by + (H - WATER_Y) * 0.15 + (H - by) * 0.18) * (1 / 0.35) - by * 0.35;

  const reflY2 = WATER_Y + (WATER_Y - by) * 0.22;
  ctx.restore();

  // Simplified reflection
  const rAlpha = a * 0.18 * (1 - Math.abs(by - WATER_Y) / (H * 0.3));
  if (rAlpha > 0.01) {
    const reflGrad = ctx.createRadialGradient(bx, reflY2, 0, bx, reflY2, sz * 1.5);
    reflGrad.addColorStop(0, l.col.glow + rAlpha + ')');
    reflGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = reflGrad;
    ctx.beginPath();
    ctx.ellipse(bx, reflY2, sz * 1.2, sz * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRain() {
  if (!rainMode) return;
  spawnRain();
  raindrops = raindrops.filter(r => r.y < H + 20);
  raindrops.forEach(r => {
    r.y += r.speed;
    r.x += 0.5;
    ctx.strokeStyle = `rgba(150, 200, 255, ${r.alpha})`;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + r.length * 0.15, r.y + r.length);
    ctx.stroke();
  });
}

// ── UPDATE LANTERNS ────────────────────────────
function updateLanterns() {
  lanterns.forEach(l => {
    if (l.fadeIn) {
      l.alpha = Math.min(1, l.alpha + 0.015);
      if (l.alpha >= 1) l.fadeIn = false;
    }
    l.vx += (wind.x - l.vx) * 0.002;
    l.vy += (wind.y - l.vy) * 0.002;
    l.x += l.vx;
    l.y += l.vy;

    // Wrap or bounce at edges
    if (l.x < -50) l.x = W + 50;
    if (l.x > W + 50) l.x = -50;
    // Keep on water
    if (l.y < WATER_Y + 10) { l.y = WATER_Y + 10; l.vy = Math.abs(l.vy); }
    if (l.y > H - 10) { l.y = H - 10; l.vy = -Math.abs(l.vy); }
  });
}

// ── NUDGE ──────────────────────────────────────
function nudge(px, py) {
  let didNudge = false;
  lanterns.forEach(l => {
    const dx = l.x - px, dy = l.y - py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const nudgeRadius = 80 * (W / 800);
    if (dist < nudgeRadius && dist > 0.1) {
      const force = (nudgeRadius - dist) / nudgeRadius * 0.6;
      l.vx += (dx / dist) * force;
      l.vy += (dy / dist) * force;
      didNudge = true;
    }
  });
  return didNudge;
}

// ── MAIN LOOP ──────────────────────────────────
function loop() {
  requestAnimationFrame(loop);
  time++;
  updateWind();
  updateLanterns();

  ctx.clearRect(0, 0, W, H);
  drawSky();
  drawStars();
  drawMoon();
  drawHorizonGlow();
  drawWater();
  drawRain();
  drawRipples();
  drawFireflies();
  lanterns.forEach(drawLantern);
}

// ── INPUT ──────────────────────────────────────
function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  return {
    x: (clientX - rect.left) * dpr,
    y: (clientY - rect.top) * dpr,
  };
}

canvas.addEventListener('click', e => {
  initAudio();
  const { x, y } = getCanvasPos(e);
  if (y < WATER_Y) return;
  if (!nudge(x, y)) createLantern(x, y);
});

canvas.addEventListener('touchstart', e => {
  e.preventDefault();
  initAudio();
  const { x, y } = getCanvasPos(e);
  if (y < WATER_Y) return;
  if (!nudge(x, y)) createLantern(x, y);
}, { passive: false });

// ── CONTROLS ──────────────────────────────────
document.getElementById('muteBtn').addEventListener('click', () => {
  muted = !muted;
  if (audioReady) masterGain.gain.value = muted ? 0 : 0.35;
  document.getElementById('soundOn').style.display = muted ? 'none' : '';
  document.getElementById('soundOff').style.display = muted ? '' : 'none';
});

document.getElementById('rainBtn').addEventListener('click', function () {
  rainMode = !rainMode;
  this.classList.toggle('active', rainMode);
  if (!rainMode) raindrops = [];
});

document.getElementById('fireflyBtn').addEventListener('click', function () {
  moreFireflies = !moreFireflies;
  this.classList.toggle('active', moreFireflies);
  initFireflies();
});

document.getElementById('clearBtn').addEventListener('click', () => {
  lanterns = [];
  ripples = [];
});

// ── INIT ───────────────────────────────────────
window.addEventListener('resize', resize);
resize();
loop();
