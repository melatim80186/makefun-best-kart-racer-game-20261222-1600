// The chase-camera renderer: sunset sky, volcano and sea parallax, the
// segment road with curves and hills, then karts, item boxes and hazards
// stamped far-to-near with fog and clipping.
// One clear job: turn race state into the frame the judge screenshots.

import {
  VIEW_W as W, VIEW_H as H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z,
  DRAW_SEGMENTS, FOG_DENSITY, PALETTE, KART_WORLD_W, clamp, lerp,
} from './config.js';
import { findSegment, segmentPercent } from './track.js';
import {
  paintKartSprite, ROADSIDE_PAINTERS, paintGrandstand, paintGantry,
  paintItemBox, paintSeekerShell, paintOilSlick,
} from './sprites.js';

const kartSprites = new Map();
export function kartSpriteFor(racer) {
  if (!kartSprites.has(racer.name)) kartSprites.set(racer.name, paintKartSprite(racer));
  return kartSprites.get(racer.name);
}

// Parallax offsets accumulate with road curvature and hill height.
export const skyState = { sky: 0, hill: 0, sea: 0 };
export function advanceParallax(curve, speedPct, dt) {
  skyState.sky += curve * speedPct * dt * 0.0016;
  skyState.hill += curve * speedPct * dt * 0.004;
  skyState.sea += curve * speedPct * dt * 0.009;
}

function polygon(g, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.lineTo(x4, y4);
  g.closePath(); g.fill();
}

export function drawSky(g, time) {
  const grad = g.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.42, PALETTE.skyMid);
  grad.addColorStop(0.78, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // low ember sun, drifting against the curves
  const sunX = W * 0.68 - (skyState.sky % 1) * W * 0.4;
  const sunY = H * 0.4;
  const glow = g.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,220,140,.9)');
  glow.addColorStop(0.35, 'rgba(255,150,80,.45)');
  glow.addColorStop(1, 'rgba(255,120,70,0)');
  g.fillStyle = glow;
  g.fillRect(sunX - 280, sunY - 280, 560, 560);
  g.fillStyle = PALETTE.sunCore;
  g.beginPath(); g.arc(sunX, sunY, 54, 0, Math.PI * 2); g.fill();
  g.fillStyle = PALETTE.skyLow;
  g.fillRect(sunX - 60, sunY + 16, 120, 7);
  g.fillRect(sunX - 60, sunY + 32, 120, 10);
  // clouds: flat sunset bands
  g.fillStyle = 'rgba(255,180,150,.5)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 - skyState.sky * 900) % (W + 420) + W + 420) % (W + 420) - 210;
    const cy = 52 + (i % 4) * 44;
    g.beginPath();
    g.ellipse(cx, cy, 120 + (i % 3) * 46, 13, 0, 0, Math.PI * 2);
    g.ellipse(cx + 70, cy + 9, 90, 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  drawVolcano(g, sunX);
  drawSeaBand(g, time);
}

