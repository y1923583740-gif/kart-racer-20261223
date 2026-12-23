// Lantern Market GP — race loop: countdown on the grid, three laps against
// seven AI karts, item crates, beat-pad boosts, drift charging, an alley
// shortcut, live position and a results table at the finish.
import {
  W, H, SEG_LEN, MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_DECEL, OFFROAD_LIMIT,
  CENTRIFUGAL, TOTAL_LAPS, ITEM_KEYS, ITEMS,
} from './config.js';
import { buildTrack, findSegment, segments, trackLength } from './track.js';
import { makeRacers, updateAI, tickTimers, rankRacers, racingLine } from './karts.js';
import { render, touchButtons } from './render.js';
import { keys, initInput, takePresses, setTouch } from './input.js';
import { initAudio, engine, sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

buildTrack();

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');

const state = {
  phase: 'title',
  racers: makeRacers(),
  player: null,
  position: 8,
  time: 0,
  raceTime: 0,
  countdown: 3.6,
  lastCount: 4,
  message: '',
  messageT: 0,
  particles: [],
  driftCharge: 0,
  drifting: false,
  offroad: false,
  paused: false,
  curveShift: 0,
  lapStart: 0,
  bestLap: Infinity,
  autopilot: false,
};
state.player = state.racers[0];

function say(text) { status.textContent = text; }
function announce(text, seconds = 2.2) {
  state.message = text;
  state.messageT = seconds;
  say(text);
}

function resetRace() {
  state.racers = makeRacers();
  state.player = state.racers[0];
  state.position = state.racers.length;
  state.raceTime = 0;
  state.countdown = 3.6;
  state.lastCount = 4;
  state.driftCharge = 0;
  state.drifting = false;
  state.particles = [];
  state.lapStart = 0;
  state.bestLap = Infinity;
  state.paused = false;
  for (const seg of segments) {
    if (seg.crates) for (const crate of seg.crates) crate.taken = 0;
  }
}

function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  announce('On the grid — 8 karts, 3 laps!', 2.6);
}

function giveItem(racer) {
  // Comeback weighting: trailing racers draw stronger items more often.
  const ranked = rankRacers(state.racers);
  const place = ranked.indexOf(racer) + 1;
  const pool = place >= 6
    ? ['chili', 'chili', 'cracker', 'magnet']
    : place >= 3
      ? ['chili', 'shield', 'cracker', 'magnet']
      : ['shield', 'magnet', 'chili'];
  racer.item = pool[Math.floor(Math.random() * pool.length)];
  if (racer.isPlayer) {
    sfx.pickup();
    announce(`${ITEMS[racer.item].icon} ${ITEMS[racer.item].label}!`, 1.8);
  }
}

function spinOut(racer, byPlayer) {
  if (racer.shield > 0) {
    racer.shield = 0;
    if (racer.isPlayer) { sfx.shield(); announce('🏮 Shield ate the hit!', 1.8); }
    return;
  }
  racer.spin = 1.1;
  racer.speed *= 0.25;
  if (racer.isPlayer) { sfx.spin(); announce('💥 Spun out!', 1.8); }
  else if (byPlayer) announce(`🧨 ${racer.name} spun out!`, 1.8);
}

function useItem(racer) {
  if (!racer.item || racer.spin > 0) return;
  const item = racer.item;
  racer.item = null;
  if (item === 'chili') {
    racer.boost = Math.max(racer.boost, 2.4);
    if (racer.isPlayer) { sfx.boost(); announce('🌶 CHILI BOOST!', 1.5); }
  } else if (item === 'shield') {
    racer.shield = 9;
    if (racer.isPlayer) { sfx.shield(); announce('🏮 Lantern shield up!', 1.5); }
  } else if (item === 'magnet') {
    racer.magnet = 5;
    racer.boost = Math.max(racer.boost, 1.1);
    if (racer.isPlayer) { sfx.pickup(); announce('🧲 Magnet pulls you to the line!', 1.6); }
  } else if (item === 'cracker') {
    // Nearest racer ahead within range takes the spin.
    let target = null;
    let best = Infinity;
    for (const other of state.racers) {
      if (other === racer || other.finished) continue;
      const gap = other.progress - racer.progress;
      if (gap > 0 && gap < SEG_LEN * 26 && gap < best) { best = gap; target = other; }
    }
    if (racer.isPlayer) sfx.cracker();
    if (target) spinOut(target, racer.isPlayer);
    else if (racer.isPlayer) announce('🧨 Cracker fizzled — nobody in range', 1.6);
  }
}

