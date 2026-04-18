const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const comboEl = document.getElementById("combo");
const livesEl = document.getElementById("lives");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const pauseButton = document.getElementById("pauseButton");
const soundButton = document.getElementById("soundButton");
const leftButton = document.getElementById("leftButton");
const rightButton = document.getElementById("rightButton");

const BEST_KEY = "snack_dash_best_v1";
const SNACKS = [
  { name: "donut", points: 12, color: "#d9709a", trim: "#fff0f5" },
  { name: "taco", points: 10, color: "#f4b942", trim: "#4b8b3b" },
  { name: "cookie", points: 8, color: "#b8783f", trim: "#2b2a25" },
  { name: "berry", points: 14, color: "#4c62c7", trim: "#ffffff" },
  { name: "chili", points: -1, color: "#be3a2b", trim: "#2d8d4d" },
];

const state = {
  status: "ready",
  score: 0,
  lives: 3,
  combo: 1,
  best: Number(localStorage.getItem(BEST_KEY)) || 0,
  items: [],
  particles: [],
  keys: new Set(),
  lastTime: 0,
  spawnTimer: 0,
  speed: 1,
  sound: false,
  tray: {
    x: canvas.width / 2 - 70,
    y: canvas.height - 70,
    width: 140,
    height: 28,
    vx: 0,
  },
};

let audioContext;

bestEl.textContent = state.best;
draw();

startButton.addEventListener("click", handleOverlayAction);
pauseButton.addEventListener("click", togglePause);
soundButton.addEventListener("click", () => {
  state.sound = !state.sound;
  soundButton.classList.toggle("is-on", state.sound);
  soundButton.setAttribute("aria-label", state.sound ? "Turn sound off" : "Turn sound on");
  if (state.sound) ensureAudio();
});

window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", "a", "d", "A", "D", " "].includes(event.key)) {
    event.preventDefault();
  }

  if (event.key === " " && state.status !== "ready") {
    togglePause();
    return;
  }

  state.keys.add(event.key.toLowerCase());
});

window.addEventListener("keyup", (event) => {
  state.keys.delete(event.key.toLowerCase());
});

bindHoldButton(leftButton, "left");
bindHoldButton(rightButton, "right");

canvas.addEventListener("pointerdown", moveTrayToPointer);
canvas.addEventListener("pointermove", moveTrayToPointer);

