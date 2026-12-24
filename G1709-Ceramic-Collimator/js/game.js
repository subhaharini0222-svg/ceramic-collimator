(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const startButton = document.getElementById("startButton");
  const resumeButton = document.getElementById("resumeButton");
  const soundButton = document.getElementById("soundButton");
  const mainMenu = document.getElementById("mainMenu");
  const menuPlay = document.getElementById("menuPlay");
  const menuInstructions = document.getElementById("menuInstructions");
  const menuSettings = document.getElementById("menuSettings");
  const menuExit = document.getElementById("menuExit");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const settingsPanel = document.getElementById("settingsPanel");
  const menuSoundButton = document.getElementById("menuSoundButton");
  const exitNotice = document.getElementById("exitNotice");

  const ui = {
    alignment: document.getElementById("alignmentValue"),
    alignmentMeter: document.getElementById("alignmentMeter"),
    score: document.getElementById("scoreValue"),
    time: document.getElementById("timeValue"),
    status: document.getElementById("statusText")
  };

  const state = {
    running: false,
    paused: false,
    sound: true,
    score: 0,
    alignment: 100,
    remaining: 60,
    lastTime: 0,
    spawnTimer: 0,
    items: [],
    particles: [],
    keys: {},
    player: { x: 210, y: 270, vx: 0, vy: 0, radius: 24 }
  };

  function random(min, max) { return min + Math.random() * (max - min); }

  function beep(frequency, duration, volume = .035) {
    if (!state.sound) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      const ac = beep.ac || (beep.ac = new AudioContext());
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.frequency.value = frequency;
      osc.type = "sine";
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, ac.currentTime + duration);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch (_) {}
  }

  function reset() {
    state.score = 0;
    state.alignment = 100;
    state.remaining = 60;
    state.items = [];
    state.particles = [];
    state.spawnTimer = 0;
    state.player.x = 210;
    state.player.y = 270;
    state.player.vx = 0;
    state.player.vy = 0;
  }

  function finish() {
    state.running = false;
    const grade = state.score >= 1800 ? "OPTIMAL" : state.score >= 900 ? "ACCEPTABLE" : "RECALIBRATION REQUIRED";
    startOverlay.querySelector("h2").textContent = "Run complete.";
    startOverlay.querySelector("p:not(.eyebrow)").textContent = `${grade} — score ${state.score}.`;
    startButton.textContent = "RUN AGAIN";
    startOverlay.classList.remove("hidden");
    ui.status.textContent = "SEQUENCE COMPLETE";
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    pauseOverlay.classList.toggle("hidden", !state.paused);
    ui.status.textContent = state.paused ? "SYSTEM HOLD" : "CALIBRATION ACTIVE";
  }

  function spawnItem() {
    const hazard = Math.random() < .38;
    state.items.push({
      x: canvas.width + 30,
      y: random(55, canvas.height - 55),
      radius: hazard ? random(17, 24) : random(13, 18),
      speed: random(150, 235),
      type: hazard ? (Math.random() < .5 ? "fracture" : "contamination") : "photon",
      pulse: random(0, Math.PI * 2)
    });
  }

  function burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      state.particles.push({ x, y, vx: random(-120, 120), vy: random(-120, 120), life: random(.3, .65), color });
    }
  }

  function update(dt) {
    state.remaining -= dt;
    if (state.remaining <= 0) {
      state.remaining = 0;
      finish();
      return;
    }

    const p = state.player;
    const accel = 950;
    const left = state.keys.ArrowLeft || state.keys.a;
    const right = state.keys.ArrowRight || state.keys.d;
    const up = state.keys.ArrowUp || state.keys.w;
    const down = state.keys.ArrowDown || state.keys.s;
    p.vx += ((right ? 1 : 0) - (left ? 1 : 0)) * accel * dt;
    p.vy += ((down ? 1 : 0) - (up ? 1 : 0)) * accel * dt;
    p.vx *= Math.pow(.001, dt);
    p.vy *= Math.pow(.001, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = Math.max(55, Math.min(380, p.x));
    p.y = Math.max(38, Math.min(canvas.height - 38, p.y));

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnItem();
      state.spawnTimer = random(.55, 1.05);
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
      const item = state.items[i];
      item.x -= item.speed * dt;
      item.pulse += dt * 4;
      const dx = p.x - item.x;
      const dy = p.y - item.y;
      if (dx * dx + dy * dy < (p.radius + item.radius) ** 2) {
        if (item.type === "photon") {
          state.score += 100;
          state.alignment = Math.min(100, state.alignment + 2);
          burst(item.x, item.y, "#5ce1e6");
          beep(660, .08);
        } else {
          state.score = Math.max(0, state.score - 75);
          state.alignment = Math.max(0, state.alignment - 12);
          burst(item.x, item.y, "#ff5c63");
          beep(130, .18);
        }
        state.items.splice(i, 1);
      } else if (item.x < -40) {
        if (item.type === "photon") state.alignment = Math.max(0, state.alignment - 3);
        state.items.splice(i, 1);
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const part = state.particles[i];
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.life -= dt;
      if (part.life <= 0) state.particles.splice(i, 1);
    }
  }

  function drawBackground() {
    ctx.fillStyle = "#070d19";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(92,225,230,.055)";
    ctx.lineWidth = 1;
    for (let x = 0; x < canvas.width; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
    }

    ctx.strokeStyle = "rgba(92,225,230,.28)";
    ctx.setLineDash([8, 12]);
    ctx.beginPath(); ctx.moveTo(40, 270); ctx.lineTo(940, 270); ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawPlayer(p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.shadowColor = "#5ce1e6";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "#5ce1e6";
    ctx.fillStyle = "#10283a";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#d9ffff";
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(92,225,230,.25)";
    ctx.setLineDash([4, 5]);
    ctx.beginPath(); ctx.moveTo(p.x + 28, p.y); ctx.lineTo(canvas.width, p.y); ctx.stroke();
    ctx.restore();
  }

  function drawItem(item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    if (item.type === "photon") {
      ctx.shadowColor = "#5ce1e6";
      ctx.shadowBlur = 16 + Math.sin(item.pulse) * 4;
      ctx.fillStyle = "#dfffff";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const r = item.radius;
        const x = Math.cos(angle) * r, y = Math.sin(angle) * r;
        i ? ctx.lineTo(x,y) : ctx.moveTo(x,y);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else {
      ctx.strokeStyle = item.type === "fracture" ? "#ffb84d" : "#ff5c63";
      ctx.fillStyle = "#261821";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, item.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-item.radius*.7, -item.radius*.3);
      ctx.lineTo(-2, 2); ctx.lineTo(item.radius*.5, -item.radius*.6);
      ctx.moveTo(-2, 2); ctx.lineTo(item.radius*.7, item.radius*.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    drawBackground();
    for (const item of state.items) drawItem(item);
    drawPlayer(state.player);
    for (const part of state.particles) {
      ctx.globalAlpha = Math.max(0, part.life * 2);
      ctx.fillStyle = part.color;
      ctx.fillRect(part.x - 2, part.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = "rgba(233,237,242,.7)";
    ctx.font = "10px monospace";
    ctx.fillText("SOURCE", 18, 24);
    ctx.fillText("G1709 APERTURE", 805, 24);
  }

  function updateUi() {
    ui.alignment.textContent = `${Math.round(state.alignment)}%`;
    ui.alignmentMeter.style.width = `${state.alignment}%`;
    ui.alignmentMeter.style.background = state.alignment > 60 ? "#5ce1e6" : state.alignment > 25 ? "#ffb84d" : "#ff5c63";
    ui.score.textContent = String(state.score).padStart(4, "0");
    ui.time.textContent = state.remaining.toFixed(1);
  }

  function loop(now) {
    const dt = Math.min(.033, (now - state.lastTime) / 1000 || 0);
    state.lastTime = now;
    if (state.running && !state.paused) update(dt);
    draw();
    updateUi();
    requestAnimationFrame(loop);
  }

  startButton.addEventListener("click", startGame);
  resumeButton.addEventListener("click", togglePause);

  window.addEventListener("keydown", e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    state.keys[key] = true;
    if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
    if (key === "p") togglePause();
  });
  window.addEventListener("keyup", e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    state.keys[key] = false;
  });

  let pointerActive = false;
  function movePlayerFromPointer(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * canvas.width / rect.width;
    const y = (e.clientY - rect.top) * canvas.height / rect.height;
    state.player.x += (Math.min(380, Math.max(55, x)) - state.player.x) * .18;
    state.player.y += (Math.max(38, Math.min(canvas.height - 38, y)) - state.player.y) * .18;
  }
  canvas.addEventListener("pointerdown", e => { pointerActive = true; canvas.setPointerCapture(e.pointerId); movePlayerFromPointer(e); });
  canvas.addEventListener("pointermove", e => { if (pointerActive) movePlayerFromPointer(e); });
  canvas.addEventListener("pointerup", () => { pointerActive = false; });

  function startGame() {
    reset();
    state.running = true;
    state.paused = false;
    mainMenu.classList.add("hidden");
    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    ui.status.textContent = "CALIBRATION ACTIVE";
    state.lastTime = performance.now();
  }

  function showMenu() {
    mainMenu.classList.remove("hidden");
    document.querySelectorAll(".menu-panel").forEach(panel => panel.classList.add("hidden"));
    document.querySelector(".main-menu").classList.remove("hidden");
  }

  function showMenuPanel(panel) {
    document.querySelector(".main-menu").classList.add("hidden");
    panel.classList.remove("hidden");
  }

  menuPlay.addEventListener("click", startGame);
  menuInstructions.addEventListener("click", () => showMenuPanel(instructionsPanel));
  menuSettings.addEventListener("click", () => showMenuPanel(settingsPanel));
  document.querySelectorAll(".menu-back").forEach(button => button.addEventListener("click", showMenu));
  menuExit.addEventListener("click", () => {
    exitNotice.textContent = "Return to the browser to close the application.";
    try {
      window.close();
      setTimeout(() => {
        if (!window.closed) exitNotice.textContent = "Exit blocked by browser security. Close this tab manually.";
      }, 150);
    } catch (_) {
      exitNotice.textContent = "Close this browser tab to exit.";
    }
  });
  menuSoundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    menuSoundButton.textContent = state.sound ? "ON" : "OFF";
    menuSoundButton.setAttribute("aria-pressed", String(state.sound));
    soundButton.textContent = state.sound ? "SND ON" : "SND OFF";
    soundButton.setAttribute("aria-pressed", String(state.sound));
  });
  soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    menuSoundButton.textContent = state.sound ? "ON" : "OFF";
    menuSoundButton.setAttribute("aria-pressed", String(state.sound));
    soundButton.textContent = state.sound ? "SND ON" : "SND OFF";
    soundButton.setAttribute("aria-pressed", String(state.sound));
  });

  draw();
  updateUi();
  requestAnimationFrame(loop);
})();
