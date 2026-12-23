// The circuit: a closed loop through the night market, built from segments.
// Each segment carries a curve, a hill height, roadside scenery, and maybe an
// item crate row or a beat-pad (the glowing pads the buskers stomp on).
import { SEG_LEN, RUMBLE } from './config.js';

export const segments = [];
export let trackLength = 0;
export let shortcutStart = 0;
export let shortcutEnd = 0;

function lastY() {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    crates: null,      // array of lateral offsets, or null
    pad: false,        // beat-pad boost strip
    shortcut: false,   // paved alley on the right shoulder
    arch: false,       // start/finish gantry
    color: Math.floor(n / RUMBLE) % 2,
    fog: 0,
    looped: false,
    clip: 0,
  });
}

function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5); }

function addRoad(enter, hold, leave, curve, y) {
  const startY = lastY();
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

function addStraight(n) { addRoad(n, n, n, 0, 0); }
function addHill(n, h) { addRoad(n, n, n, 0, h); }
function addCurve(n, curve, h) { addRoad(n, n, n, curve, h); }

// Deterministic scatter so every visit sees the same market.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildTrack() {
  segments.length = 0;
  // Opening straight under the gantry, then the market bends.
  addStraight(14);
  addCurve(16, 2, 6);        // lantern row sweeps right, gentle climb
  addCurve(14, -3, -4);      // stall alley S-bend
  addHill(12, 14);           // up over the drum bridge
  addCurve(18, 4, -10);      // long right, dropping toward the river stalls
  addStraight(10);
  addCurve(14, -5, 8);       // the tight one: hairpin by the noodle carts
  addCurve(12, 3, 4);
  addHill(10, -12);          // downhill rush
  addCurve(16, -2, 2);
  addCurve(14, 5, 10);       // climbing sweeper past the temple gate
  addStraight(12);
  addCurve(14, -4, -8);
  addCurve(10, 2, -6);
  // Flatten the seam so the loop joins smoothly.
  const total = segments.length;
  const endY = segments[total - 1].p2.world.y;
  for (let n = 0; n < 24; n++) {
    const seg = segments[total - 24 + n];
    const t = n / 24;
    seg.p1.world.y *= (1 - t);
    seg.p2.world.y = seg.p2.world.y * (1 - t) + endY * 0;
  }
  segments[0].p1.world.y = 0;
  trackLength = segments.length * SEG_LEN;

  const rand = rng(20261223);
  const kinds = ['lantern', 'stall', 'tree', 'sign', 'drum', 'cart'];
  for (let n = 0; n < segments.length; n++) {
    const seg = segments[n];
    // Roadside scenery, denser near the start straight.
    if (n % 2 === 0) {
      seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: -1.7 - rand() * 1.6, seed: rand() });
    }
    if (n % 3 === 0) {
      seg.sprites.push({ kind: kinds[Math.floor(rand() * kinds.length)], offset: 1.7 + rand() * 1.6, seed: rand() });
    }
    if (n % 9 === 0) seg.sprites.push({ kind: 'lantern', offset: -1.35, seed: rand() });
    if (n % 9 === 4) seg.sprites.push({ kind: 'lantern', offset: 1.35, seed: rand() });
  }

  // Item crate rows: five across the road, respawn after a few seconds.
  for (const at of [46, 118, 196, 268, 336]) {
    const seg = segments[at % segments.length];
    seg.crates = [-0.72, -0.36, 0, 0.36, 0.72].map((offset) => ({ offset, taken: 0 }));
  }
  // Beat-pads: glowing strips the street drummers keep time on.
  for (const at of [86, 87, 232, 233, 310, 311]) {
    segments[at % segments.length].pad = true;
  }
  // The shortcut: a paved service alley on the right shoulder through the
  // hairpin. No off-road drag in there, and the line is shorter.
  shortcutStart = 150;
  shortcutEnd = 186;
  for (let n = shortcutStart; n < shortcutEnd; n++) {
    const seg = segments[n % segments.length];
    seg.shortcut = true;
    seg.sprites = seg.sprites.filter((s) => s.offset < 0);
    if (n % 6 === 0) seg.sprites.push({ kind: 'sign', offset: 2.1, seed: 0.5, shortcut: true });
  }
  segments[2].arch = true;
  // Start/finish paint lives on the first segments.
  for (let n = 0; n < 4; n++) segments[n].startLine = n < 2;
  return segments;
}

export function findSegment(z) {
  const wrapped = ((z % trackLength) + trackLength) % trackLength;
  return segments[Math.floor(wrapped / SEG_LEN) % segments.length];
}

export function segmentAt(index) {
  const n = segments.length;
  return segments[((index % n) + n) % n];
}
