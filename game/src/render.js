// Rendering: pseudo-3D road projection, lantern-market scenery, karts,
// HUD (lap, position, item, minimap) and the title / results screens.
import {
  W, H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, PLAYER_Z,
  MAX_SPEED, TOTAL_LAPS, ITEMS, SKY,
} from './config.js';
import { segments, segmentAt, findSegment, trackLength } from './track.js';
import { racerZ, rankRacers } from './karts.js';

export const touchButtons = [
  { name: 'left', x: 36, y: H - 132, w: 84, h: 84, label: '◀' },
  { name: 'right', x: 136, y: H - 132, w: 84, h: 84, label: '▶' },
  { name: 'drift', x: W - 356, y: H - 132, w: 84, h: 84, label: 'DRIFT' },
  { name: 'item', x: W - 244, y: H - 132, w: 84, h: 84, label: 'ITEM' },
  { name: 'up', x: W - 132, y: H - 132, w: 84, h: 84, label: 'GAS' },
];

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, worldZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = (worldZ ?? p.world.z) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function drawSky(ctx, time, curveShift) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.55, SKY.mid);
  grad.addColorStop(0.85, SKY.low);
  grad.addColorStop(1, SKY.glow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stars
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 173 + curveShift * 0.4) % W + W) % W;
    const y = (i * 61) % 250;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 14;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Moon
  const mx = W * 0.82 - curveShift * 0.6;
  const moon = ctx.createRadialGradient(mx, 96, 8, mx, 96, 90);
  moon.addColorStop(0, 'rgba(255,243,214,0.95)');
  moon.addColorStop(0.35, 'rgba(255,243,214,0.55)');
  moon.addColorStop(1, 'rgba(255,243,214,0)');
  ctx.fillStyle = moon;
  ctx.fillRect(mx - 95, 0, 190, 195);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(mx, 96, 34, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(230,205,160,0.7)';
  ctx.beginPath(); ctx.arc(mx - 12, 86, 7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 10, 108, 5, 0, 6.29); ctx.fill();
  // Mountain silhouettes, two parallax layers
  for (const [base, amp, color, par] of [[372, 120, '#232a52', 1.4], [398, 78, '#171e40', 2.6]]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 64) {
      const y = base - Math.abs(Math.sin((x + curveShift * par) * 0.006)) * amp
        - Math.sin((x + curveShift * par) * 0.017) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.lineTo(0, H);
    ctx.closePath(); ctx.fill();
  }
  // Strings of festival lanterns across the sky
  for (let row = 0; row < 2; row++) {
    const y0 = 128 + row * 64;
    ctx.strokeStyle = 'rgba(20,16,40,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -40; x <= W + 40; x += 40) {
      const sag = Math.sin(((x + curveShift * (2 + row)) % 320) / 320 * Math.PI) * 26;
      const y = y0 + sag;
      if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const x = ((i * 96 - curveShift * (2 + row)) % (W + 120) + W + 120) % (W + 120) - 60;
      const sag = Math.sin(((x + curveShift * (2 + row)) % 320) / 320 * Math.PI) * 26;
      const y = y0 + sag + 14;
      const colors = ['#ff5d47', '#ffb703', '#ff8fab', '#2ec4b6'];
      const c = colors[(i + row) % 4];
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
      glow.addColorStop(0, c);
      glow.addColorStop(1, 'rgba(255,150,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(x, y, 30, 0, 6.29); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(x, y, 11, 14, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(x - 3, y - 4, 3.5, 5, 0, 0, 6.29); ctx.fill();
    }
  }
}