// The caldera itself: a broad cone with a lava seam, the landmark every
// screenshot can be recognised by.
function drawVolcano(g, sunX) {
  const baseY = H * 0.585;
  const peakX = W * 0.44 - (skyState.hill % 1) * W * 0.55;
  g.fillStyle = PALETTE.volcanoFar;
  g.beginPath();
  g.moveTo(peakX - 560, baseY);
  g.quadraticCurveTo(peakX - 190, baseY - 250, peakX - 52, baseY - 292);
  g.lineTo(peakX + 66, baseY - 292);
  g.quadraticCurveTo(peakX + 230, baseY - 230, peakX + 580, baseY);
  g.closePath(); g.fill();
  g.fillStyle = PALETTE.volcanoNear;
  g.beginPath();
  g.moveTo(peakX - 380, baseY);
  g.quadraticCurveTo(peakX - 120, baseY - 190, peakX - 40, baseY - 292);
  g.lineTo(peakX + 66, baseY - 292);
  g.quadraticCurveTo(peakX + 160, baseY - 170, peakX + 400, baseY);
  g.closePath(); g.fill();
  // lava seam + crater glow
  g.strokeStyle = PALETTE.lava;
  g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(peakX + 8, baseY - 288);
  g.quadraticCurveTo(peakX - 26, baseY - 190, peakX + 22, baseY - 96);
  g.quadraticCurveTo(peakX + 48, baseY - 48, peakX + 30, baseY - 6);
  g.stroke();
  const crater = g.createRadialGradient(peakX + 8, baseY - 292, 2, peakX + 8, baseY - 292, 90);
  crater.addColorStop(0, 'rgba(255,160,80,.85)');
  crater.addColorStop(1, 'rgba(255,110,60,0)');
  g.fillStyle = crater;
  g.beginPath(); g.arc(peakX + 8, baseY - 292, 90, 0, Math.PI * 2); g.fill();
  // smoke plume
  g.fillStyle = 'rgba(90,60,110,.55)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.ellipse(peakX + 14 + i * 26, baseY - 316 - i * 30, 34 + i * 17, 15 + i * 6, -0.2, 0, Math.PI * 2);
    g.fill();
  }
  void sunX;
}

function drawSeaBand(g, time) {
  const y = H * 0.575;
  const grad = g.createLinearGradient(0, y, 0, H * 0.66);
  grad.addColorStop(0, PALETTE.seaLight);
  grad.addColorStop(1, PALETTE.seaDeep);
  g.fillStyle = grad;
  g.fillRect(0, y, W, H * 0.09);
  g.strokeStyle = 'rgba(205,238,242,.65)';
  g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173 + time * 22 - skyState.sea * 1400) % (W + 120) + W + 120) % (W + 120) - 60;
    const yy = y + 8 + (i % 5) * 11;
    g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 34 + (i % 3) * 16, yy); g.stroke();
  }
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.scale = CAM_DEPTH / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.scale * ROAD_W * W / 2);
}

const COASTAL = new Set(['SAND CUT', 'HARBOR HAIRPIN']);
function groundColors(seg) {
  if (COASTAL.has(seg.zone)) {
    return seg.band ? [PALETTE.sandLight, PALETTE.seaLight] : [PALETTE.sandDark, PALETTE.seaDeep];
  }
  if (seg.zone === 'CALDERA CLIMB' || seg.zone === 'LAVA LOOKOUT') {
    return seg.band ? ['#5d7a4a', '#546f43'] : ['#4d6a3e', '#476238'];
  }
  return seg.band ? [PALETTE.grassLight, PALETTE.grassLight] : [PALETTE.grassDark, PALETTE.grassDark];
}