function spawnParticles(x, y, color, n, spread = 3) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: x + (Math.random() - 0.5) * 90,
      y: y + (Math.random() - 0.5) * 16,
      vx: (Math.random() - 0.5) * spread * 40,
      vy: -Math.random() * 60,
      r: 3 + Math.random() * 7,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      color,
    });
  }
}

function checkCrates(racer) {
  const seg = findSegment(racer.progress);
  if (!seg.crates || racer.item) return;
  for (const crate of seg.crates) {
    if (crate.taken <= 0 && Math.abs(racer.offset - crate.offset) < 0.24) {
      crate.taken = 6;
      giveItem(racer);
      return;
    }
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const seg = findSegment(p.progress);
  const speedRatio = p.speed / MAX_SPEED;
  const startProgress = p.progress;

  const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0)
    + (state.autopilot ? autopilotSteer(seg) : 0);
  const wantDrift = keys.drift && Math.abs(steerInput) > 0 && speedRatio > 0.42 && p.spin <= 0;
  if (wantDrift && !state.drifting) state.drifting = true;
  if (state.drifting) {
    if (!keys.drift || speedRatio < 0.3) {
      if (state.driftCharge >= 1) {
        p.boost = Math.max(p.boost, 1.7);
        sfx.boost();
        announce('🔥 DRIFT BOOST!', 1.3);
      } else if (state.driftCharge >= 0.45) {
        p.boost = Math.max(p.boost, 0.8);
        sfx.boost();
      }
      state.drifting = false;
      state.driftCharge = 0;
    } else {
      state.driftCharge = Math.min(1, state.driftCharge + dt * 0.62);
      spawnParticles(W / 2, H - 70, state.driftCharge >= 1 ? '#ff5d47' : '#cfd8ff', 2);
    }
  }
  p.drift = state.drifting ? Math.sign(steerInput) : 0;
  p.steerVis = steerInput;

  const steerRate = (1.55 + speedRatio * 0.9) * (state.drifting ? 1.5 : 1);
  p.offset += steerInput * steerRate * dt * Math.min(1, speedRatio * 2.4 + 0.12);
  // Centrifugal push throws you wide; the magnet fights it.
  const push = seg.curve * CENTRIFUGAL * speedRatio * dt * (p.magnet > 0 ? 0.35 : 1);
  p.offset -= push;
  if (p.magnet > 0) p.offset += (racingLine(seg) - p.offset) * dt * 1.7;
  p.offset = Math.max(-2.4, Math.min(2.4, p.offset));

  const inShortcut = seg.shortcut && p.offset > 0.95 && p.offset < 1.85;
  state.offroad = Math.abs(p.offset) > 1 && !inShortcut;

  const topSpeed = p.boost > 0 ? MAX_SPEED * 1.3 : MAX_SPEED;
  if (p.spin > 0) {
    p.speed += (MAX_SPEED * 0.1 - p.speed) * dt * 3;
  } else if (keys.up || state.autopilot) {
    p.speed += ACCEL * dt * (p.boost > 0 ? 1.7 : 1);
  } else if (keys.down) {
    p.speed += BRAKE * dt;
  } else {
    p.speed += DECEL * dt;
  }
  if (state.offroad && p.speed > OFFROAD_LIMIT) p.speed += OFFROAD_DECEL * dt;
  if (seg.pad && Math.abs(p.offset) < 0.55 && p.speed > MAX_SPEED * 0.3) {
    if (p.boost < 0.9) { sfx.pad(); announce('🥁 Beat-pad boost!', 1.2); }
    p.boost = Math.max(p.boost, 1.15);
  }
  p.speed = Math.max(0, Math.min(topSpeed, p.speed));
  if (inShortcut) p.speed = Math.min(MAX_SPEED * 1.12, p.speed + MAX_SPEED * 0.24 * dt);

  p.progress += p.speed * dt;
  if (p.boost > 0) spawnParticles(W / 2, H - 64, '#ffb703', 2, 1.6);
  if (state.offroad && p.speed > 1000) spawnParticles(W / 2, H - 66, '#8a7a5c', 2);

  // Lap crossing
  const lapBefore = Math.floor(startProgress / trackLength);
  const lapAfter = Math.floor(p.progress / trackLength);
  if (lapAfter > lapBefore && p.progress > 0) {
    const lapTime = state.raceTime - state.lapStart;
    if (lapTime > 5) state.bestLap = Math.min(state.bestLap, lapTime);
    state.lapStart = state.raceTime;
    p.lap = lapAfter + 1;
    if (p.lap > TOTAL_LAPS && !p.finished) {
      p.finished = true;
      p.finishTime = state.raceTime;
      state.phase = 'finish';
      sfx.finish();
      say('Race finished.');
    } else if (p.lap === TOTAL_LAPS) {
      sfx.lap();
      announce('🏁 FINAL LAP!', 2.4);
    } else {
      sfx.lap();
      announce(`LAP ${p.lap} / ${TOTAL_LAPS}`, 2);
    }
  }
  checkCrates(p);
}