function drawSegment(ctx, seg) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const alt = seg.color === 0;
  // Ground: market plaza stones, alternating warm bands
  ctx.fillStyle = alt ? '#2a2340' : '#31284a';
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w * 0.14;
  const r2 = p2.w * 0.14;
  // Shortcut alley: paved strip on the right shoulder
  if (seg.shortcut) {
    poly(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 1.85, p1.y,
      p2.x + p2.w * 1.85, p2.y, p2.x + p2.w, p2.y, alt ? '#4a3a2a' : '#54402c');
    poly(ctx, p1.x + p1.w * 1.78, p1.y, p1.x + p1.w * 1.85, p1.y,
      p2.x + p2.w * 1.85, p2.y, p2.x + p2.w * 1.78, p2.y, '#ffd23f');
  }
  // Rumble strips
  const rumble = alt ? '#e63b2e' : '#f5f0e6';
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  poly(ctx, p1.x + p1.w, p1.y, p1.x + p1.w + r1, p1.y, p2.x + p2.w + r2, p2.y, p2.x + p2.w, p2.y, rumble);
  // Road
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    alt ? '#3b3f52' : '#42465c');
  // Edge glow lines
  poly(ctx, p1.x - p1.w, p1.y, p1.x - p1.w * 0.96, p1.y, p2.x - p2.w * 0.96, p2.y, p2.x - p2.w, p2.y, '#ffd23f');
  poly(ctx, p1.x + p1.w * 0.96, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w * 0.96, p2.y, '#ffd23f');
  // Beat-pad boost strip
  if (seg.pad) {
    poly(ctx, p1.x - p1.w * 0.55, p1.y, p1.x + p1.w * 0.55, p1.y,
      p2.x + p2.w * 0.55, p2.y, p2.x - p2.w * 0.55, p2.y, '#ff9e00');
    poly(ctx, p1.x - p1.w * 0.34, p1.y, p1.x + p1.w * 0.34, p1.y,
      p2.x + p2.w * 0.34, p2.y, p2.x - p2.w * 0.34, p2.y, '#ffe45e');
  }
  // Start/finish checker paint
  if (seg.startLine) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const a = -1 + (c / cols) * 2;
      const b = -1 + ((c + 1) / cols) * 2;
      const dark = (c + seg.index) % 2 === 0;
      poly(ctx, p1.x + p1.w * a, p1.y, p1.x + p1.w * b, p1.y,
        p2.x + p2.w * b, p2.y, p2.x + p2.w * a, p2.y, dark ? '#14141c' : '#f5f0e6');
    }
  } else if (alt) {
    // Lane dashes
    for (const lane of [-0.36, 0.36]) {
      const lw1 = p1.w * 0.022;
      const lw2 = p2.w * 0.022;
      poly(ctx, p1.x + p1.w * lane - lw1, p1.y, p1.x + p1.w * lane + lw1, p1.y,
        p2.x + p2.w * lane + lw2, p2.y, p2.x + p2.w * lane - lw2, p2.y, 'rgba(255,243,214,0.8)');
    }
  }
}