function moveTrayToPointer(event) {
  if (state.status !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  state.tray.x = (event.clientX - rect.left) * scaleX - state.tray.width / 2;
}

function bindHoldButton(button, direction) {
  const key = direction === "left" ? "arrowleft" : "arrowright";
  const press = (event) => {
    event.preventDefault();
    state.keys.add(key);
  };
  const release = () => state.keys.delete(key);

  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointerleave", release);
  button.addEventListener("pointercancel", release);
}

function startGame() {
  state.status = "playing";
  state.score = 0;
  state.lives = 3;
  state.combo = 1;
  state.items = [];
  state.particles = [];
  state.speed = 1;
  state.spawnTimer = 0;
  state.tray.x = canvas.width / 2 - state.tray.width / 2;
  state.lastTime = performance.now();
  overlay.hidden = true;
  pauseButton.textContent = "Pause";
  updateHud();
  requestAnimationFrame(loop);
}

function handleOverlayAction() {
  if (state.status === "paused") {
    togglePause();
    return;
  }

  startGame();
}

function togglePause() {
  if (state.status === "ready" || state.status === "over") return;

  if (state.status === "paused") {
    state.status = "playing";
    state.lastTime = performance.now();
    overlay.hidden = true;
    pauseButton.textContent = "Pause";
    requestAnimationFrame(loop);
    return;
  }

  state.status = "paused";
  showOverlay("Paused", "Catch your breath, then jump back in.", "Resume");
  pauseButton.textContent = "Resume";
}

function loop(time) {
  if (state.status !== "playing") return;

  const delta = Math.min((time - state.lastTime) / 1000, 0.033);
  state.lastTime = time;

  update(delta);
  draw();
  requestAnimationFrame(loop);
}

function update(delta) {
  updateTray(delta);
  updateItems(delta);
  updateParticles(delta);
  state.speed += delta * 0.025;
  state.spawnTimer -= delta;

  if (state.spawnTimer <= 0) {
    spawnItem();
    state.spawnTimer = Math.max(0.36, 0.9 - state.speed * 0.12);
  }
}

function updateTray(delta) {
  const left = state.keys.has("arrowleft") || state.keys.has("a");
  const right = state.keys.has("arrowright") || state.keys.has("d");
  const acceleration = 2300;
  const friction = 0.82;

  if (left) state.tray.vx -= acceleration * delta;
  if (right) state.tray.vx += acceleration * delta;
  state.tray.vx *= friction;
  state.tray.vx = clamp(state.tray.vx, -820, 820);
  state.tray.x += state.tray.vx * delta;
  state.tray.x = clamp(state.tray.x, 18, canvas.width - state.tray.width - 18);
}

function updateItems(delta) {
  for (const item of state.items) {
    item.y += item.vy * delta * state.speed;
    item.rotation += item.spin * delta;
  }

  for (let index = state.items.length - 1; index >= 0; index -= 1) {
    const item = state.items[index];
    const caught =
      item.y + item.radius >= state.tray.y &&
      item.y - item.radius <= state.tray.y + state.tray.height &&
      item.x >= state.tray.x - 8 &&
      item.x <= state.tray.x + state.tray.width + 8;

    if (caught) {
      state.items.splice(index, 1);
      handleCatch(item);
      continue;
    }

    if (item.y - item.radius > canvas.height) {
      state.items.splice(index, 1);
      if (item.name !== "chili") {
        state.combo = 1;
        state.lives -= 1;
        burst(item.x, canvas.height - 18, "#be3a2b");
        beep(130, 0.1);
        if (state.lives <= 0) endGame();
      }
      updateHud();
    }
  }
}

function handleCatch(item) {
  if (item.name === "chili") {
    state.combo = 1;
    state.lives -= 1;
    burst(item.x, item.y, "#be3a2b");
    beep(110, 0.12);
    if (state.lives <= 0) endGame();
  } else {
    const gained = item.points * state.combo;
    state.score += gained;
    state.combo = Math.min(state.combo + 1, 8);
    burst(item.x, item.y, item.color);
    beep(360 + state.combo * 34, 0.06);
  }

  updateHud();
}

function updateParticles(delta) {
  for (const particle of state.particles) {
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 620 * delta;
    particle.life -= delta;
  }

  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function spawnItem() {
  const template = weightedSnack();
  const radius = template.name === "chili" ? 20 : 24;
  state.items.push({
    ...template,
    x: random(radius + 18, canvas.width - radius - 18),
    y: -radius,
    radius,
    vy: random(185, 285),
    rotation: random(0, Math.PI * 2),
    spin: random(-2.8, 2.8),
  });
}

function weightedSnack() {
  const roll = Math.random();
  if (roll > 0.84) return SNACKS[4];
  return SNACKS[Math.floor(random(0, 4))];
}

function endGame() {
  state.status = "over";
  if (state.score > state.best) {
    state.best = state.score;
    localStorage.setItem(BEST_KEY, String(state.best));
  }
  updateHud();
  showOverlay("Game Over", `Final score: ${state.score}. Best score: ${state.best}.`, "Play Again");
}

function updateHud() {
  scoreEl.textContent = state.score;
  comboEl.textContent = `x${state.combo}`;
  livesEl.textContent = state.lives;
  bestEl.textContent = state.best;
}

function showOverlay(title, text, buttonText) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startButton.textContent = buttonText;
  overlay.hidden = false;
}

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawKitchen();
  for (const item of state.items) drawSnack(item);
  drawTray();
  drawParticles();
}

function drawKitchen() {
  context.fillStyle = "#fdf7ea";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#f3e7d2";
  for (let x = 0; x < canvas.width; x += 74) {
    context.fillRect(x, 0, 38, canvas.height);
  }

  context.fillStyle = "#e7d3ae";
  context.fillRect(0, canvas.height - 34, canvas.width, 34);

  context.strokeStyle = "rgba(43, 42, 37, 0.1)";
  context.lineWidth = 3;
  for (let y = 80; y < canvas.height; y += 96) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y + 18);
    context.stroke();
  }
}

