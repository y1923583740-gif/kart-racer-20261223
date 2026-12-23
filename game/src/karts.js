// Racers: the player kart plus seven AI regulars who hold a racing line,
// jostle for position, grab crates and occasionally fire a cracker back.
import { MAX_SPEED, RACERS, ROSTER, SEG_LEN } from './config.js';
import { findSegment, trackLength } from './track.js';

export function makeRacers() {
  const racers = [];
  for (let i = 0; i < RACERS; i++) {
    // Two-wide starting grid, player at the back so there is a field to chase.
    const row = Math.floor(i / 2);
    const col = i % 2 === 0 ? -0.42 : 0.42;
    const gridIndex = i === 0 ? RACERS - 1 : i - 1;
    const gridRow = Math.floor(gridIndex / 2);
    const gridCol = gridIndex % 2 === 0 ? -0.42 : 0.42;
    racers.push({
      id: i,
      ...ROSTER[i],
      isPlayer: i === 0,
      progress: -gridRow * SEG_LEN * 2.2 - SEG_LEN * 2,
      offset: gridCol,
      speed: 0,
      lap: 1,
      finished: false,
      finishTime: 0,
      spin: 0,            // seconds of spin-out left
      boost: 0,           // seconds of boost left
      shield: 0,          // seconds of lantern shield left
      magnet: 0,
      item: null,
      skill: 0.86 + (i * 37 % 13) / 100,   // 0.86 .. 0.98 of top speed
      wobble: (i * 1.7) % 6.28,
      itemTimer: 4 + i * 1.3,
      drift: 0,
      steerVis: 0,
      row, col,
    });
  }
  return racers;
}

export function racerZ(racer) {
  return ((racer.progress % trackLength) + trackLength) % trackLength;
}

// Where the racing line sits on this segment: lean into the curve.
export function racingLine(seg) {
  return Math.max(-0.62, Math.min(0.62, seg.curve * 0.11));
}

export function updateAI(racer, dt, time, playerProgress, events) {
  if (racer.finished) {
    racer.speed = Math.max(0, racer.speed - MAX_SPEED * 0.4 * dt);
    racer.progress += racer.speed * dt;
    return;
  }
  const seg = findSegment(racerZ(racer));
  // Rubber-banding keeps the pack honest but catchable.
  const gap = (racer.progress - playerProgress) / trackLength;
  let target = MAX_SPEED * racer.skill * (1 - Math.max(-0.05, Math.min(0.07, gap * 0.55)));
  if (Math.abs(seg.curve) > 3.4) target *= 0.82;
  if (racer.boost > 0) target = MAX_SPEED * 1.28;
  if (racer.spin > 0) target = MAX_SPEED * 0.12;
  const rate = racer.speed < target ? MAX_SPEED / 3.4 : MAX_SPEED * 0.8;
  racer.speed += Math.max(-rate * dt, Math.min(rate * dt, target - racer.speed));

  // Steer toward the line with a personal wobble, dodge crates they cannot use.
  const want = racingLine(seg) + Math.sin(time * 0.7 + racer.wobble) * 0.22;
  racer.offset += Math.max(-dt * 0.9, Math.min(dt * 0.9, (want - racer.offset) * dt * 1.6));
  racer.steerVis = Math.max(-1, Math.min(1, (want - racer.offset) * 2));
  racer.drift = Math.abs(seg.curve) > 3.6 && racer.speed > MAX_SPEED * 0.6 ? Math.sign(seg.curve) : 0;

  racer.progress += racer.speed * dt;

  // AI item use: a boost when trailing, a cracker when someone is close ahead.
  racer.itemTimer -= dt;
  if (racer.item && racer.itemTimer <= 0) {
    events.push({ type: 'ai-item', racer });
    racer.itemTimer = 6 + (racer.id * 2.3) % 5;
  }
}

export function tickTimers(racer, dt) {
  for (const key of ['spin', 'boost', 'shield', 'magnet']) {
    if (racer[key] > 0) racer[key] = Math.max(0, racer[key] - dt);
  }
}

// Rank by total progress; finished racers keep their finish order first.
export function rankRacers(racers) {
  return [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}