function drawScenery(ctx, kind, x, y, scale, seed, time) {
  const s = scale * W * 430;
  if (s < 3) return;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lantern') {
    ctx.fillStyle = '#241d33';
    ctx.fillRect(-s * 0.015, -s * 0.52, s * 0.03, s * 0.52);
    const bob = Math.sin(time * 2 + seed * 9) * s * 0.012;
    const colors = ['#ff5d47', '#ffb703', '#ff8fab'];
    const c = colors[Math.floor(seed * 3) % 3];
    const glow = ctx.createRadialGradient(0, -s * 0.55 + bob, 2, 0, -s * 0.55 + bob, s * 0.24);
    glow.addColorStop(0, 'rgba(255,190,90,0.85)');
    glow.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -s * 0.55 + bob, s * 0.24, 0, 6.29); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(0, -s * 0.55 + bob, s * 0.085, s * 0.11, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,20,20,0.5)';
    ctx.lineWidth = Math.max(1, s * 0.008);
    for (const k of [-0.5, 0, 0.5]) {
      ctx.beginPath(); ctx.ellipse(0, -s * 0.55 + bob, s * 0.085 * Math.abs(k) + 1, s * 0.11, 0, 0, 6.29); ctx.stroke();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-s * 0.008, -s * 0.44 + bob, s * 0.016, s * 0.09);
  } else if (kind === 'stall') {
    const awnings = ['#e63b2e', '#2ec4b6', '#ffb703', '#ff8fab'];
    const c = awnings[Math.floor(seed * 4) % 4];
    ctx.fillStyle = '#3a2b20';
    ctx.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.3);
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(-s * 0.3, -s * 0.13, s * 0.6, s * 0.05);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ['#ffd23f', '#ff8fab', '#80b918', '#f4a261'][i % 4];
      ctx.beginPath();
      ctx.arc(-s * 0.22 + i * s * 0.09, -s * 0.17, s * 0.035, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, -s * 0.3);
    ctx.lineTo(-s * 0.3, -s * 0.46);
    ctx.lineTo(s * 0.3, -s * 0.46);
    ctx.lineTo(s * 0.38, -s * 0.3);
    for (let i = 0; i < 6; i++) ctx.arc(s * 0.32 - i * s * 0.128, -s * 0.3, s * 0.064, 0, Math.PI);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i++) ctx.fillRect(-s * 0.3 + i * s * 0.24, -s * 0.455, s * 0.1, s * 0.14);
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(0, -s * 0.36, s * 0.045, 0, 6.29); ctx.fill();
  } else if (kind === 'tree') {
    ctx.fillStyle = '#2d2018';
    ctx.fillRect(-s * 0.025, -s * 0.34, s * 0.05, s * 0.34);
    ctx.fillStyle = '#1d4d3a';
    for (const [dx, dy, r] of [[0, -0.52, 0.24], [-0.16, -0.4, 0.17], [0.16, -0.42, 0.18]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#2a6b4f';
    ctx.beginPath(); ctx.arc(-s * 0.06, -s * 0.56, s * 0.15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffb703';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(seed * 40 + i * 2.4) * s * 0.18, -s * (0.38 + (i % 3) * 0.09), s * 0.02, 0, 6.29);
      ctx.fill();
    }
  } else if (kind === 'sign') {
    ctx.fillStyle = '#241d33';
    ctx.fillRect(-s * 0.02, -s * 0.44, s * 0.04, s * 0.44);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-s * 0.2, -s * 0.62, s * 0.4, s * 0.2);
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = Math.max(1, s * 0.012);
    ctx.strokeRect(-s * 0.2, -s * 0.62, s * 0.4, s * 0.2);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold ${Math.max(6, s * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(seed === 0.5 ? 'SHORTCUT →' : '夜市', 0, -s * 0.475);
  } else if (kind === 'drum') {
    ctx.fillStyle = '#8d2f2f';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.16, s * 0.2, s * 0.16, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f5e6c8';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.24, s * 0.19, s * 0.07, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-s * 0.16 + i * s * 0.064, -s * 0.13, s * 0.016, 0, 6.29);
      ctx.fill();
    }
    ctx.strokeStyle = '#3a2b20';
    ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, 0); ctx.lineTo(-s * 0.06, -s * 0.1);
    ctx.moveTo(s * 0.12, 0); ctx.lineTo(s * 0.06, -s * 0.1);
    ctx.stroke();
  } else { // cart
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(-s * 0.26, -s * 0.26, s * 0.52, s * 0.2);
    ctx.fillStyle = '#2ec4b6';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.26);
    ctx.quadraticCurveTo(0, -s * 0.52, s * 0.3, -s * 0.26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1c22';
    for (const dx of [-0.17, 0.17]) {
      ctx.beginPath(); ctx.arc(dx * s, -s * 0.045, s * 0.055, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#c9c9c9';
      ctx.beginPath(); ctx.arc(dx * s, -s * 0.045, s * 0.022, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#1c1c22';
    }
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(s * 0.2, -s * 0.3, s * 0.035, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function drawCrate(ctx, x, y, scale, time) {
  const s = scale * W * 125;
  if (s < 4) return;
  const bob = Math.sin(time * 3.2 + x * 0.01) * s * 0.06;
  ctx.save();
  ctx.translate(x, y - s * 0.34 + bob);
  ctx.rotate(Math.sin(time * 2.4 + x * 0.02) * 0.12);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 0.75);
  glow.addColorStop(0, 'rgba(255,210,63,0.8)');
  glow.addColorStop(1, 'rgba(255,150,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, s * 0.75, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ff9e00';
  ctx.strokeStyle = '#fff3d6';
  ctx.lineWidth = Math.max(1.5, s * 0.05);
  const r = s * 0.16;
  ctx.beginPath();
  ctx.roundRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6, r);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7f1d1d';
  ctx.font = `900 ${s * 0.44}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, s * 0.02);
  ctx.restore();
}

function drawArch(ctx, seg, time) {
  const p = seg.p1.screen;
  const w = p.w * 1.35;
  const h = p.w * 0.78;
  if (w < 30) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(-w, -h, w * 0.07, h);
  ctx.fillRect(w * 0.93, -h, w * 0.07, h);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(-w * 1.04, -h * 1.14, w * 2.08, h * 0.2);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(-w * 1.04, -h * 1.14, w * 2.08, h * 0.035);
  ctx.fillRect(-w * 1.04, -h * 0.975, w * 2.08, h * 0.035);
  ctx.fillStyle = '#fff3d6';
  ctx.font = `900 ${Math.max(8, h * 0.13)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('🏮 LANTERN MARKET GP 🏮', 0, -h * 1.0);
  for (let i = 0; i < 9; i++) {
    const x = -w * 0.9 + i * w * 0.225;
    const colors = ['#ff5d47', '#ffb703', '#ff8fab', '#2ec4b6'];
    ctx.fillStyle = colors[i % 4];
    ctx.beginPath();
    ctx.ellipse(x, -h * 0.9 + Math.sin(time * 2 + i) * h * 0.008, w * 0.035, h * 0.05, 0, 0, 6.29);
    ctx.fill();
  }
  ctx.restore();
}

export function drawKart(ctx, racer, x, y, scale, time) {
  const s = scale * W * 190;
  if (s < 5) return;
  ctx.save();
  ctx.translate(x, y);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.34, s * 0.07, 0, 0, 6.29); ctx.fill();
  const spinAngle = racer.spin > 0 ? Math.sin((1.1 - racer.spin) * 12) * 0.9 : 0;
  ctx.rotate(spinAngle + (racer.drift || 0) * 0.14 + (racer.steerVis || 0) * 0.05);
  const bounce = Math.abs(Math.sin(time * 18 + racer.id * 2)) * s * 0.008 * Math.min(1, racer.speed / MAX_SPEED);
  ctx.translate(0, -bounce);
  // Boost flames
  if (racer.boost > 0) {
    for (const dx of [-0.13, 0.13]) {
      const fl = s * (0.16 + Math.random() * 0.12);
      const grad = ctx.createLinearGradient(0, 0, 0, fl);
      grad.addColorStop(0, '#fff3d6');
      grad.addColorStop(0.4, '#ffb703');
      grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(dx * s - s * 0.05, -s * 0.02);
      ctx.lineTo(dx * s + s * 0.05, -s * 0.02);
      ctx.lineTo(dx * s, fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels
  ctx.fillStyle = '#14141c';
  for (const dx of [-0.3, 0.3]) {
    ctx.beginPath(); ctx.roundRect(dx * s - s * 0.075, -s * 0.17, s * 0.15, s * 0.19, s * 0.04); ctx.fill();
    ctx.fillStyle = '#d9d9d9';
    ctx.beginPath(); ctx.arc(dx * s, -s * 0.075, s * 0.038, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#14141c';
  }
  // Body
  ctx.fillStyle = racer.body;
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.04);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.24, -s * 0.18, -s * 0.28);
  ctx.lineTo(s * 0.18, -s * 0.28);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.24, s * 0.3, -s * 0.04);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-s * 0.3, -s * 0.13, s * 0.6, s * 0.05);
  // Exhausts
  ctx.fillStyle = '#8a8f98';
  for (const dx of [-0.13, 0.13]) {
    ctx.beginPath(); ctx.arc(dx * s, -s * 0.055, s * 0.04, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath(); ctx.arc(dx * s, -s * 0.055, s * 0.024, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#8a8f98';
  }
  // Seat + driver
  ctx.fillStyle = '#23232e';
  ctx.beginPath(); ctx.roundRect(-s * 0.15, -s * 0.42, s * 0.3, s * 0.2, s * 0.06); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.beginPath(); ctx.roundRect(-s * 0.13, -s * 0.47, s * 0.26, s * 0.22, s * 0.08); ctx.fill();
  // Arms to the wheel
  ctx.strokeStyle = racer.trim;
  ctx.lineWidth = s * 0.055;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.12, -s * 0.4); ctx.lineTo(-s * 0.19, -s * 0.3);
  ctx.moveTo(s * 0.12, -s * 0.4); ctx.lineTo(s * 0.19, -s * 0.3);
  ctx.stroke();
  // Helmet
  ctx.fillStyle = racer.helmet;
  ctx.beginPath(); ctx.arc(0, -s * 0.56, s * 0.145, 0, 6.29); ctx.fill();
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.arc(0, -s * 0.56, s * 0.145, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = 'rgba(20,24,48,0.85)';
  ctx.beginPath(); ctx.roundRect(-s * 0.1, -s * 0.6, s * 0.2, s * 0.055, s * 0.025); ctx.fill();
  // Spoiler
  ctx.fillStyle = '#23232e';
  ctx.fillRect(-s * 0.05, -s * 0.36, s * 0.035, s * 0.14);
  ctx.fillRect(s * 0.02, -s * 0.36, s * 0.035, s * 0.14);
  ctx.fillStyle = racer.body;
  ctx.beginPath(); ctx.roundRect(-s * 0.34, -s * 0.42, s * 0.68, s * 0.07, s * 0.03); ctx.fill();
  ctx.fillStyle = racer.trim;
  ctx.fillRect(-s * 0.34, -s * 0.42, s * 0.68, s * 0.022);
  // Shield bubble
  if (racer.shield > 0) {
    ctx.strokeStyle = 'rgba(255,183,3,0.85)';
    ctx.lineWidth = Math.max(1.5, s * 0.02);
    ctx.fillStyle = 'rgba(255,183,3,0.13)';
    ctx.beginPath(); ctx.ellipse(0, -s * 0.32, s * 0.46, s * 0.42, 0, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  // Name plate for AI karts close enough to read
  if (!racer.isPlayer && s > 46) {
    ctx.save();
    ctx.font = `800 ${Math.min(19, s * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    const label = racer.name;
    const tw = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(10,12,30,0.62)';
    ctx.beginPath(); ctx.roundRect(x - tw / 2, y - s * 0.92, tw, 24, 12); ctx.fill();
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(label, x, y - s * 0.92 + 17);
    ctx.restore();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.75;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(10,12,30,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function fmtTime(t) {
  if (!isFinite(t) || t < 0) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function drawMinimap(ctx, state) {
  const cx = 112;
  const cy = H - 238;
  const rx = 82;
  const ry = 52;
  panel(ctx, cx - rx - 14, cy - ry - 30, (rx + 14) * 2, (ry + 30) * 2 - 4, 0.45);
  ctx.strokeStyle = 'rgba(255,243,214,0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + Math.sin(a * 3) * 0.14;
    const x = cx + Math.cos(a) * rx * wob;
    const y = cy + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Start tick
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(cx - 2, cy - ry - 8, 4, 12);
  for (const racer of state.racers) {
    const frac = racerZ(racer) / trackLength;
    const a = frac * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + Math.sin(a * 3) * 0.14;
    const x = cx + Math.cos(a) * rx * wob;
    const y = cy + Math.sin(a) * ry * wob;
    ctx.fillStyle = racer.body;
    ctx.strokeStyle = racer.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = racer.isPlayer ? 2.5 : 1;
    ctx.beginPath(); ctx.arc(x, y, racer.isPlayer ? 6.5 : 4.5, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MARKET LOOP', cx, cy + ry + 24);
}

function drawHUD(ctx, state) {
  const player = state.player;
  // Lap + position, big and readable at a glance
  panel(ctx, 24, 20, 218, 92);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 17px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LAP', 44, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px sans-serif';
  ctx.fillText(`${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 42, 100);
  ctx.fillStyle = '#ffb703';
  ctx.font = '800 15px sans-serif';
  ctx.fillText(fmtTime(state.raceTime), 150, 52);

  panel(ctx, W - 242, 20, 218, 92);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 17px sans-serif';
  ctx.fillText('POSITION', W - 222, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px sans-serif';
  ctx.fillText(`${state.position}`, W - 224, 100);
  ctx.font = '800 26px sans-serif';
  ctx.fillStyle = '#ffb703';
  ctx.fillText(`/ ${state.racers.length}`, W - 168, 100);

  // Speed + item slot, bottom right
  panel(ctx, W - 262, H - 276, 238, 128);
  const kmh = Math.round(Math.abs(player.speed) / MAX_SPEED * 118);
  ctx.strokeStyle = player.item ? '#ffd23f' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(W - 246, H - 260, 62, 62, 12); ctx.stroke();
  if (player.item) {
    ctx.font = '38px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEMS[player.item].icon, W - 215, H - 216);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ITEMS[player.item].label, W - 172, H - 232);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('SPACE to use', W - 172, H - 210);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '800 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Grab a ? crate', W - 172, H - 232);
    ctx.fillText('for an item', W - 172, H - 210);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, W - 92, H - 158);
  ctx.font = '800 15px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('km/h', W - 40, H - 158);
  // Drift meter
  const meter = Math.min(1, state.driftCharge);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(W - 246, H - 188, 128, 11, 6); ctx.fill();
  ctx.fillStyle = meter >= 1 ? '#ff5d47' : meter > 0.45 ? '#ffb703' : '#2ec4b6';
  if (meter > 0) {
    ctx.beginPath(); ctx.roundRect(W - 246, H - 188, 128 * meter, 11, 6); ctx.fill();
  }
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(meter >= 1 ? 'RELEASE FOR BOOST!' : 'DRIFT (SHIFT)', W - 246, H - 160);

  drawMinimap(ctx, state);

  if (state.message && state.messageT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.messageT);
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(10,12,30,0.75)';
    ctx.strokeText(state.message, W / 2, 168);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(state.message, W / 2, 168);
    ctx.restore();
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(5,6,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, H / 2 - 10);
    ctx.font = '700 22px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('P to resume · R to restart · M for sound', W / 2, H / 2 + 36);
  }
}

function drawTouchButtons(ctx, state) {
  if (!('ontouchstart' in window)) return;
  if (state.phase !== 'race' && state.phase !== 'countdown') return;
  for (const b of touchButtons) {
    ctx.fillStyle = 'rgba(10,12,30,0.42)';
    ctx.strokeStyle = 'rgba(255,210,63,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '900 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6);
  }
}

export function render(ctx, state) {
  const player = state.player;
  const baseSegment = findSegment(player.progress);
  const basePercent = ((player.progress % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerSegment = findSegment(player.progress + PLAYER_Z);
  const playerPercent = (((player.progress + PLAYER_Z) % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
  const playerY = playerSegment.p1.world.y
    + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;
  const maxY = H;

  state.curveShift = (state.curveShift || 0) + playerSegment.curve * (player.speed / MAX_SPEED) * 2.2;
  drawSky(ctx, state.time, state.curveShift);

  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const cameraZ = player.progress - PLAYER_Z;
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segmentAt(baseSegment.index + n);
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * 0.72;
    seg.clip = maxY;
    const unwrappedZ = player.progress - ((player.progress % SEG_LEN) + SEG_LEN) % SEG_LEN
      + n * SEG_LEN;
    seg.p1.world.x = x;
    seg.p2.world.x = x + dx;
    project(seg.p1, player.offset * ROAD_W - x, playerY + CAM_H, cameraZ, unwrappedZ);
    project(seg.p2, player.offset * ROAD_W - x - dx, playerY + CAM_H, cameraZ, unwrappedZ + SEG_LEN);
    x += dx;
    dx += seg.curve;
    seg.visible = seg.p1.camera.z > CAM_DEPTH
      && seg.p2.screen.y < seg.p1.screen.y
      && seg.p2.screen.y < maxY;
  }
  // Road far to near
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segmentAt(baseSegment.index + n);
    if (!seg.visible) continue;
    drawSegment(ctx, seg);
    if (seg.fog > 0.03) {
      ctx.fillStyle = `rgba(27,36,80,${seg.fog})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
  }
  // Scenery, crates, arch and karts far to near
  const kartDraws = [];
  for (const racer of state.racers) {
    if (racer.isPlayer) continue;
    let rel = racer.progress - player.progress;
    if (rel < -trackLength / 2) rel += trackLength;
    if (rel > trackLength / 2) rel -= trackLength;
    if (rel < -SEG_LEN * 2 || rel > DRAW_DIST * SEG_LEN) continue;
    kartDraws.push({ racer, rel });
  }
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = segmentAt(baseSegment.index + n);
    if (!seg.visible) continue;
    const scale = seg.p1.screen.scale;
    for (const sprite of seg.sprites) {
      const sx = seg.p1.screen.x + scale * sprite.offset * ROAD_W * W / 2;
      if (sx < -260 || sx > W + 260) continue;
      drawScenery(ctx, sprite.kind, sx, seg.p1.screen.y, scale, sprite.seed, state.time);
    }
    if (seg.crates) {
      for (const crate of seg.crates) {
        if (crate.taken > 0) continue;
        const sx = seg.p1.screen.x + scale * crate.offset * ROAD_W * W / 2;
        drawCrate(ctx, sx, seg.p1.screen.y, scale, state.time);
      }
    }
    if (seg.arch) drawArch(ctx, seg, state.time);
    for (const { racer, rel } of kartDraws) {
      const segIndex = Math.floor((((racer.progress % trackLength) + trackLength) % trackLength) / SEG_LEN);
      if (segIndex !== seg.index) continue;
      const pct = (((racer.progress % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
      const kx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct
        + scale * racer.offset * ROAD_W * W / 2;
      const ky = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
      drawKart(ctx, racer, kx, ky, scale, state.time);
    }
  }

  // Player kart, bottom centre, leaning with steering and drift
  const speedRatio = Math.abs(player.speed) / MAX_SPEED;
  const playerScreenY = H - 58 + Math.sin(state.time * 21) * 2.2 * speedRatio
    + (state.offroad ? Math.sin(state.time * 47) * 3.4 : 0);
  const playerScreenX = W / 2 + (player.steerVis || 0) * 26;
  drawParticles(ctx, state.particles);
  drawKart(ctx, player, playerScreenX, playerScreenY, PLAYER_Z > 0 ? CAM_DEPTH / PLAYER_Z : 0.001, state.time);

  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') {
    drawHUD(ctx, state);
    const n = Math.ceil(state.countdown);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 150px sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(10,12,30,0.8)';
    const label = state.countdown > 0.35 ? String(Math.min(3, n)) : 'GO!';
    ctx.strokeText(label, W / 2, 330);
    ctx.fillStyle = label === 'GO!' ? '#2ec4b6' : '#ffd23f';
    ctx.fillText(label, W / 2, 330);
    ctx.font = '800 24px sans-serif';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('8 karts · 3 laps · grab ? crates · beat-pads boost · alley shortcut on the right', W / 2, 382);
    ctx.restore();
  } else if (state.phase === 'race') {
    drawHUD(ctx, state);
  } else if (state.phase === 'finish') {
    drawHUD(ctx, state);
    drawFinish(ctx, state);
  }
  drawTouchButtons(ctx, state);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,6,18,0.34)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, 66, 860, 300, 0.62);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 76px sans-serif';
  ctx.fillText('🏮 LANTERN MARKET GP 🏮', W / 2, 158);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '800 27px sans-serif';
  ctx.fillText('Eight karts. Three laps. One very crowded night market.', W / 2, 204);
  ctx.font = '700 21px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('↑ / W gas · ↓ / S brake · ← → steer · SHIFT drift for boost', W / 2, 252);
  ctx.fillText('SPACE use item · ? crates hold chili, shield, firecracker, magnet', W / 2, 286);
  ctx.fillText('Glowing beat-pads boost you. The signed alley on the right is a shortcut.', W / 2, 320);
  const pulse = 0.72 + Math.sin(state.time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#2ec4b6';
  ctx.font = '900 34px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 448);
  ctx.globalAlpha = 1;
}

function drawFinish(ctx, state) {
  const ranked = rankRacers(state.racers);
  ctx.fillStyle = 'rgba(5,6,18,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 330, 74, 660, 520, 0.78);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 54px sans-serif';
  const place = ranked.findIndex((r) => r.isPlayer) + 1;
  ctx.fillText(place === 1 ? '🏆 YOU WIN!' : `FINISH — P${place}`, W / 2, 146);
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 21px sans-serif';
  ctx.fillText(`Your time ${fmtTime(state.player.finishTime)} · best lap ${fmtTime(state.bestLap)}`, W / 2, 184);
  ranked.forEach((racer, i) => {
    const y = 236 + i * 42;
    if (racer.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.22)';
      ctx.beginPath(); ctx.roundRect(W / 2 - 290, y - 30, 580, 38, 10); ctx.fill();
    }
    ctx.fillStyle = racer.body;
    ctx.beginPath(); ctx.arc(W / 2 - 248, y - 11, 13, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${racer.name}`, W / 2 - 218, y);
    ctx.textAlign = 'right';
    ctx.font = '700 21px sans-serif';
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(racer.finished ? fmtTime(racer.finishTime) : 'still racing…', W / 2 + 262, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2ec4b6';
  ctx.font = '900 26px sans-serif';
  ctx.fillText('ENTER or R to race again', W / 2, 572);
}