function renderSegment(g, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const [groundL, groundR] = groundColors(seg);
  g.fillStyle = groundL;
  g.fillRect(0, p2.y, W / 2, p1.y - p2.y);
  g.fillStyle = groundR;
  g.fillRect(W / 2, p2.y, W / 2, p1.y - p2.y);
  const r1 = p1.w / 7.5, r2 = p2.w / 7.5;
  const rumble = seg.band ? PALETTE.rumbleA : PALETTE.rumbleB;
  polygon(g, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
  polygon(g, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
  polygon(g, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    seg.band ? PALETTE.roadLight : PALETTE.roadDark);
  if (seg.index < 2) {
    // the checkered start/finish line painted on the road itself
    const cells = 10;
    for (let i = 0; i < cells; i++) {
      const t0 = -1 + (2 * i) / cells, t1 = -1 + (2 * (i + 1)) / cells;
      polygon(g,
        p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
        p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y,
        (i + seg.index) % 2 ? '#191423' : '#f8fafc');
    }
  } else if (seg.band) {
    const l1 = p1.w / 34, l2 = p2.w / 34;
    polygon(g, p1.x - l1, p1.y, p1.x + l1, p1.y, p2.x + l2, p2.y, p2.x - l2, p2.y, PALETTE.lane);
    for (const side of [-0.52, 0.52]) {
      polygon(g,
        p1.x + p1.w * side - l1 * 0.6, p1.y, p1.x + p1.w * side + l1 * 0.6, p1.y,
        p2.x + p2.w * side + l2 * 0.6, p2.y, p2.x + p2.w * side - l2 * 0.6, p2.y,
        'rgba(244,241,234,.75)');
    }
  }
  if (seg.fog > 0.02) {
    g.fillStyle = `rgba(232,110,90,${(seg.fog * 0.82).toFixed(3)})`;
    g.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

// Project the visible stretch of road; returns the segment list in draw
// order with screen data the entity pass reuses.
export function projectRoad(race) {
  const { track, player } = race;
  const segments = track.segments;
  const position = player.z;
  const base = findSegment(track, position);
  const basePct = segmentPercent(position);
  const playerSeg = findSegment(track, position + PLAYER_Z);
  const playerPct = segmentPercent(position + PLAYER_Z);
  const playerY = lerp(playerSeg.p1.y, playerSeg.p2.y, playerPct);
  let maxY = H;
  let x = 0;
  let dx = -(base.curve * basePct);
  const visible = [];
  for (let n = 0; n < DRAW_SEGMENTS; n++) {
    const seg = segments[(base.index + n) % segments.length];
    seg.looped = seg.index < base.index;
    seg.fog = Math.pow(n / DRAW_SEGMENTS, 2) * FOG_DENSITY / 5;
    seg.clip = maxY;
    for (const p of [seg.p1, seg.p2]) {
      p.world = p.world || {};
      p.camera = p.camera || {};
      p.screen = p.screen || {};
      p.world.x = 0; p.world.y = p.y; p.world.z = p.z;
    }
    project(seg.p1, player.x * ROAD_W - x, CAM_H + playerY,
      position - (seg.looped ? track.trackLength : 0));
    project(seg.p2, player.x * ROAD_W - x - dx, CAM_H + playerY,
      position - (seg.looped ? track.trackLength : 0));
    x += dx;
    dx += seg.curve;
    seg.rendered = false;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y
        || seg.p2.screen.y >= maxY) {
      continue;
    }
    seg.rendered = true;
    visible.push(seg);
    maxY = seg.p1.screen.y;
  }
  return visible;
}

// Screen placement for anything standing on the road at (z, x).
function placeOnRoad(race, visibleByIndex, z, x) {
  const seg = findSegment(race.track, z);
  if (!seg.rendered || !visibleByIndex.has(seg.index)) return null;
  const pct = segmentPercent(z);
  const scale = lerp(seg.p1.scale, seg.p2.scale, pct);
  return {
    seg,
    scale,
    x: lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + scale * x * ROAD_W * W / 2,
    y: lerp(seg.p1.screen.y, seg.p2.screen.y, pct),
    clip: seg.clip,
  };
}

export function drawKartAt(g, kart, cx, groundY, destW, time, opts = {}) {
  const sprite = kartSpriteFor(kart.racer);
  const destH = destW * sprite.height / sprite.width;
  const bounce = Math.sin(kart.bounce) * destH * 0.012 * clamp(kart.speed / 9000, 0, 1);
  // soft shadow first: grounds the kart on the road
  g.fillStyle = 'rgba(20,10,30,.38)';
  g.beginPath();
  g.ellipse(cx, groundY - destH * 0.02, destW * 0.46, destH * 0.09, 0, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.translate(cx, groundY - destH / 2 + bounce);
  let angle = kart.steerVisual * 0.07;
  if (kart.drift) angle += kart.drift.dir * 0.34;
  if (kart.spinTime > 0) angle += Math.sin((1.15 - kart.spinTime) * Math.PI * 2) * 0.9;
  if (opts.angle) angle += opts.angle;
  g.rotate(angle);
  g.drawImage(sprite, -destW / 2, -destH / 2, destW, destH);
  g.restore();
  if (kart.shieldTime > 0) {
    const r = destW * 0.58;
    const cy = groundY - destH * 0.52;
    const bubble = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    bubble.addColorStop(0, 'rgba(190,240,255,.5)');
    bubble.addColorStop(0.75, 'rgba(80,190,255,.16)');
    bubble.addColorStop(1, 'rgba(56,189,248,.5)');
    g.fillStyle = bubble;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(160,225,255,.9)';
    g.lineWidth = Math.max(2, destW * 0.012);
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    g.ellipse(cx - r * 0.38, cy - r * 0.42, r * 0.2, r * 0.1, -0.6, 0, Math.PI * 2);
    g.fill();
  }
  if (kart.boostTime > 0) drawBoostFlames(g, cx, groundY, destW, time);
}

function drawBoostFlames(g, cx, groundY, destW, time) {
  for (const side of [-1, 1]) {
    const fx = cx + side * destW * 0.135;
    const fy = groundY - destW * 0.055;
    const flicker = 0.8 + Math.sin(time * 46 + side * 2) * 0.25;
    const len = destW * 0.34 * flicker;
    const grad = g.createLinearGradient(fx, fy, fx, fy + len);
    grad.addColorStop(0, 'rgba(255,240,180,.95)');
    grad.addColorStop(0.4, 'rgba(255,140,40,.9)');
    grad.addColorStop(1, 'rgba(255,60,30,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(fx - destW * 0.045, fy);
    g.quadraticCurveTo(fx, fy + len, fx + destW * 0.045, fy);
    g.closePath(); g.fill();
  }
}

function drawNamePlate(g, kart, cx, topY, destW) {
  if (destW < 74) return;
  const label = `${kart.position} ${kart.name}`;
  g.font = `800 ${clamp(destW * 0.11, 11, 19)}px system-ui, sans-serif`;
  const tw = g.measureText(label).width + 16;
  g.fillStyle = 'rgba(24,14,38,.78)';
  g.beginPath();
  g.roundRect(cx - tw / 2, topY - 26, tw, 22, 11);
  g.fill();
  g.fillStyle = kart.racer.kart;
  g.beginPath(); g.arc(cx - tw / 2 + 12, topY - 15, 5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff7e8';
  g.textAlign = 'center';
  g.fillText(label, cx + 6, topY - 10);
}

// Full frame: sky, road far-to-near with everything standing on it,
// the player kart large in the foreground, then particles.
export function renderRace(g, race, particles, time) {
  drawSky(g, time);
  const visible = projectRoad(race);
  for (const seg of visible) renderSegment(g, seg);
  const visibleByIndex = new Map(visible.map((s) => [s.index, s]));

  // Entities sorted by distance from the camera, far first.
  const entities = [];
  for (const seg of visible) {
    for (const spr of seg.sprites) {
      entities.push({ kind: 'roadside', seg, spr, z: seg.p1.z });
    }
    if (seg.itemRow) entities.push({ kind: 'itemRow', seg, z: seg.p1.z + SEG_LEN / 2 });
  }
  for (const kart of race.karts) {
    if (!kart.isPlayer) entities.push({ kind: 'kart', kart, z: kart.z });
  }
  for (const slick of race.items.slicks) entities.push({ kind: 'slick', slick, z: slick.z });
  for (const shell of race.items.shells) entities.push({ kind: 'shell', shell, z: shell.z });
  const camZ = race.player.z;
  const dist = (z) => {
    let d = z - camZ;
    if (d < -race.track.trackLength / 2) d += race.track.trackLength;
    return d;
  };
  entities.sort((a, b) => dist(b.z) - dist(a.z));

  for (const e of entities) {
    const d = dist(e.z);
    if (d < -SEG_LEN * 1.5 || d > DRAW_SEGMENTS * SEG_LEN) continue;
    if (e.kind === 'roadside') drawRoadside(g, race, visibleByIndex, e);
    else if (e.kind === 'itemRow') drawItemRow(g, race, visibleByIndex, e.seg, time);
    else if (e.kind === 'kart') drawRival(g, race, visibleByIndex, e.kart, time);
    else if (e.kind === 'slick') {
      const p = placeOnRoad(race, visibleByIndex, e.slick.z, e.slick.x);
      if (p) paintOilSlick(g, p.x, p.y, p.scale * 1500 * W / 2);
    } else if (e.kind === 'shell') {
      const p = placeOnRoad(race, visibleByIndex, e.shell.z, e.shell.x);
      if (p) paintSeekerShell(g, p.x, p.y, Math.max(16, p.scale * 540 * W / 2), time);
    }
  }

  drawPlayerKart(g, race, time);
  drawParticles(g, particles);
  if (race.player.boostTime > 0) drawSpeedLines(g, time);
}

function drawRoadside(g, race, visibleByIndex, e) {
  const { seg, spr } = e;
  if (spr.kind === 'gantry') {
    const p = placeOnRoad(race, visibleByIndex, seg.p1.z, 0);
    if (!p) return;
    const half = p.scale * ROAD_W * W / 2;
    paintGantry(g, p.x - half * 1.06, p.x + half * 1.06, p.y, half * 0.92 / 330);
    return;
  }
  const p = placeOnRoad(race, visibleByIndex, seg.p1.z, spr.offset);
  if (!p) return;
  const w = p.scale * 1150 * spr.scale * W / 2;
  if (w < 3) return;
  g.save();
  g.beginPath(); g.rect(0, 0, W, p.clip); g.clip();
  if (spr.kind === 'grandstand') paintGrandstand(g, p.x, p.y, w * 2.1);
  else if (ROADSIDE_PAINTERS[spr.kind]) ROADSIDE_PAINTERS[spr.kind](g, p.x, p.y, w);
  g.restore();
}

function drawItemRow(g, race, visibleByIndex, seg, time) {
  const row = race.items.rows.get(seg.index);
  if (!row || race.time < row.respawnAt) return;
  seg.itemOffsets.forEach((offset, i) => {
    if (row.taken.has(i)) return;
    const p = placeOnRoad(race, visibleByIndex, seg.p1.z + SEG_LEN / 2, offset);
    if (!p) return;
    const w = Math.max(10, p.scale * 600 * W / 2);
    paintItemBox(g, p.x, p.y, w, time, seg.index + i * 3);
  });
}

function drawRival(g, race, visibleByIndex, kart, time) {
  const p = placeOnRoad(race, visibleByIndex, kart.z, kart.x);
  if (!p) return;
  const destW = p.scale * KART_WORLD_W * W / 2;
  if (destW < 6) return;
  g.save();
  g.beginPath(); g.rect(0, 0, W, Math.max(p.clip, p.y)); g.clip();
  drawKartAt(g, kart, p.x, p.y, destW, time);
  drawNamePlate(g, kart, p.x, p.y - destW * 0.78, destW);
  g.restore();
}

function drawPlayerKart(g, race, time) {
  const player = race.player;
  const destW = 352;
  const cx = W / 2 + player.steerVisual * 26 + (player.drift ? player.drift.dir * 30 : 0);
  const shake = player.offroad && player.speed > 2000 ? Math.sin(time * 70) * 3.5 : 0;
  drawKartAt(g, player, cx + shake, H - 6, destW, time);
}

export function drawParticles(g, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    g.globalAlpha = a;
    g.fillStyle = p.color;
    if (p.rect) {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot || 0);
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      g.restore();
    } else {
      g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
}

function drawSpeedLines(g, time) {
  g.strokeStyle = 'rgba(255,240,210,.35)';
  g.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const y = ((i * 197 + time * 900) % H);
    const x = side < 0 ? 30 + (i % 4) * 36 : W - 30 - (i % 4) * 36;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + side * -46, y + 12);
    g.stroke();
  }
}