function autopilotSteer(seg) {
  const p = state.player;
  const want = seg.shortcut ? 1.35 : racingLine(seg);
  return Math.max(-1, Math.min(1, (want - p.offset) * 2.2));
}

function updateCollisions() {
  const p = state.player;
  for (const other of state.racers) {
    if (other.isPlayer) continue;
    const gap = other.progress - p.progress;
    if (Math.abs(gap) < SEG_LEN * 0.85 && Math.abs(other.offset - p.offset) < 0.34) {
      // Bump: slower kart sheds speed, both get pushed apart.
      if (p.speed > other.speed) {
        p.speed = Math.max(other.speed * 0.92, p.speed * 0.86);
        other.speed = Math.min(MAX_SPEED, other.speed * 1.04);
      }
      const push = p.offset <= other.offset ? -1 : 1;
      p.offset += push * 0.05;
      other.offset -= push * 0.05;
      if (Math.abs(p.speed) > MAX_SPEED * 0.4) {
        sfx.bump();
        spawnParticles(W / 2, H - 80, '#ffe9a8', 5);
      }
    }
  }
}

function update(dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 130 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const seg of segments) {
    if (seg.crates) for (const crate of seg.crates) if (crate.taken > 0) crate.taken -= dt;
  }

  for (const press of takePresses()) {
    if (press === 'mute') { setMuted(!isMuted()); announce(isMuted() ? 'Sound off' : 'Sound on', 1.2); }
    if (press === 'pause' && (state.phase === 'race' || state.phase === 'countdown')) state.paused = !state.paused;
    if (press === 'confirm') {
      if (state.phase === 'title' || state.phase === 'finish') startCountdown();
    }
    if (press === 'restart' && state.phase !== 'title') startCountdown();
    if (press === 'item' && state.phase === 'race') useItem(state.player);
  }
  if (state.paused) return;

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    if (n !== state.lastCount && n >= 0) {
      state.lastCount = n;
      sfx.count(state.countdown <= 0.35);
    }
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.raceTime = 0;
      state.lapStart = 0;
      announce('GO! 🏮', 1.4);
    }
    return;
  }

  if (state.phase === 'race' || state.phase === 'finish') {
    state.raceTime += dt;
    const events = [];
    for (const racer of state.racers) {
      tickTimers(racer, dt);
      if (!racer.isPlayer) {
        updateAI(racer, dt, state.time, state.player.progress, events);
        checkCrates(racer);
        const lap = Math.floor(racer.progress / trackLength) + 1;
        racer.lap = Math.max(1, lap);
        if (!racer.finished && racer.progress >= trackLength * TOTAL_LAPS) {
          racer.finished = true;
          racer.finishTime = state.raceTime;
        }
      }
    }
    for (const event of events) {
      if (event.type === 'ai-item') useItem(event.racer);
    }
    if (state.phase === 'race') {
      updatePlayer(dt);
      updateCollisions();
    } else {
      // Victory lap roll-out
      state.player.speed = Math.max(0, state.player.speed - MAX_SPEED * 0.35 * dt);
      state.player.progress += state.player.speed * dt;
    }
    state.position = rankRacers(state.racers).findIndex((r) => r.isPlayer) + 1;
    engine(Math.abs(state.player.speed) / MAX_SPEED, state.player.boost > 0);
  }
}