function drawTray() {
  const { x, y, width, height } = state.tray;
  context.fillStyle = "rgba(33, 31, 27, 0.18)";
  roundedRect(x + 12, y + 24, width - 24, 12, 8);
  context.fill();

  context.fillStyle = "#d7e7df";
  roundedRect(x, y, width, height, 14);
  context.fill();
  context.strokeStyle = "#1f7a68";
  context.lineWidth = 5;
  context.stroke();

  context.fillStyle = "#fffaf2";
  roundedRect(x + 18, y + 6, width - 36, 8, 5);
  context.fill();
}

function drawSnack(item) {
  context.save();
  context.translate(item.x, item.y);
  context.rotate(item.rotation);

  if (item.name === "donut") drawDonut(item);
  if (item.name === "taco") drawTaco(item);
  if (item.name === "cookie") drawCookie(item);
  if (item.name === "berry") drawBerry(item);
  if (item.name === "chili") drawChili(item);

  context.restore();
}

function drawDonut(item) {
  context.fillStyle = "#c6874f";
  circle(0, 0, item.radius);
  context.fill();
  context.fillStyle = item.color;
  circle(0, 0, item.radius - 5);
  context.fill();
  context.fillStyle = "#fdf7ea";
  circle(0, 0, item.radius * 0.36);
  context.fill();
  sprinkle(-8, -11, "#fff0f5");
  sprinkle(11, -4, "#f4b942");
  sprinkle(-2, 10, "#1f7a68");
}

function drawTaco(item) {
  context.fillStyle = item.color;
  context.beginPath();
  context.arc(0, 8, item.radius, Math.PI, 0);
  context.closePath();
  context.fill();
  context.fillStyle = item.trim;
  context.fillRect(-14, -4, 28, 9);
  context.fillStyle = "#be3a2b";
  context.fillRect(-4, -10, 22, 8);
}

function drawCookie(item) {
  context.fillStyle = item.color;
  circle(0, 0, item.radius);
  context.fill();
  context.fillStyle = item.trim;
  circle(-8, -7, 3);
  circle(9, -1, 3);
  circle(-1, 10, 3);
  context.fill();
}

function drawBerry(item) {
  context.fillStyle = item.color;
  circle(0, 2, item.radius - 3);
  context.fill();
  context.fillStyle = "#304497";
  circle(-8, -3, 6);
  circle(8, -3, 6);
  context.fill();
  context.fillStyle = item.trim;
  circle(-7, -7, 3);
  circle(7, -7, 3);
  context.fill();
}

function drawChili(item) {
  context.fillStyle = item.color;
  context.beginPath();
  context.ellipse(0, 4, item.radius * 0.55, item.radius * 1.05, 0.5, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = item.trim;
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(-5, -16);
  context.quadraticCurveTo(2, -30, 17, -22);
  context.stroke();
}

function drawParticles() {
  for (const particle of state.particles) {
    context.globalAlpha = Math.max(particle.life / 0.55, 0);
    context.fillStyle = particle.color;
    circle(particle.x, particle.y, particle.size);
    context.fill();
  }
  context.globalAlpha = 1;
}

function burst(x, y, color) {
  for (let index = 0; index < 12; index += 1) {
    const angle = random(0, Math.PI * 2);
    const speed = random(90, 230);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: random(3, 7),
      color,
      life: random(0.32, 0.55),
    });
  }
}

function beep(frequency, duration) {
  if (!state.sound) return;
  if (!ensureAudio()) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.frequency.value = frequency;
  oscillator.type = "sine";
  gain.gain.value = 0.04;
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
}

function ensureAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;

  audioContext ||= new AudioContext();
  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
  return true;
}

function circle(x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
}

function roundedRect(x, y, width, height, radius) {
  if (typeof context.roundRect === "function") {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
    return;
  }

  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + width - r, y);
  context.quadraticCurveTo(x + width, y, x + width, y + r);
  context.lineTo(x + width, y + height - r);
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  context.lineTo(x + r, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function sprinkle(x, y, color) {
  context.strokeStyle = color;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(x - 4, y);
  context.lineTo(x + 4, y + 2);
  context.stroke();
}

function random(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
