(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const VIEW_WIDTH = 960;
  const VIEW_HEIGHT = 540;
  let renderDpr = 1;
  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const victoryOverlay = document.getElementById("victoryOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const startButton = document.getElementById("startButton");
  const resumeButton = document.getElementById("resumeButton");
  const soundButton = document.getElementById("soundButton");
  const mainMenu = document.getElementById("mainMenu");
  const menuPlay = document.getElementById("menuPlay");
  const menuInstructions = document.getElementById("menuInstructions");
  const menuLevels = document.getElementById("menuLevels");
  const menuSettings = document.getElementById("menuSettings");
  const menuExit = document.getElementById("menuExit");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const levelSelectionPanel = document.getElementById("levelSelectionPanel");
  const settingsPanel = document.getElementById("settingsPanel");
  const menuSoundButton = document.getElementById("menuSoundButton");
  const musicSoundButton = document.getElementById("musicSoundButton");
  const beamSoundButton = document.getElementById("beamSoundButton");
  const exitNotice = document.getElementById("exitNotice");

  const ui = {
    alignment: document.getElementById("alignmentValue"),
    alignmentMeter: document.getElementById("alignmentMeter"),
    score: document.getElementById("scoreValue"),
    time: document.getElementById("timeValue"),
    accuracy: document.getElementById("accuracyValue"),
    elapsed: document.getElementById("elapsedValue"),
    beamAlignment: document.getElementById("beamAlignmentValue"),
    beamError: document.getElementById("beamErrorValue"),
    targetStatus: document.getElementById("targetStatus"),
    levelChallenge: document.getElementById("levelChallenge"),
    status: document.getElementById("statusText"),
    levelIndicator: document.getElementById("levelIndicator"),
    hudTimer: document.getElementById("hudTimer"),
    hudScore: document.getElementById("hudScore"),
    hudProgressValue: document.getElementById("hudProgressValue"),
    hudProgressBar: document.getElementById("hudProgressBar"),
    progressTrack: document.querySelector(".progress-track"),
    hudPauseButton: document.getElementById("hudPauseButton"),
    hudRestartButton: document.getElementById("hudRestartButton")
  };

  const state = {
    running: false,
    paused: false,
    sound: true,
    music: true,
    beamSound: true,
    beamSoundTimer: 0,
    collisionSoundTimer: 0,
    musicStep: 0,
    musicTimer: null,
    score: 0,
    alignment: 100,
    remaining: 60,
    lastTime: 0,
    spawnTimer: 0,
    items: [],
    particles: [],
    rayDirection: 0,
    raySpeed: 140,
    fogPhase: 0,
    ambientMotes: Array.from({ length: 34 }, (_, index) => ({
      x: (index * 97) % VIEW_WIDTH,
      y: 80 + (index * 53) % 390,
      radius: 1 + (index % 3) * .55,
      speed: 5 + (index % 7) * 2,
      drift: (index % 5) * .6,
      color: index % 4 === 0 ? "#ffcf78" : "#5ce1e6",
      phase: index * .73
    })),
    beamDirectionMode: "nodes",
    selectedLevel: 1,
    level1Complete: false,
    level2Complete: false,
    level2Unlocked: false,
    beamAlignment: 100,
    beamAngleError: 0,
    beamOffsetError: 0,
    fogInterference: 0,
    levelCompleted: false,
    failureReason: "",
    elapsed: 0,
    accuracySamples: [],
    targetAttempts: 0,
    successfulTargetHits: 0,
    emitters: [
      { x: 430, y: 250, timer: 0, color: "#5ce1e6" },
      { x: 510, y: 250, timer: 0, color: "#ffb84d" }
    ],
    collimatorNodes: [
      { x: 330, y: 300, radius: 22, active: true, label: "NODE A", ceramic: "#d9aa83" },
      { x: 630, y: 300, radius: 22, active: true, label: "NODE B", ceramic: "#8fc0bd" }
    ],
    selectedNode: 0,
    adjustMode: false,
    layoutMode: "beginner",
    targets: [
      { x: 760, y: 300, radius: 30, openingRadius: 22, active: true, activated: false, requiredHits: 2, hits: 0, hitCooldown: 0, orientation: 0, label: "TARGET 1" },
      { x: 850, y: 300, radius: 30, openingRadius: 22, active: true, activated: false, requiredHits: 2, hits: 0, hitCooldown: 0, orientation: 0, label: "TARGET 2" }
    ],
    obstacles: [
      { x: 390, y: 410, width: 70, height: 30, type: "kiln-baffle" },
      { x: 580, y: 410, width: 70, height: 30, type: "kiln-baffle" },
      { x: 700, y: 270, width: 55, height: 55, type: "ceramic-crate" }
    ],
    thermalCracks: [
      { x: 255, y: 420, segments: [[0,0],[18,-10],[29,-28],[46,-35],[58,-52],[78,-58]], phase: 0, active: true },
      { x: 535, y: 470, segments: [[0,0],[-14,-16],[-28,-22],[-35,-40],[-54,-48]], phase: 1.7, active: true },
      { x: 690, y: 420, segments: [[0,0],[16,-8],[26,-24],[43,-31],[55,-48]], phase: 3.1, active: true }
    ],
    crackDamageCooldown: 0,
    interactionObjects: [
      { x: 110, y: 330, radius: 28, label: "NODE CONSOLE", activated: false },
      { x: 900, y: 330, radius: 28, label: "TARGET CONSOLE", activated: false }
    ],
    keys: {},
    player: { x: 210, y: 270, vx: 0, vy: 0, radius: 24 }
  };

  function random(min, max) { return min + Math.random() * (max - min); }

  function crackOrigin(crack) {
    if (state.layoutMode !== "advanced") return { x: crack.x, y: crack.y };
    const phase = crack.phase || 0;
    return {
      x: crack.x + Math.sin(state.elapsed * .72 + phase) * (18 + (crack.phase || 0) * 2),
      y: crack.y + Math.cos(state.elapsed * .58 + phase) * 12
    };
  }

  function normalizeAngleDegrees(angle) {
    let normalized = ((angle + 180) % 360 + 360) % 360 - 180;
    return normalized;
  }

  function calculateBeam() {
    const [source, aperture] = state.collimatorNodes;
    const dx = aperture.x - source.x;
    const dy = aperture.y - source.y;
    const nodeDistance = Math.hypot(dx, dy);
    if (nodeDistance < 1) {
      state.beamAlignment = 0;
      state.beamAngleError = 180;
      state.beamOffsetError = Infinity;
      return { angle: state.rayDirection * Math.PI / 180, perpendicularX: 0, perpendicularY: -1, nodeDistance: 0 };
    }

    const nodeAngle = Math.atan2(dy, dx);
    const beamAngle = state.rayDirection * Math.PI / 180;
    const beamDirectionX = Math.cos(beamAngle);
    const beamDirectionY = Math.sin(beamAngle);
    const nodeDirectionX = dx / nodeDistance;
    const nodeDirectionY = dy / nodeDistance;
    const angleDifference = normalizeAngleDegrees((beamAngle - nodeAngle) * 180 / Math.PI);

    // Signed lateral error of the aperture from the beam line through the source.
    const offsetError = dx * beamDirectionY - dy * beamDirectionX;
    const perpendicularUnitX = -beamDirectionY;
    const perpendicularUnitY = beamDirectionX;
    const angleScore = Math.max(0, 1 - Math.abs(angleDifference) / 30);
    const offsetScore = Math.max(0, 1 - Math.abs(offsetError) / 70);
    const geometricAlignment = 100 * angleScore * offsetScore;
    const fogInterference = state.layoutMode === "advanced"
      ? .12 + .11 * (.5 + .5 * Math.sin(state.fogPhase * .9 + state.elapsed * .12))
      : 0;
    state.fogInterference = fogInterference;
    state.beamAlignment = Math.round(geometricAlignment * (1 - fogInterference));
    if (state.running && state.accuracySamples.length < 600) {
      state.accuracySamples.push(state.beamAlignment);
    }
    state.beamAngleError = angleDifference;
    state.beamOffsetError = offsetError;
    return {
      angle: beamAngle,
      perpendicularX: perpendicularUnitX,
      perpendicularY: perpendicularUnitY,
      nodeDistance,
      nodeDirectionX,
      nodeDirectionY,
      nodeAngle
    };
  }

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

  function audioContext() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      return beep.ac || (beep.ac = new AudioContext());
    } catch (_) {
      return null;
    }
  }

  function tone(frequency, duration, volume = .035, type = "sine", delay = 0) {
    if (!state.sound) return;
    const ac = audioContext();
    if (!ac) return;
    if (ac.state === "suspended") ac.resume();
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.frequency.setValueAtTime(frequency, start);
    osc.type = type;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + duration + .02);
  }

  function buttonSound() {
    if (state.sound) tone(330, .055, .018, "triangle");
  }

  function victorySound() {
    [392, 493.88, 587.33, 783.99].forEach((frequency, index) => {
      tone(frequency, .38, .055, "triangle", index * .13);
    });
  }

  function stopMusic() {
    if (state.musicTimer) window.clearInterval(state.musicTimer);
    state.musicTimer = null;
  }

  function startMusic() {
    stopMusic();
    if (!state.sound || !state.music) return;
    const notes = [110, 130.81, 146.83, 130.81, 98, 110, 123.47, 98];
    state.musicStep = 0;
    state.musicTimer = window.setInterval(() => {
      if (!state.running || state.paused || !state.music || !state.sound) return;
      tone(notes[state.musicStep % notes.length], .55, .012, "sine");
      state.musicStep++;
    }, 700);
  }

  function saveAudioSettings() {
    try {
      localStorage.setItem("g1709-audio", JSON.stringify({
        sound: state.sound,
        music: state.music,
        beamSound: state.beamSound
      }));
    } catch (_) {}
  }

  function loadAudioSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem("g1709-audio"));
      if (!saved) return;
      state.sound = saved.sound !== false;
      state.music = saved.music !== false;
      state.beamSound = saved.beamSound !== false;
    } catch (_) {}
  }

  loadAudioSettings();

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem("g1709-progress"));
      state.level1Complete = saved?.level1Complete === true;
      state.level2Unlocked = state.level1Complete;
      state.level2Complete = state.level2Unlocked && saved?.level2Complete === true;
      state.selectedLevel = state.level2Unlocked && saved?.selectedLevel === 2 ? 2 : 1;
      state.layoutMode = state.selectedLevel === 2 ? "advanced" : "beginner";
    } catch (_) {}
  }

  function saveProgress() {
    try {
      localStorage.setItem("g1709-progress", JSON.stringify({
        level1Complete: state.level1Complete,
        level2Complete: state.level2Complete,
        level2Unlocked: state.level2Unlocked,
        selectedLevel: state.selectedLevel
      }));
    } catch (_) {}
  }

  loadProgress();

  function syncLevelSelection() {
    const level1Status = document.getElementById("level1Status");
    const level2Status = document.getElementById("level2Status");
    if (level1Status) level1Status.textContent = state.level1Complete ? "COMPLETE" : "AVAILABLE";
    if (level2Status) {
      level2Status.textContent = state.level2Complete ? "COMPLETE" : (state.level2Unlocked ? "AVAILABLE" : "LOCKED");
    }
    document.querySelectorAll("[data-level]").forEach(button => {
      const level = Number(button.dataset.level);
      button.classList.toggle("locked", level === 2 && !state.level2Unlocked);
      button.classList.toggle("selected", level === state.selectedLevel);
      button.setAttribute("aria-disabled", String(level === 2 && !state.level2Unlocked));
    });
    if (typeof layoutButton !== "undefined" && layoutButton) {
      layoutButton.textContent = state.layoutMode === "beginner" ? "KILN I / BEGINNER" : "KILN II / CHALLENGE";
      layoutButton.setAttribute("aria-pressed", String(state.layoutMode === "beginner"));
    }
  }

  function reset() {
    state.score = 0;
    state.alignment = 100;
    state.remaining = 60;
    state.elapsed = 0;
    state.accuracySamples = [];
    state.targetAttempts = 0;
    state.successfulTargetHits = 0;
    state.items = [];
    state.particles = [];
    state.collimatorNodes.forEach((node, index) => { node.active = true; if (index === 0) { node.x = 330; node.y = 300; } else { node.x = 630; node.y = 300; } });
    state.selectedNode = 0;
    state.adjustMode = false;
    state.rayDirection = 0;
    state.targets.forEach(target => { target.active = true; target.activated = false; target.hits = 0; target.hitCooldown = 0; });
    state.levelCompleted = false;
    state.crackDamageCooldown = 0;
    state.collisionSoundTimer = 0;
    if (state.layoutMode === "beginner") {
      state.obstacles = [];
      state.thermalCracks.forEach(crack => { crack.active = true; });
      state.targets[0].x = 760; state.targets[0].y = 300; state.targets[0].orientation = 0;
      state.targets[1].x = 850; state.targets[1].y = 300; state.targets[1].orientation = 0;
      state.targets.forEach(target => {
        target.baseX = target.x;
        target.baseY = target.y;
        target.baseOrientation = target.orientation;
        target.motionX = 0;
        target.motionY = 0;
        target.motionOrientation = 0;
      });
    } else {
      state.thermalCracks.forEach(crack => { crack.active = true; });
      state.obstacles = [
        { x: 390, y: 390, width: 86, height: 34, type: "kiln-baffle" },
        { x: 535, y: 330, width: 58, height: 92, type: "kiln-baffle" },
        { x: 650, y: 410, width: 78, height: 34, type: "kiln-baffle" },
        { x: 705, y: 235, width: 58, height: 58, type: "ceramic-crate" },
        { x: 810, y: 385, width: 72, height: 48, type: "ceramic-crate" },
        { x: 455, y: 245, width: 42, height: 42, type: "kiln-baffle" }
      ];
      state.targets[0].x = 810; state.targets[0].y = 210; state.targets[0].openingRadius = 16; state.targets[0].orientation = Math.PI;
      state.targets[1].x = 900; state.targets[1].y = 330; state.targets[1].openingRadius = 16; state.targets[1].orientation = Math.PI / 2;
      state.targets.forEach((target, index) => {
        target.baseX = target.x;
        target.baseY = target.y;
        target.baseOrientation = target.orientation;
        target.motionX = index === 0 ? 18 : 24;
        target.motionY = index === 0 ? 26 : 18;
        target.motionOrientation = index === 0 ? .18 : .24;
        target.motionPhase = index * 1.9;
      });
    }
    state.interactionObjects.forEach(object => { object.activated = false; });
    state.spawnTimer = 0;
    state.player.x = 210;
    state.player.y = 270;
    state.player.vx = 0;
    state.player.vy = 0;
  }

  function retryCurrentLevel() {
    reset();
    victoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    startOverlay.classList.add("hidden");
    state.running = true;
    state.paused = false;
    state.lastTime = performance.now();
    ui.status.textContent = "CALIBRATION ACTIVE";
    startMusic();
  }

  function showMainMenu() {
    victoryOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    startOverlay.classList.add("hidden");
    state.running = false;
    state.paused = false;
    showMenu();
  }

  function finish(levelCompleted = false, failureReason = "") {
    state.running = false;
    stopMusic();
    const grade = state.score >= 1800 ? "OPTIMAL" : state.score >= 900 ? "ACCEPTABLE" : "RECALIBRATION REQUIRED";
    const accuracy = calculateAccuracy();
    const elapsed = state.elapsed;
    const feedback = performanceFeedback(levelCompleted, accuracy);
    if (levelCompleted) {
      if (state.layoutMode === "beginner") {
        state.level1Complete = true;
        state.level2Unlocked = true;
        saveProgress();
      } else if (state.layoutMode === "advanced") {
        state.level2Complete = true;
        saveProgress();
      }
      victorySound();
      document.getElementById("victorySummary").textContent =
        `${grade} — ${state.score} points — ${accuracy}% accuracy — ${elapsed.toFixed(1)}s`;
      victoryOverlay.classList.remove("hidden");
      ui.status.textContent = "LEVEL COMPLETE";
    } else {
      document.getElementById("gameOverSummary").textContent =
        `${failureReason || "The calibration sequence expired."} ${state.score} points — ${accuracy}% accuracy — ${elapsed.toFixed(1)}s`;
      gameOverOverlay.classList.remove("hidden");
      ui.status.textContent = "MISSION FAILED";
    }
  }

  function calculateAccuracy() {
    if (state.accuracySamples.length) {
      const average = state.accuracySamples.reduce((sum, value) => sum + value, 0) / state.accuracySamples.length;
      return Math.round(average);
    }
    return state.targetAttempts ? Math.round(state.successfulTargetHits / state.targetAttempts * 100) : Math.round(state.beamAlignment);
  }

  function performanceFeedback(levelCompleted, accuracy) {
    if (levelCompleted && accuracy >= 85) return "Excellent control: precise beam alignment and efficient target activation.";
    if (levelCompleted) return "Level complete: improve node positioning to reduce beam-angle error.";
    if (accuracy >= 70) return "Good foundation: refine alignment before entering target apertures.";
    return "Practice alignment: reduce angle and lateral offset, then retry the targets.";
  }

  function checkLevelCompletion() {
    if (!state.running || state.levelCompleted) return;
    if (state.targets.length > 0 && state.targets.every(target => target.activated)) {
      state.levelCompleted = true;
      finish(true);
    }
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
      x: VIEW_WIDTH + 30,
      y: random(55, VIEW_HEIGHT - 55),
      radius: hazard ? random(17, 24) : random(13, 18),
      speed: random(150, 235),
      type: hazard ? (Math.random() < .5 ? "fracture" : "contamination") : "photon",
      pulse: random(0, Math.PI * 2)
    });
  }

  function burst(x, y, color) {
    for (let i = 0; i < 12; i++) {
      state.particles.push({ x, y, vx: random(-120, 120), vy: random(-120, 120), life: random(.3, .65), maxLife: .65, color, size: random(2, 5) });
    }
  }

  function emitParticles(dt) {
    const beam = calculateBeam();
    const source = state.collimatorNodes[0];
    state.beamSoundTimer -= dt;
    if (state.beamSound && state.sound && state.beamAlignment >= 70 && state.beamSoundTimer <= 0) {
      tone(660 + state.beamAlignment * 2, .09, .009, "triangle");
      state.beamSoundTimer = .32;
    }
    const timerEmitter = state.emitters[0];
    timerEmitter.timer -= dt;
    if (timerEmitter.timer <= 0) {
      for (let lane = -2; lane <= 2; lane++) {
        const offset = lane * 7;
        const spread = random(-.018, .018);
        state.particles.push({
          x: source.x + beam.perpendicularX * offset,
          y: source.y + beam.perpendicularY * offset,
          prevX: source.x + beam.perpendicularX * offset,
          prevY: source.y + beam.perpendicularY * offset,
          vx: Math.cos(beam.angle + spread) * state.raySpeed,
          vy: Math.sin(beam.angle + spread) * state.raySpeed,
          life: random(1.8, 2.6),
          maxLife: 2.6,
          color: lane === 0 ? "#5ce1e6" : "#79dfe0",
          size: lane === 0 ? 3 : 2,
          type: "ray"
        });
      }
      timerEmitter.timer = random(.075, .12);
    }
  }

  function interact() {
    const p = state.player;
    for (const object of state.interactionObjects) {
      if (Math.hypot(p.x - object.x, p.y - object.y) < p.radius + object.radius + 18) {
        object.activated = !object.activated;
        if (object.label === "NODE CONSOLE") {
          state.collimatorNodes.forEach(node => { node.active = object.activated || true; });
        } else {
          state.targets.forEach(target => { target.active = object.activated; });
        }
        burst(object.x, object.y, object.activated ? "#5ce1e6" : "#ff5c63");
        beep(object.activated ? 520 : 180, .12);
      }
    }
  }

  function resolveObstacles(p) {
    for (const obstacle of state.obstacles) {
      const nearestX = Math.max(obstacle.x, Math.min(p.x, obstacle.x + obstacle.width));
      const nearestY = Math.max(obstacle.y, Math.min(p.y, obstacle.y + obstacle.height));
      const dx = p.x - nearestX;
      const dy = p.y - nearestY;
      if (dx * dx + dy * dy < p.radius * p.radius) {
        if (state.collisionSoundTimer <= 0) {
          tone(95, .11, .025, "sawtooth");
          state.collisionSoundTimer = .38;
        }
        const length = Math.max(1, Math.hypot(dx, dy));
        p.x = nearestX + dx / length * p.radius;
        p.y = nearestY + dy / length * p.radius;
        p.vx *= -.15;
        p.vy *= -.15;
      }
    }
  }

  function pointSegmentDistance(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < 1e-8) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function resolveThermalCracks(p, dt) {
    state.crackDamageCooldown = Math.max(0, state.crackDamageCooldown - dt);
    for (const crack of state.thermalCracks) {
      if (!crack.active) continue;
      const origin = crackOrigin(crack);
      let previous = [0, 0];
      for (let i = 1; i < crack.segments.length; i++) {
        const next = crack.segments[i];
        const ax = origin.x + previous[0];
        const ay = origin.y + previous[1];
        const bx = origin.x + next[0];
        const by = origin.y + next[1];
        if (pointSegmentDistance(p.x, p.y, ax, ay, bx, by) <= p.radius + 6) {
          if (state.crackDamageCooldown <= 0) {
            state.alignment = Math.max(0, state.alignment - 10);
            state.score = Math.max(0, state.score - 50);
            state.crackDamageCooldown = 1.1;
            burst(p.x, p.y, "#ff5c63");
            beep(110, .16);
          }
          const dx = p.x - (ax + bx) * .5;
          const dy = p.y - (ay + by) * .5;
          const length = Math.max(1, Math.hypot(dx, dy));
          p.x += dx / length * 5;
          p.y += dy / length * 5;
          break;
        }
        previous = next;
      }
    }
  }

  function segmentAabbHit(ax, ay, bx, by, rect) {
    const dx = bx - ax;
    const dy = by - ay;
    let near = 0;
    let far = 1;
    const slabs = [
      [dx, ax - rect.x, rect.x - ax],
      [dy, ay - rect.y, rect.y - ay]
    ];
    for (let i = 0; i < 2; i++) {
      const axis = i === 0 ? dx : dy;
      const min = i === 0 ? rect.x : rect.y;
      const max = i === 0 ? rect.x + rect.width : rect.y + rect.height;
      const start = i === 0 ? ax : ay;
      if (Math.abs(axis) < 1e-8) {
        if (start < min || start > max) return false;
      } else {
        let t1 = (min - start) / axis;
        let t2 = (max - start) / axis;
        if (t1 > t2) [t1, t2] = [t2, t1];
        near = Math.max(near, t1);
        far = Math.min(far, t2);
        if (near > far) return false;
      }
    }
    return near <= far;
  }

  function segmentCircleHit(ax, ay, bx, by, cx, cy, radius) {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    if (lengthSq < 1e-8) return Math.hypot(ax - cx, ay - cy) <= radius;
    const t = Math.max(0, Math.min(1, ((cx - ax) * dx + (cy - ay) * dy) / lengthSq));
    const x = ax + dx * t;
    const y = ay + dy * t;
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
  }

  function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
    const rx = bx - ax;
    const ry = by - ay;
    const sx = dx - cx;
    const sy = dy - cy;
    const denominator = rx * sy - ry * sx;
    if (Math.abs(denominator) < 1e-8) {
      return pointSegmentDistance(cx, cy, ax, ay, bx, by) < 4 ||
        pointSegmentDistance(dx, dy, ax, ay, bx, by) < 4;
    }
    const qpx = cx - ax;
    const qpy = cy - ay;
    const t = (qpx * sy - qpy * sx) / denominator;
    const u = (qpx * ry - qpy * rx) / denominator;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function apertureSegmentHit(ax, ay, bx, by, target) {
    const nx = Math.cos(target.orientation);
    const ny = Math.sin(target.orientation);
    const tx = -ny;
    const ty = nx;
    const segmentDx = bx - ax;
    const segmentDy = by - ay;
    const denominator = segmentDx * nx + segmentDy * ny;
    if (Math.abs(denominator) < 1e-8) return false;
    const t = ((target.x - ax) * nx + (target.y - ay) * ny) / denominator;
    if (t < 0 || t > 1) return false;
    const x = ax + segmentDx * t;
    const y = ay + segmentDy * t;
    const lateral = (x - target.x) * tx + (y - target.y) * ty;
    const speed = Math.hypot(segmentDx, segmentDy);
    const movingToward = speed > 0 ? (segmentDx * nx + segmentDy * ny) / speed : 0;
    return Math.abs(lateral) <= target.openingRadius && movingToward > .55;
  }

  function beamSegmentCollision(part, ax, ay, bx, by) {
    let passedTargetAperture = false;
    for (const target of state.targets) {
      if (apertureSegmentHit(ax, ay, bx, by, target)) {
        if (target.active && !target.activated && target.hitCooldown <= 0) {
          if (state.beamAlignment < 70) {
            target.hitCooldown = .28;
            state.targetAttempts++;
          } else {
            state.targetAttempts++;
            state.successfulTargetHits++;
            target.hits++;
            target.hitCooldown = .28;
            state.score += 250;
            state.alignment = Math.min(100, state.alignment + 8);
            burst(target.x, target.y, "#ffb84d");
            beep(780, .1);
            if (target.hits >= (target.requiredHits || 2)) {
              target.activated = true;
              target.active = true;
              burst(target.x, target.y, "#5ce1e6");
              beep(920, .16);
              checkLevelCompletion();
            }
          }
        }
        passedTargetAperture = true;
        continue;
      }
      if (segmentCircleHit(ax, ay, bx, by, target.x, target.y, target.radius)) return true;
    }
    if (passedTargetAperture) return false;

    for (const obstacle of state.obstacles) {
      if (segmentAabbHit(ax, ay, bx, by, obstacle)) return true;
    }
    for (const crack of state.thermalCracks) {
      if (!crack.active) continue;
      const origin = crackOrigin(crack);
      let previous = [0, 0];
      for (let i = 1; i < crack.segments.length; i++) {
        const next = crack.segments[i];
        if (segmentsIntersect(
          ax, ay, bx, by,
          origin.x + previous[0], origin.y + previous[1],
          origin.x + next[0], origin.y + next[1]
        )) return true;
        previous = next;
      }
    }
    for (const object of state.interactionObjects) {
      if (segmentCircleHit(ax, ay, bx, by, object.x, object.y, object.radius)) return true;
    }
    for (const node of state.collimatorNodes) {
      if (Math.hypot(ax - node.x, ay - node.y) < node.radius + 8) continue;
      if (segmentCircleHit(ax, ay, bx, by, node.x, node.y, node.radius + 8)) return true;
    }
    return false;
  }

  function update(dt) {
    state.fogPhase += dt;
    state.collisionSoundTimer = Math.max(0, state.collisionSoundTimer - dt);
    if (state.layoutMode === "advanced") {
      for (const target of state.targets) {
        const phase = target.motionPhase || 0;
        target.x = target.baseX + Math.sin(state.elapsed * .62 + phase) * (target.motionX || 0);
        target.y = target.baseY + Math.cos(state.elapsed * .48 + phase) * (target.motionY || 0);
        target.orientation = target.baseOrientation + Math.sin(state.elapsed * .74 + phase) * (target.motionOrientation || 0);
      }
    }
    for (const mote of state.ambientMotes) {
      mote.y -= mote.speed * dt;
      mote.x += Math.sin(state.elapsed * .35 + mote.phase) * mote.drift * dt;
      if (mote.y < 55) {
        mote.y = 470;
        mote.x = random(70, 890);
      }
      if (mote.x < 45) mote.x = 915;
      if (mote.x > 915) mote.x = 45;
    }
    state.elapsed += dt;
    state.remaining -= dt;
    if (state.remaining <= 0) {
      state.remaining = 0;
      finish(false, "Time limit reached.");
      return;
    }
    if (state.alignment <= 0) {
      finish(false, "Alignment integrity depleted.");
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
    p.y = Math.max(38, Math.min(VIEW_HEIGHT - 38, p.y));
    resolveObstacles(p);
    resolveThermalCracks(p, dt);
    emitParticles(dt);

    for (const node of state.collimatorNodes) {
      if (Math.hypot(p.x - node.x, p.y - node.y) < p.radius + node.radius) node.active = true;
    }
    for (const target of state.targets) {
      if (target.active && Math.hypot(p.x - target.x, p.y - target.y) < p.radius + target.radius) {
        target.active = true;
      }
    }
    for (const target of state.targets) target.hitCooldown = Math.max(0, target.hitCooldown - dt);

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
      part.prevX = part.x;
      part.prevY = part.y;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.life -= dt;
      if (part.type === "ray" && beamSegmentCollision(part, part.prevX, part.prevY, part.x, part.y)) {
        burst(part.x, part.y, part.color);
        state.particles.splice(i, 1);
      } else if (part.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function drawFogAndMotes() {
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let band = 0; band < 3; band++) {
      const y = 130 + band * 145 + Math.sin(state.fogPhase * (.18 + band * .025) + band) * 18;
      const x = ((state.fogPhase * (9 + band * 3)) % 230) - 115;
      const gradient = ctx.createRadialGradient(480 + x, y, 20, 480 + x, y, 260);
      const density = state.layoutMode === "advanced" ? .11 + .055 * (.5 + .5 * Math.sin(state.fogPhase * .9 + band)) : .075;
      gradient.addColorStop(0, `rgba(190,210,205,${density})`);
      gradient.addColorStop(.55, `rgba(150,170,165,${density * .47})`);
      gradient.addColorStop(1, "rgba(150,170,165,0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(480 + x, y, 260, 38 + band * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const mote of state.ambientMotes) {
      const shimmer = .45 + Math.sin(state.elapsed * 2.2 + mote.phase) * .25;
      ctx.fillStyle = mote.color;
      ctx.globalAlpha = Math.max(.08, shimmer);
      ctx.shadowColor = mote.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawBackground() {
    if (state.layoutMode === "beginner") {
      drawBeginnerKiln();
      return;
    }
    const horizon = 385;
    const flicker = 0.94 + Math.sin(performance.now() * .004) * .04;

    // Recessed chamber walls
    ctx.fillStyle = "#171923";
    ctx.fillRect(0, 0, VIEW_WIDTH, horizon);
    ctx.fillStyle = "#29241f";
    ctx.beginPath();
    ctx.moveTo(62, 50); ctx.lineTo(898, 50); ctx.lineTo(830, horizon); ctx.lineTo(130, horizon); ctx.closePath();
    ctx.fill();

    // Left and right masonry walls
    ctx.fillStyle = "#34302b";
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(62, 50); ctx.lineTo(130, horizon); ctx.lineTo(0, VIEW_HEIGHT); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2b2927";
    ctx.beginPath(); ctx.moveTo(VIEW_WIDTH, 0); ctx.lineTo(898, 50); ctx.lineTo(830, horizon); ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT); ctx.closePath(); ctx.fill();

    // Brick courses and mortar
    ctx.strokeStyle = "rgba(10,8,8,.38)";
    ctx.lineWidth = 2;
    for (let y = 78; y < horizon; y += 38) {
      ctx.beginPath(); ctx.moveTo(62 + (y - 78) * .18, y); ctx.lineTo(898 - (y - 78) * .18, y); ctx.stroke();
      const offset = ((y / 38) % 2) * 34;
      for (let x = 90 + offset; x < 850; x += 68) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (y - 78) * .035, y + 38); ctx.stroke();
      }
    }

    // Kiln doorway, arch and hot inner glow
    ctx.save();
    ctx.translate(480, 380);
    ctx.fillStyle = "#100d0d";
    ctx.beginPath();
    ctx.moveTo(-86, 0); ctx.lineTo(-86, -112);
    ctx.bezierCurveTo(-86, -220, 86, -220, 86, -112);
    ctx.lineTo(86, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6a3522";
    ctx.beginPath();
    ctx.moveTo(-68, 0); ctx.lineTo(-68, -108);
    ctx.bezierCurveTo(-68, -188, 68, -188, 68, -108);
    ctx.lineTo(68, 0); ctx.closePath(); ctx.fill();
    const glow = ctx.createRadialGradient(0, -74, 8, 0, -74, 85);
    glow.addColorStop(0, `rgba(255,205,112,${.85 * flicker})`);
    glow.addColorStop(.45, "rgba(235,104,48,.55)");
    glow.addColorStop(1, "rgba(76,31,22,.15)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -72, 82, Math.PI, 0); ctx.lineTo(68, 0); ctx.lineTo(-68,0); ctx.closePath(); ctx.fill();
    ctx.restore();

    // Stone/tile floor
    const floor = ctx.createLinearGradient(0, horizon, 0, VIEW_HEIGHT);
    floor.addColorStop(0, "#51463b");
    floor.addColorStop(1, "#242126");
    ctx.fillStyle = floor;
    ctx.beginPath(); ctx.moveTo(130, horizon); ctx.lineTo(830, horizon); ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT); ctx.lineTo(0, VIEW_HEIGHT); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(20,17,18,.5)";
    ctx.lineWidth = 2;
    for (let y = horizon + 22; y < VIEW_HEIGHT; y += 38) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VIEW_WIDTH, y); ctx.stroke();
    }
    for (let x = -80; x < VIEW_WIDTH + 80; x += 92) {
      ctx.beginPath(); ctx.moveTo(480 + (x - 480) * .22, horizon); ctx.lineTo(x, VIEW_HEIGHT); ctx.stroke();
    }

    // Ceramic decoration: shelves and vessels
    ctx.fillStyle = "#17131a";
    ctx.fillRect(100, 238, 205, 12);
    ctx.fillRect(655, 238, 205, 12);
    drawPot(145, 238, 30, "#b56a3d", "#d69b68");
    drawPot(205, 238, 23, "#667c75", "#9daf9d");
    drawVase(260, 238, 20, "#aeb0a5", "#d2d0c2");
    drawPot(700, 238, 26, "#8d5a43", "#c47b58");
    drawVase(765, 238, 22, "#c0a66b", "#d8c58c");
    drawPot(825, 238, 18, "#6f7f8d", "#9aaab5");

    // Glowing wall sconces
    drawSconce(48, 155);
    drawSconce(912, 155);

    // Warm pools of light
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const leftLight = ctx.createRadialGradient(48, 155, 4, 48, 155, 150);
    leftLight.addColorStop(0, `rgba(255,184,77,${.38 * flicker})`);
    leftLight.addColorStop(1, "rgba(255,184,77,0)");
    ctx.fillStyle = leftLight; ctx.fillRect(0, 0, 200, 310);
    const rightLight = ctx.createRadialGradient(912, 155, 4, 912, 155, 150);
    rightLight.addColorStop(0, `rgba(255,184,77,${.38 * flicker})`);
    rightLight.addColorStop(1, "rgba(255,184,77,0)");
    ctx.fillStyle = rightLight; ctx.fillRect(760, 0, 200, 310);
    ctx.restore();
  }

  function drawBeginnerKiln() {
    ctx.fillStyle = "#201d22";
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    ctx.fillStyle = "#383238";
    ctx.fillRect(0, 0, 54, VIEW_HEIGHT);
    ctx.fillRect(VIEW_WIDTH - 54, 0, 54, VIEW_HEIGHT);
    ctx.fillStyle = "#4a4141";
    ctx.fillRect(54, 48, VIEW_WIDTH - 108, 48);

    ctx.strokeStyle = "rgba(255,255,255,.12)";
    ctx.lineWidth = 2;
    for (let y = 96; y < 385; y += 48) {
      ctx.beginPath(); ctx.moveTo(54, y); ctx.lineTo(VIEW_WIDTH - 54, y); ctx.stroke();
    }
    for (let x = 54; x < VIEW_WIDTH - 54; x += 72) {
      ctx.beginPath(); ctx.moveTo(x, 96); ctx.lineTo(x, 385); ctx.stroke();
    }

    ctx.fillStyle = "#62584f";
    ctx.beginPath();
    ctx.moveTo(54, 385); ctx.lineTo(VIEW_WIDTH - 54, 385);
    ctx.lineTo(VIEW_WIDTH, VIEW_HEIGHT); ctx.lineTo(0, VIEW_HEIGHT); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "#17141a";
    ctx.fillRect(92, 280, 170, 12);
    drawPot(125, 280, 24, "#b56a3d", "#d69b68");
    drawPot(205, 280, 20, "#667c75", "#9daf9d");

    ctx.fillStyle = "#17141a";
    ctx.fillRect(VIEW_WIDTH - 262, 280, 170, 12);
    drawVase(VIEW_WIDTH - 220, 280, 18, "#c0a66b", "#d8c58c");

    ctx.fillStyle = "#100d0d";
    ctx.beginPath();
    ctx.arc(480, 335, 72, Math.PI, 0);
    ctx.lineTo(552, 385); ctx.lineTo(408, 385); ctx.closePath(); ctx.fill();

    ctx.fillStyle = "rgba(255,184,77,.55)";
    ctx.beginPath(); ctx.arc(480, 335, 48, 0, Math.PI * 2); ctx.fill();

    drawSconce(54, 180);
    drawSconce(VIEW_WIDTH - 54, 180);
  }

  function drawPot(x, baseY, radius, fill, rim) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - radius * .72, baseY);
    ctx.bezierCurveTo(x - radius, baseY - radius * 1.1, x - radius * .7, baseY - radius * 1.8, x - radius * .42, baseY - radius * 1.9);
    ctx.lineTo(x + radius * .42, baseY - radius * 1.9);
    ctx.bezierCurveTo(x + radius * .7, baseY - radius * 1.1, x + radius, baseY - radius * 1.1, x + radius * .72, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rim;
    ctx.fillRect(x - radius * .48, baseY - radius * 2.03, radius * .96, radius * .18);
  }

  function drawVase(x, baseY, radius, fill, rim) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - radius * .45, baseY);
    ctx.bezierCurveTo(x - radius, baseY - radius * .7, x - radius * .55, baseY - radius * 1.75, x - radius * .22, baseY - radius * 2.15);
    ctx.lineTo(x + radius * .22, baseY - radius * 2.15);
    ctx.bezierCurveTo(x + radius * .55, baseY - radius * 1.75, x + radius, baseY - radius * .7, x + radius * .45, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = rim;
    ctx.fillRect(x - radius * .3, baseY - radius * 2.22, radius * .6, radius * .16);
  }

  function drawSconce(x, y) {
    ctx.fillStyle = "#17141a";
    ctx.fillRect(x - 5, y - 28, 10, 58);
    ctx.strokeStyle = "#9a7043";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 32, 15, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = "#ffcf78";
    ctx.shadowColor = "#ffb84d"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.ellipse(x, y - 27, 5, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawEnvironmentalLighting() {
    const time = performance.now() * .001;
    const flickerA = .82 + Math.sin(time * 7.3) * .08 + Math.sin(time * 13.1) * .04;
    const flickerB = .78 + Math.sin(time * 5.8 + 1.4) * .09;

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const light of [
      { x: 54, y: 180, flicker: flickerA },
      { x: VIEW_WIDTH - 54, y: 180, flicker: flickerB }
    ]) {
      const gradient = ctx.createRadialGradient(light.x, light.y, 4, light.x, light.y, 180);
      gradient.addColorStop(0, `rgba(255,195,95,${.28 * light.flicker})`);
      gradient.addColorStop(.5, `rgba(255,154,62,${.1 * light.flicker})`);
      gradient.addColorStop(1, "rgba(255,154,62,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(light.x - 180, light.y - 180, 360, 360);
    }

    const kilnGlow = ctx.createRadialGradient(480, 335, 10, 480, 335, 150);
    kilnGlow.addColorStop(0, `rgba(255,190,90,${.22 * flickerA})`);
    kilnGlow.addColorStop(1, "rgba(255,90,35,0)");
    ctx.fillStyle = kilnGlow;
    ctx.fillRect(330, 185, 300, 300);
    ctx.restore();
  }

  function drawThermalCracks() {
    const time = performance.now() * .001;
    for (const crack of state.thermalCracks) {
      if (!crack.active) continue;
      const pulse = .68 + Math.sin(time * 4.2 + crack.phase) * .22;
      const origin = crackOrigin(crack);
      ctx.save();
      ctx.translate(origin.x, origin.y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      ctx.strokeStyle = `rgba(255,92,99,${.18 * pulse})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const point of crack.segments.slice(1)) ctx.lineTo(point[0], point[1]);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255,184,77,${.9 * pulse})`;
      ctx.shadowColor = "#ff5c63";
      ctx.shadowBlur = 12 * pulse;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (const point of crack.segments.slice(1)) ctx.lineTo(point[0], point[1]);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,207,120,${.7 * pulse})`;
      for (let i = 0; i < crack.segments.length; i++) {
        if (i % 2 === 0) {
          const point = crack.segments[i];
          ctx.beginPath(); ctx.arc(point[0], point[1], 1.8 + pulse, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  function drawCollimatorNodes() {
    for (const node of state.collimatorNodes) {
      ctx.save();
      ctx.translate(node.x, node.y);
      ctx.fillStyle = node.ceramic;
      ctx.beginPath(); ctx.roundRect(-29, -29, 58, 58, 10); ctx.fill();
      ctx.strokeStyle = "#efe2cf";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.shadowColor = node.active ? "#5ce1e6" : "#8997aa";
      ctx.shadowBlur = node.active ? 18 : 4;
      ctx.strokeStyle = node.active ? "#5ce1e6" : "#8997aa";
      ctx.fillStyle = node.active ? "rgba(92,225,230,.18)" : "rgba(137,151,170,.12)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, node.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      if (state.collimatorNodes[state.selectedNode] === node) {
        ctx.strokeStyle = "#fff1bd";
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(0, 0, node.radius + 8, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = "#09111f";
      ctx.font = "700 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(node.label, 0, 41);
      ctx.restore();
    }

    const a = state.collimatorNodes[0];
    const b = state.collimatorNodes[1];
    ctx.save();
    ctx.strokeStyle = "rgba(92,225,230,.35)";
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.restore();
  }

  function drawTargets() {
    for (const target of state.targets) {
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.rotate(target.orientation);
      ctx.globalAlpha = target.active ? 1 : .28;
      ctx.strokeStyle = target.activated ? "#5ce1e6" : (target.active ? "#ffb84d" : "#8997aa");
      ctx.fillStyle = target.activated ? "rgba(92,225,230,.22)" : "rgba(255,184,77,.12)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, target.radius, -Math.PI / 2, Math.PI / 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -target.openingRadius); ctx.lineTo(target.radius + 10, -target.openingRadius);
      ctx.moveTo(0, target.openingRadius); ctx.lineTo(target.radius + 10, target.openingRadius); ctx.stroke();
      ctx.beginPath(); ctx.arc(target.radius * .15, 0, target.openingRadius * .55, 0, Math.PI * 2);
      ctx.fillStyle = target.activated ? "rgba(92,225,230,.65)" : "rgba(255,207,120,.35)"; ctx.fill();
      ctx.strokeStyle = target.activated ? "#dfffff" : "#ffcf78"; ctx.stroke();
      ctx.rotate(-target.orientation);
      ctx.fillStyle = "#fff1bd";
      ctx.font = "700 8px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${target.label || "TARGET"} ${target.activated ? "ACTIVE" : `${target.hits}/${target.requiredHits}`}`, 0, target.radius + 18);
      ctx.restore();
    }
  }

  function drawObstacles() {
    for (const obstacle of state.obstacles) {
      ctx.save();
      ctx.fillStyle = obstacle.type === "kiln-baffle" ? "#5a5149" : "#76624f";
      ctx.strokeStyle = "#a88d70";
      ctx.lineWidth = 2;
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      ctx.strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      if (obstacle.type === "ceramic-crate") {
        ctx.beginPath();
        ctx.moveTo(obstacle.x + 8, obstacle.y + 8); ctx.lineTo(obstacle.x + obstacle.width - 8, obstacle.y + obstacle.height - 8);
        ctx.moveTo(obstacle.x + obstacle.width - 8, obstacle.y + 8); ctx.lineTo(obstacle.x + 8, obstacle.y + obstacle.height - 8);
        ctx.stroke();
      }
      if (state.layoutMode !== "beginner") {
        ctx.fillStyle = "rgba(255,184,77,.18)";
        ctx.fillRect(obstacle.x + 4, obstacle.y + 4, obstacle.width - 8, 3);
      }
      ctx.restore();
    }
  }

  function drawInteractionObjects() {
    for (const object of state.interactionObjects) {
      ctx.save();
      ctx.translate(object.x, object.y);
      ctx.fillStyle = object.activated ? "rgba(92,225,230,.22)" : "rgba(137,151,170,.16)";
      ctx.strokeStyle = object.activated ? "#5ce1e6" : "#8997aa";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.rect(-18, -22, 36, 44); ctx.fill(); ctx.stroke();
      ctx.fillStyle = object.activated ? "#5ce1e6" : "#8997aa";
      ctx.fillRect(-10, -12, 20, 5);
      ctx.font = "8px monospace";
      ctx.textAlign = "center";
      ctx.fillText("E", 0, 14);
      ctx.restore();
    }
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (dpr === renderDpr && canvas.width === Math.round(VIEW_WIDTH * dpr) && canvas.height === Math.round(VIEW_HEIGHT * dpr)) return;
    renderDpr = dpr;
    canvas.width = Math.round(VIEW_WIDTH * dpr);
    canvas.height = Math.round(VIEW_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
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
    ctx.beginPath(); ctx.moveTo(p.x + 28, p.y); ctx.lineTo(VIEW_WIDTH, p.y); ctx.stroke();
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
    drawEnvironmentalLighting();
    drawFogAndMotes();
    drawThermalCracks();
    drawCollimatorNodes();
    drawTargets();
    drawObstacles();
    drawInteractionObjects();
    for (const item of state.items) drawItem(item);
    drawPlayer(state.player);
    for (const part of state.particles) {
      ctx.globalAlpha = Math.max(0, part.life / (part.maxLife || 1));
      ctx.fillStyle = part.color;
      if (part.type === "ray") {
        ctx.strokeStyle = part.color;
        ctx.lineWidth = part.size || 2;
        ctx.shadowColor = part.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(part.prevX, part.prevY);
        ctx.lineTo(part.x, part.y);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else {
        ctx.fillRect(part.x - (part.size || 2) / 2, part.y - (part.size || 2) / 2, part.size || 4, part.size || 4);
      }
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
    if (ui.hudScore) ui.hudScore.textContent = String(state.score).padStart(4, "0");
    ui.time.textContent = state.remaining.toFixed(1);
    if (ui.hudTimer) ui.hudTimer.textContent = state.remaining.toFixed(1);
    if (ui.accuracy) ui.accuracy.textContent = `${calculateAccuracy()}%`;
    if (ui.elapsed) ui.elapsed.textContent = `${state.elapsed.toFixed(1)}s`;
    if (ui.beamAlignment) ui.beamAlignment.textContent = `${state.beamAlignment}%`;
    if (ui.beamError) {
      const offset = Number.isFinite(state.beamOffsetError) ? state.beamOffsetError.toFixed(1) : "—";
      const fog = state.layoutMode === "advanced" ? ` // FOG ${Math.round(state.fogInterference * 100)}%` : "";
      ui.beamError.textContent = `ANGLE ${state.beamAngleError.toFixed(1)}° // OFFSET ${offset}${fog}`;
    }
    if (ui.targetStatus) {
      const activeCount = state.targets.filter(target => target.activated).length;
      ui.targetStatus.textContent = `Targets: ${activeCount} / ${state.targets.length} active`;
      if (ui.hudProgressValue) ui.hudProgressValue.textContent = `${activeCount} / ${state.targets.length}`;
      if (ui.hudProgressBar) ui.hudProgressBar.style.width = `${state.targets.length ? activeCount / state.targets.length * 100 : 0}%`;
      if (ui.progressTrack) ui.progressTrack.setAttribute("aria-valuenow", String(activeCount));
      if (ui.progressTrack) ui.progressTrack.setAttribute("aria-valuemax", String(state.targets.length));
    }
    if (ui.levelIndicator) {
      ui.levelIndicator.textContent = state.layoutMode === "beginner" ? "I / BEGINNER" : "II / CHALLENGE";
    }
    if (ui.hudPauseButton) ui.hudPauseButton.textContent = state.paused ? "RESUME" : "PAUSE";
    if (ui.levelChallenge) {
      ui.levelChallenge.textContent = state.layoutMode === "beginner"
        ? "Beginner challenge: achieve 70% beam alignment and activate both targets."
        : "Kiln II challenge: route the beam around dense obstacles and activate both relocated targets.";
    }
  }

  function loop(now) {
    const elapsed = state.lastTime ? (now - state.lastTime) / 1000 : 0;
    const dt = Math.min(.05, elapsed);
    state.lastTime = now;
    if (state.running && !state.paused) update(dt);
    ctx.setTransform(renderDpr, 0, 0, renderDpr, 0, 0);
    draw();
    updateUi();
    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resizeCanvas);

  const rayDirectionInput = document.getElementById("rayDirection");
  const rayDirectionValue = document.getElementById("rayDirectionValue");
  const raySpeedInput = document.getElementById("raySpeed");
  const raySpeedValue = document.getElementById("raySpeedValue");
  const layoutButton = document.getElementById("layoutButton");
  if (layoutButton) {
    layoutButton.addEventListener("click", () => {
      if (state.layoutMode === "beginner" && !state.level2Unlocked) {
        layoutButton.textContent = "KILN I / BEGINNER";
        return;
      }
      state.layoutMode = state.layoutMode === "beginner" ? "advanced" : "beginner";
      state.selectedLevel = state.layoutMode === "advanced" ? 2 : 1;
      saveProgress();
      layoutButton.textContent = state.layoutMode === "beginner" ? "KILN I / BEGINNER" : "KILN II / CHALLENGE";
      layoutButton.setAttribute("aria-pressed", String(state.layoutMode === "beginner"));
      reset();
      if (ui.levelIndicator) ui.levelIndicator.textContent = state.layoutMode === "beginner" ? "I / BEGINNER" : "II / CHALLENGE";
    });
  }
  rayDirectionInput.addEventListener("input", () => {
    state.rayDirection = Number(rayDirectionInput.value);
    rayDirectionValue.textContent = `${state.rayDirection}°`;
  });
  raySpeedInput.addEventListener("input", () => {
    state.raySpeed = Number(raySpeedInput.value);
    raySpeedValue.textContent = String(state.raySpeed);
  });

  startButton.addEventListener("click", startGame);
  resumeButton.addEventListener("click", togglePause);
  document.getElementById("victoryRetryButton").addEventListener("click", retryCurrentLevel);
  document.getElementById("gameOverRetryButton").addEventListener("click", retryCurrentLevel);
  document.getElementById("victoryMenuButton").addEventListener("click", showMainMenu);
  document.getElementById("gameOverMenuButton").addEventListener("click", showMainMenu);
  ui.hudPauseButton.addEventListener("click", () => {
    buttonSound();
    togglePause();
  });
  ui.hudRestartButton.addEventListener("click", () => {
    buttonSound();
    reset();
    state.running = true;
    state.paused = false;
    pauseOverlay.classList.add("hidden");
    startOverlay.classList.add("hidden");
    mainMenu.classList.add("hidden");
    ui.status.textContent = "CALIBRATION ACTIVE";
    state.lastTime = performance.now();
    startMusic();
  });

  function syncRayToNodes() {
    state.rayDirection = normalizeAngleDegrees(
      Math.atan2(
        state.collimatorNodes[1].y - state.collimatorNodes[0].y,
        state.collimatorNodes[1].x - state.collimatorNodes[0].x
      ) * 180 / Math.PI
    );
    rayDirectionInput.value = String(Math.round(state.rayDirection));
    rayDirectionValue.textContent = `${Math.round(state.rayDirection)}°`;
  }

  function moveSelectedNode(direction, step = 5) {
    const node = state.collimatorNodes[state.selectedNode];
    if (direction === "left") node.x -= step;
    if (direction === "right") node.x += step;
    if (direction === "up") node.y -= step;
    if (direction === "down") node.y += step;
    node.x = Math.max(55, Math.min(VIEW_WIDTH - 55, node.x));
    node.y = Math.max(55, Math.min(VIEW_HEIGHT - 55, node.y));
    syncRayToNodes();
  }

  const touchKeyMap = {
    up: "ArrowUp",
    down: "ArrowDown",
    left: "ArrowLeft",
    right: "ArrowRight"
  };
  document.querySelectorAll("[data-touch-direction]").forEach(button => {
    let repeatTimer = null;
    const direction = button.dataset.touchDirection;
    const stop = () => {
      if (repeatTimer) window.clearInterval(repeatTimer);
      repeatTimer = null;
      state.keys[touchKeyMap[direction]] = false;
      button.classList.remove("active");
    };
    const start = event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      button.classList.add("active");
      const apply = () => {
        if (state.adjustMode) moveSelectedNode(direction);
        else state.keys[touchKeyMap[direction]] = true;
      };
      apply();
      repeatTimer = window.setInterval(apply, state.adjustMode ? 70 : 16);
    };
    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", stop);
    button.addEventListener("pointercancel", stop);
    button.addEventListener("pointerleave", stop);
  });

  document.querySelectorAll("[data-touch-action]").forEach(button => {
    button.addEventListener("pointerdown", event => {
      event.preventDefault();
      button.setPointerCapture?.(event.pointerId);
      button.classList.add("active");
      const action = button.dataset.touchAction;
      if (action === "interact") interact();
      if (action === "node") {
        state.adjustMode = !state.adjustMode;
        ui.status.textContent = state.adjustMode
          ? `NODE ADJUSTMENT: ${state.collimatorNodes[state.selectedNode].label}`
          : "CALIBRATION ACTIVE";
      }
      if (action === "node1" || action === "node2") {
        state.selectedNode = action === "node1" ? 0 : 1;
        state.adjustMode = true;
        ui.status.textContent = `NODE ADJUSTMENT: ${state.collimatorNodes[state.selectedNode].label}`;
      }
      if (action === "ray-left" || action === "ray-right") {
        state.rayDirection = action === "ray-left"
          ? Math.max(-180, state.rayDirection - 5)
          : Math.min(180, state.rayDirection + 5);
        rayDirectionInput.value = String(state.rayDirection);
        rayDirectionValue.textContent = `${state.rayDirection}°`;
      }
      if (action === "pause") togglePause();
    });
    const deactivate = () => button.classList.remove("active");
    button.addEventListener("pointerup", deactivate);
    button.addEventListener("pointercancel", deactivate);
  });

  window.addEventListener("keydown", e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    state.keys[key] = true;
    if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
    if (key === "p") togglePause();
    if (key === "e") interact();
    if (key === "1" || key === "2") {
      state.selectedNode = key === "1" ? 0 : 1;
      if (state.adjustMode) ui.status.textContent = `NODE ADJUSTMENT: ${state.collimatorNodes[state.selectedNode].label}`;
    }
    if (key === "n") {
      state.adjustMode = !state.adjustMode;
      ui.status.textContent = state.adjustMode
        ? `NODE ADJUSTMENT: ${state.collimatorNodes[state.selectedNode].label}`
        : "CALIBRATION ACTIVE";
    }
    if (state.adjustMode) {
      const node = state.collimatorNodes[state.selectedNode];
      const step = e.shiftKey ? 12 : 4;
      if (key === "ArrowLeft") node.x -= step;
      if (key === "ArrowRight") node.x += step;
      if (key === "ArrowUp") node.y -= step;
      if (key === "ArrowDown") node.y += step;
      node.x = Math.max(55, Math.min(VIEW_WIDTH - 55, node.x));
      node.y = Math.max(55, Math.min(VIEW_HEIGHT - 55, node.y));
      if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) {
        syncRayToNodes();
      }
    }
    if (key === "[") {
      state.rayDirection = Math.max(-180, state.rayDirection - 5);
      if (rayDirectionInput) {
        rayDirectionInput.value = String(state.rayDirection);
        rayDirectionValue.textContent = `${state.rayDirection}°`;
      }
    }
    if (key === "]") {
      state.rayDirection = Math.min(180, state.rayDirection + 5);
      if (rayDirectionInput) {
        rayDirectionInput.value = String(state.rayDirection);
        rayDirectionValue.textContent = `${state.rayDirection}°`;
      }
    }
  });
  window.addEventListener("keyup", e => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    state.keys[key] = false;
  });

  let pointerActive = false;
  let draggedNodeIndex = -1;

  function canvasCoordinates(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * VIEW_WIDTH / rect.width,
      y: (e.clientY - rect.top) * VIEW_HEIGHT / rect.height
    };
  }

  function movePlayerFromPointer(e) {
    const point = canvasCoordinates(e);
    state.player.x = Math.min(380, Math.max(55, point.x));
    state.player.y = Math.max(38, Math.min(VIEW_HEIGHT - 38, point.y));
  }
  canvas.addEventListener("pointerdown", e => {
    const point = canvasCoordinates(e);
    let nearestIndex = -1;
    let nearestDistance = Infinity;
    state.collimatorNodes.forEach((node, index) => {
      const distance = Math.hypot(point.x - node.x, point.y - node.y);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });
    pointerActive = true;
    canvas.setPointerCapture(e.pointerId);
    if (nearestIndex >= 0 && nearestDistance <= 55) {
      draggedNodeIndex = nearestIndex;
      state.selectedNode = nearestIndex;
      state.adjustMode = true;
      ui.status.textContent = `NODE ADJUSTMENT: ${state.collimatorNodes[nearestIndex].label}`;
    } else {
      draggedNodeIndex = -1;
      movePlayerFromPointer(e);
    }
  });
  canvas.addEventListener("pointermove", e => {
    if (!pointerActive) return;
    if (draggedNodeIndex >= 0) {
      const point = canvasCoordinates(e);
      const node = state.collimatorNodes[draggedNodeIndex];
      node.x = Math.max(55, Math.min(VIEW_WIDTH - 55, point.x));
      node.y = Math.max(55, Math.min(VIEW_HEIGHT - 55, point.y));
      syncRayToNodes();
    } else {
      movePlayerFromPointer(e);
    }
  });
  canvas.addEventListener("pointerup", () => {
    pointerActive = false;
    draggedNodeIndex = -1;
  });
  canvas.addEventListener("pointercancel", () => {
    pointerActive = false;
    draggedNodeIndex = -1;
  });

  canvas.addEventListener("dblclick", e => {
    const point = canvasCoordinates(e);
    let nearest = -1;
    let nearestDistance = Infinity;
    state.collimatorNodes.forEach((node, index) => {
      const distance = Math.hypot(point.x - node.x, point.y - node.y);
      if (distance < nearestDistance) { nearestDistance = distance; nearest = index; }
    });
    if (nearest >= 0 && nearestDistance < 55) {
      state.selectedNode = nearest;
      state.adjustMode = true;
      ui.status.textContent = `NODE ADJUSTMENT: ${state.collimatorNodes[nearest].label}`;
    }
  });

  function startGame() {
    reset();
    state.running = true;
    state.paused = false;
    mainMenu.classList.add("hidden");
    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    ui.status.textContent = "CALIBRATION ACTIVE";
    state.lastTime = performance.now();
    audioContext();
    startMusic();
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
  menuLevels.addEventListener("click", () => {
    syncLevelSelection();
    showMenuPanel(levelSelectionPanel);
  });
  menuSettings.addEventListener("click", () => showMenuPanel(settingsPanel));
  document.querySelectorAll("[data-level]").forEach(button => {
    button.addEventListener("click", () => {
      const level = Number(button.dataset.level);
      if (level === 2 && !state.level2Unlocked) {
        document.getElementById("levelSelectNotice").textContent = "Complete Level 1 to unlock Level 2.";
        return;
      }
      state.selectedLevel = level;
      state.layoutMode = level === 2 ? "advanced" : "beginner";
      saveProgress();
      syncLevelSelection();
      document.getElementById("levelSelectNotice").textContent = `Level ${level} selected.`;
      startGame();
    });
  });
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

  function syncAudioButtons() {
    menuSoundButton.textContent = state.sound ? "ON" : "OFF";
    menuSoundButton.setAttribute("aria-pressed", String(state.sound));
    musicSoundButton.textContent = state.music ? "ON" : "OFF";
    musicSoundButton.setAttribute("aria-pressed", String(state.music));
    beamSoundButton.textContent = state.beamSound ? "ON" : "OFF";
    beamSoundButton.setAttribute("aria-pressed", String(state.beamSound));
    soundButton.textContent = state.sound ? "SND ON" : "SND OFF";
    soundButton.setAttribute("aria-pressed", String(state.sound));
  }

  menuSoundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    if (!state.sound) stopMusic();
    else if (state.running) startMusic();
    syncAudioButtons();
    saveAudioSettings();
  });
  soundButton.addEventListener("click", () => {
    state.sound = !state.sound;
    if (!state.sound) stopMusic();
    else if (state.running) startMusic();
    syncAudioButtons();
    saveAudioSettings();
  });
  musicSoundButton.addEventListener("click", () => {
    state.music = !state.music;
    if (state.music && state.running) startMusic();
    else stopMusic();
    syncAudioButtons();
    saveAudioSettings();
  });
  beamSoundButton.addEventListener("click", () => {
    state.beamSound = !state.beamSound;
    syncAudioButtons();
    saveAudioSettings();
  });

  document.addEventListener("click", event => {
    if (event.target.closest("button") && event.target.id !== "menuSoundButton" && event.target.id !== "soundButton") buttonSound();
  }, true);

  resizeCanvas();
  syncLevelSelection();
  syncAudioButtons();
  draw();
  updateUi();
  requestAnimationFrame(loop);
})();