// Deterministic scenes for screenshots: grid, mid-race action, item use, finish.
function setupShot(mode) {
  resetRace();
  const p = state.player;
  if (mode === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.4;
    p.progress = -SEG_LEN * 15;
    p.offset = 0;
    state.racers.forEach((r, i) => {
      if (i === 0) return;
      r.progress = -SEG_LEN * (2 + Math.floor((i - 1) / 2) * 3.4);
      r.offset = (i - 1) % 2 === 0 ? -0.42 : 0.42;
    });
  } else if (mode === 'race') {
    state.phase = 'race';
    state.raceTime = 47.3;
    p.progress = SEG_LEN * 112;
    p.offset = 0.18;
    p.speed = MAX_SPEED * 0.94;
    p.boost = 1.6;
    p.item = 'cracker';
    p.lap = 2;
    state.position = 4;
    const ahead = [[5, -0.4], [11, 0.35], [18, -0.1], [27, 0.5]];
    ahead.forEach(([gap, off], i) => {
      const r = state.racers[i + 1];
      r.progress = p.progress + gap * SEG_LEN;
      r.offset = off;
      r.speed = MAX_SPEED * 0.9;
      r.lap = 2;
    });
    state.racers[5].progress = p.progress - SEG_LEN * 8;
    state.racers[5].offset = 0.55;
    state.racers[6].progress = p.progress - SEG_LEN * 15;
    state.racers[7].progress = p.progress - SEG_LEN * 22;
    announce('🥁 Beat-pad boost!', 3);
  } else if (mode === 'item') {
    state.phase = 'race';
    state.raceTime = 83.6;
    p.progress = SEG_LEN * 262;
    p.offset = -0.2;
    p.speed = MAX_SPEED * 0.88;
    p.shield = 6;
    p.item = 'chili';
    p.lap = 3;
    state.position = 2;
    const leader = state.racers[1];
    leader.progress = p.progress + SEG_LEN * 7;
    leader.offset = 0.15;
    leader.spin = 0.8;
    leader.speed = MAX_SPEED * 0.2;
    leader.lap = 3;
    state.racers[2].progress = p.progress - SEG_LEN * 6;
    state.racers[2].offset = -0.6;
    state.racers[3].progress = p.progress - SEG_LEN * 13;
    state.racers[3].offset = 0.4;
    announce('🧨 MOMO spun out!', 3);
  } else if (mode === 'finish') {
    state.phase = 'finish';
    state.raceTime = 58.4;
    p.progress = trackLength * TOTAL_LAPS + SEG_LEN * 3;
    p.offset = 0;
    p.speed = MAX_SPEED * 0.4;
    p.lap = TOTAL_LAPS + 1;
    p.finished = true;
    p.finishTime = 56.2;
    state.bestLap = 17.8;
    state.position = 1;
    state.racers.forEach((r, i) => {
      if (i === 0) return;
      r.progress = trackLength * TOTAL_LAPS - SEG_LEN * i * 6;
      r.offset = (i % 2 ? 0.4 : -0.4);
      r.finished = i <= 3;
      r.finishTime = 56.2 + i * 1.4;
      r.lap = TOTAL_LAPS;
    });
  }
}

initInput(() => initAudio());
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * W;
  const y = (e.clientY - rect.top) / rect.height * H;
  for (const b of touchButtons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      setTouch(b.name, true);
      canvas.setPointerCapture(e.pointerId);
      canvas.dataset.touch = b.name;
      return;
    }
  }
  if (state.phase === 'title' || state.phase === 'finish') startCountdown();
});
canvas.addEventListener('pointerup', () => {
  if (canvas.dataset.touch) setTouch(canvas.dataset.touch, false);
  delete canvas.dataset.touch;
});
canvas.addEventListener('pointercancel', () => {
  if (canvas.dataset.touch) setTouch(canvas.dataset.touch, false);
  delete canvas.dataset.touch;
});

if (shotMode) setupShot(shotMode);

// Test hook: lets the maker drive a full race headlessly and read the result.
window.__kart = {
  state,
  start: startCountdown,
  setAutopilot(v) { state.autopilot = !!v; },
  step(seconds) {
    const steps = Math.round(seconds * 60);
    for (let i = 0; i < steps; i++) update(1 / 60);
    render(ctx, state);
    return {
      phase: state.phase,
      position: state.position,
      lap: state.player.lap,
      progress: Math.round(state.player.progress),
      raceTime: Math.round(state.raceTime * 10) / 10,
      finished: state.player.finished,
    };
  },
};

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
say('Lantern Market GP. Press Enter to race.');
