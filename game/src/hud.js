// Heads-up display and screens: standings ticker, lap/position/time,
// item slot, drift meter, minimap, countdown lights, menu and podium.
// One clear job: everything readable at thumbnail size, drawn big.

import {
  VIEW_W as W, VIEW_H as H, PALETTE, ITEMS, DRIFT_TIERS, TOTAL_LAPS,
  formatTime, ordinal, clamp,
} from './config.js';
import { kartSpriteFor } from './render.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
export function panel(g, x, y, w, h, r = 14, alpha = 0.72) {
  g.fillStyle = `rgba(26,15,40,${alpha})`;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = 'rgba(255,200,140,.35)';
  g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke();
}
export function bigText(g, text, x, y, size, color = PALETTE.paper, align = 'center') {
  g.font = `900 ${size}px ${FONT}`;
  g.textAlign = align;
  g.fillStyle = 'rgba(20,10,32,.85)';
  g.fillText(text, x + 2, y + 3);
  g.fillStyle = color;
  g.fillText(text, x, y);
}

export function drawStandings(g, race) {
  const x = 18, y = 16, w = 196, rowH = 30;
  panel(g, x, y, w, rowH * 8 + 34);
  g.font = `800 15px ${FONT}`;
  g.textAlign = 'left';
  g.fillStyle = '#ffb347';
  g.fillText('STANDINGS', x + 14, y + 24);
  race.standings.forEach((kart, i) => {
    const ry = y + 34 + i * rowH;
    if (kart.isPlayer) {
      g.fillStyle = 'rgba(255,122,26,.32)';
      g.beginPath(); g.roundRect(x + 6, ry + 2, w - 12, rowH - 4, 8); g.fill();
    }
    g.font = `900 17px ${FONT}`;
    g.fillStyle = PALETTE.paper;
    g.fillText(`${i + 1}`, x + 14, ry + 21);
    g.fillStyle = kart.racer.kart;
    g.beginPath(); g.roundRect(x + 38, ry + 7, 22, 14, 4); g.fill();
    g.font = `${kart.isPlayer ? 900 : 700} 16px ${FONT}`;
    g.fillStyle = kart.isPlayer ? '#ffd23f' : PALETTE.paper;
    g.fillText(kart.name, x + 68, ry + 21);
    if (kart.finished) {
      g.font = `800 12px ${FONT}`;
      g.fillStyle = '#7ee2a0';
      g.textAlign = 'right';
      g.fillText('FIN', x + w - 12, ry + 20);
      g.textAlign = 'left';
    }
  });
}

export function drawRaceHud(g, race, time) {
  const player = race.player;
  drawStandings(g, race);
  // Lap + race clock, top centre, huge.
  panel(g, W / 2 - 150, 14, 300, 86);
  bigText(g, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, W / 2, 58, 40,
    player.lap >= TOTAL_LAPS ? '#ffd23f' : PALETTE.paper);
  g.font = `700 19px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = '#ffd9a8';
  g.fillText(`${formatTime(race.time)}   best ${formatTime(player.bestLap)}`, W / 2, 88);
  // Position, top right, the biggest number on screen.
  panel(g, W - 196, 14, 178, 104);
  bigText(g, `${player.position}`, W - 128, 88, 72, '#ffd23f');
  bigText(g, '/8', W - 62, 88, 34, PALETTE.paper);
  g.font = `800 15px ${FONT}`;
  g.fillStyle = '#ffb347';
  g.textAlign = 'center';
  g.fillText('POSITION', W - 107, 36);
  drawMinimap(g, race);
  drawItemSlot(g, race, time);
  drawSpeedAndDrift(g, race);
  if (race.banner && race.time < race.bannerUntil) {
    const pop = 1 + Math.max(0, race.bannerUntil - race.time - 1.6) * 0.4;
    bigText(g, race.banner, W / 2, 196, Math.round(54 * clamp(pop, 1, 1.25)),
      race.bannerColor || '#ffd23f');
  }
  if (race.wrongWay) {
    if (Math.floor(time * 3) % 2 === 0) bigText(g, 'WRONG WAY!', W / 2, 262, 46, '#ff5a4f');
  }
}

function drawMinimap(g, race) {
  const x = W - 196, y = 132, w = 178, h = 150;
  panel(g, x, y, w, h);
  const path = race.track.minimapPath;
  const px = (p) => x + 14 + p.x * (w - 28);
  const py = (p) => y + 12 + p.y * (h - 24);
  g.strokeStyle = 'rgba(255,247,232,.9)';
  g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath();
  path.forEach((p, i) => { if (i === 0) g.moveTo(px(p), py(p)); else g.lineTo(px(p), py(p)); });
  g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(255,122,26,.95)';
  g.lineWidth = 2;
  g.beginPath();
  path.forEach((p, i) => { if (i === 0) g.moveTo(px(p), py(p)); else g.lineTo(px(p), py(p)); });
  g.closePath(); g.stroke();
  // start tick
  g.fillStyle = '#fff';
  g.fillRect(px(path[0]) - 3, py(path[0]) - 3, 6, 6);
  for (const kart of race.karts) {
    const frac = ((kart.z / race.track.trackLength) % 1 + 1) % 1;
    const p = path[Math.floor(frac * path.length) % path.length];
    g.fillStyle = kart.racer.kart;
    g.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(20,10,32,.8)';
    g.lineWidth = kart.isPlayer ? 2.5 : 1.2;
    g.beginPath(); g.arc(px(p), py(p), kart.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    g.fill(); g.stroke();
  }
}

// The held item, bottom-left, with its name — items must read before
// they hit, including in a screenshot.
function drawItemSlot(g, race, time) {
  const player = race.player;
  const x = 18, y = H - 128, w = 196, h = 110;
  panel(g, x, y, w, h);
  g.font = `800 14px ${FONT}`;
  g.textAlign = 'left';
  g.fillStyle = '#ffb347';
  g.fillText('ITEM  [E]', x + 14, y + 24);
  const cx = x + 52, cy = y + 68;
  if (player.rouletteTime > 0) {
    const keys = Object.keys(ITEMS);
    const flash = keys[Math.floor(time * 14) % keys.length];
    drawItemIcon(g, flash, cx, cy, 62);
    g.font = `800 15px ${FONT}`;
    g.fillStyle = PALETTE.paper;
    g.fillText('ROLLING…', x + 96, cy + 5);
  } else if (player.item) {
    drawItemIcon(g, player.item, cx, cy, 66);
    g.font = `900 17px ${FONT}`;
    g.fillStyle = ITEMS[player.item].color;
    const words = ITEMS[player.item].label.split(' ');
    words.forEach((word, i) => g.fillText(word, x + 96, cy - 4 + i * 21));
  } else {
    g.strokeStyle = 'rgba(255,247,232,.4)';
    g.lineWidth = 2;
    g.setLineDash([6, 6]);
    g.beginPath(); g.roundRect(cx - 30, cy - 30, 60, 60, 12); g.stroke();
    g.setLineDash([]);
    g.font = `700 15px ${FONT}`;
    g.fillStyle = 'rgba(255,247,232,.75)';
    g.fillText('grab a', x + 96, cy - 4);
    g.fillText('? box', x + 96, cy + 17);
  }
  if (player.shieldTime > 0) {
    g.font = `900 15px ${FONT}`;
    g.fillStyle = '#7dd3fc';
    g.fillText('SHIELD UP', x + 14, y + h - 10);
  }
}

export function drawItemIcon(g, key, cx, cy, size) {
  const s = size;
  if (key === 'pepper') {
    g.fillStyle = '#ff5a2a';
    g.beginPath();
    g.moveTo(cx - s * 0.34, cy - s * 0.3);
    g.quadraticCurveTo(cx + s * 0.42, cy - s * 0.34, cx + s * 0.3, cy + s * 0.1);
    g.quadraticCurveTo(cx + s * 0.16, cy + s * 0.44, cx - s * 0.3, cy + s * 0.36);
    g.quadraticCurveTo(cx - s * 0.05, cy, cx - s * 0.34, cy - s * 0.3);
    g.fill();
    g.strokeStyle = '#22c55e'; g.lineWidth = s * 0.11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - s * 0.3, cy - s * 0.3);
    g.quadraticCurveTo(cx - s * 0.42, cy - s * 0.52, cx - s * 0.18, cy - s * 0.52); g.stroke();
    g.fillStyle = '#ffd23f';
    g.beginPath(); g.arc(cx + s * 0.08, cy - s * 0.08, s * 0.11, 0, Math.PI * 2); g.fill();
  } else if (key === 'bubble') {
    const grad = g.createRadialGradient(cx - s * 0.18, cy - s * 0.2, 2, cx, cy, s * 0.48);
    grad.addColorStop(0, 'rgba(220,245,255,.95)');
    grad.addColorStop(0.7, 'rgba(125,211,252,.45)');
    grad.addColorStop(1, 'rgba(56,189,248,.85)');
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, s * 0.46, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.beginPath(); g.ellipse(cx - s * 0.18, cy - s * 0.22, s * 0.14, s * 0.07, -0.6, 0, Math.PI * 2); g.fill();
  } else if (key === 'oil') {
    g.fillStyle = '#3b2a5e';
    g.beginPath(); g.ellipse(cx, cy + s * 0.16, s * 0.46, s * 0.2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8b5cf6';
    g.beginPath();
    g.moveTo(cx, cy - s * 0.46);
    g.quadraticCurveTo(cx + s * 0.3, cy + s * 0.02, cx + s * 0.2, cy + s * 0.18);
    g.quadraticCurveTo(cx, cy + s * 0.34, cx - s * 0.2, cy + s * 0.18);
    g.quadraticCurveTo(cx - s * 0.3, cy + s * 0.02, cx, cy - s * 0.46);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.beginPath(); g.ellipse(cx - s * 0.09, cy - s * 0.02, s * 0.06, s * 0.13, 0.3, 0, Math.PI * 2); g.fill();
  } else if (key === 'seeker') {
    g.fillStyle = '#22c55e';
    g.beginPath(); g.ellipse(cx, cy, s * 0.44, s * 0.34, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#bbf7d0';
    g.beginPath(); g.ellipse(cx, cy + s * 0.12, s * 0.32, s * 0.18, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#15803d';
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx + side * s * 0.28, cy - s * 0.18);
      g.lineTo(cx + side * s * 0.58, cy - s * 0.46);
      g.lineTo(cx + side * s * 0.48, cy + s * 0.04);
      g.closePath(); g.fill();
    }
    g.fillStyle = '#fff';
    for (const side of [-1, 1]) {
      g.beginPath(); g.arc(cx + side * s * 0.15, cy - s * 0.12, s * 0.11, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#191423';
      g.beginPath(); g.arc(cx + side * s * 0.15, cy - s * 0.1, s * 0.05, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
    }
  }
}

function drawSpeedAndDrift(g, race) {
  const player = race.player;
  const x = W - 214, y = H - 128;
  panel(g, x, y, 196, 110);
  const kmh = Math.round(Math.abs(player.speed) / 12400 * 148);
  bigText(g, `${kmh}`, x + 84, y + 62, 52, player.boostTime > 0 ? '#ffd23f' : PALETTE.paper);
  g.font = `800 16px ${FONT}`;
  g.fillStyle = '#ffb347';
  g.textAlign = 'left';
  g.fillText('km/h', x + 140, y + 62);
  // drift charge bar: three tier segments that light as sparks build
  const bx = x + 16, by = y + 80, bw = 164, bh = 14;
  g.fillStyle = 'rgba(255,247,232,.16)';
  g.beginPath(); g.roundRect(bx, by, bw, bh, 7); g.fill();
  const charge = player.drift ? player.drift.charge : 0;
  const frac = clamp(charge / DRIFT_TIERS[2].charge, 0, 1);
  if (frac > 0) {
    const tier = player.drift.tier;
    g.fillStyle = tier >= 0 ? DRIFT_TIERS[tier].color : '#94a3b8';
    g.beginPath(); g.roundRect(bx, by, bw * frac, bh, 7); g.fill();
  }
  g.font = `800 12px ${FONT}`;
  g.fillStyle = '#ffd9a8';
  g.fillText(player.drift && player.drift.tier >= 0
    ? `${DRIFT_TIERS[player.drift.tier].name} DRIFT — RELEASE!`
    : 'DRIFT  [Shift]', bx, by - 6);
}

// Countdown lights over the grid: three reds, then green GO.
export function drawCountdown(g, race) {
  const t = race.countdown; // 3.6 -> 0
  const lit = t > 2.6 ? 1 : t > 1.6 ? 2 : t > 0.6 ? 3 : 0;
  const go = t <= 0.6;
  const cx = W / 2, cy = 168;
  panel(g, cx - 170, cy - 58, 340, 116, 20, 0.8);
  for (let i = 0; i < 3; i++) {
    const lx = cx - 92 + i * 92;
    const on = go || i < lit;
    g.fillStyle = on ? (go ? '#22c55e' : '#ef4444') : 'rgba(255,247,232,.18)';
    g.beginPath(); g.arc(lx, cy - 8, 34, 0, Math.PI * 2); g.fill();
    if (on) {
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath(); g.arc(lx - 11, cy - 20, 10, 0, Math.PI * 2); g.fill();
    }
  }
  bigText(g, go ? 'GO!' : 'READY…', cx, cy + 48, 34, go ? '#7ee2a0' : '#ffb347');
}

export const MENU_BUTTONS = {
  start: { x: W / 2 - 190, y: 478, w: 380, h: 76, label: 'START RACE' },
  howto: { x: W / 2 - 190, y: 570, w: 380, h: 56, label: 'HOW TO PLAY' },
};
export const RESULTS_BUTTONS = {
  again: { x: W / 2 - 190, y: 596, w: 380, h: 68, label: 'RACE AGAIN' },
};

export function drawButton(g, btn, hover, time) {
  const pulse = hover ? 1 + Math.sin(time * 8) * 0.015 : 1;
  g.save();
  g.translate(btn.x + btn.w / 2, btn.y + btn.h / 2);
  g.scale(pulse, pulse);
  const grad = g.createLinearGradient(0, -btn.h / 2, 0, btn.h / 2);
  grad.addColorStop(0, hover ? '#ffa53f' : '#ff8a2a');
  grad.addColorStop(1, '#e85d1f');
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(-btn.w / 2, -btn.h / 2, btn.w, btn.h, 18); g.fill();
  g.strokeStyle = 'rgba(255,240,210,.9)';
  g.lineWidth = 3;
  g.beginPath(); g.roundRect(-btn.w / 2, -btn.h / 2, btn.w, btn.h, 18); g.stroke();
  bigText(g, btn.label, 0, btn.h * 0.16, btn.h * 0.44, '#fff7e8');
  g.restore();
}

// Title screen over the live circuit (the race idles behind it).
export function drawMenu(g, race, mouse, time, showHowto) {
  g.fillStyle = 'rgba(24,12,38,.42)';
  g.fillRect(0, 0, W, H);
  bigText(g, 'CALDERA COAST', W / 2, 148, 92, '#ffd23f');
  bigText(g, 'G R A N D   P R I X', W / 2, 206, 44, PALETTE.paper);
  g.font = `700 21px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = '#ffd9a8';
  g.fillText('8 karts · 3 laps · drift-boosts, seeker shells and a beach shortcut', W / 2, 246);
  // the grid of rivals as a colour strip
  race.karts.forEach((kart, i) => {
    const sprite = kartSpriteFor(kart.racer);
    const w = 118, h = w * sprite.height / sprite.width;
    const x = W / 2 - 4 * 124 + i * 124;
    const bob = Math.sin(time * 3 + i * 0.9) * 4;
    g.drawImage(sprite, x, 392 - h + bob, w, h);
    g.font = `800 14px ${FONT}`;
    g.fillStyle = kart.isPlayer ? '#ffd23f' : PALETTE.paper;
    g.fillText(kart.name, x + w / 2, 416);
  });
  if (showHowto) {
    panel(g, W / 2 - 330, 436, 660, 196, 18, 0.88);
    g.font = `700 20px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = PALETTE.paper;
    const lines = [
      'Drive:  Arrows / WASD        Drift:  hold Shift or Space in a corner',
      'Release the drift to boost — gold sparks, biggest boost.',
      'Item:  E or Ctrl    Pause:  P    Mute:  M',
      'Grab ? boxes for pepper boosts, bubble shields, oil and seeker shells.',
      'Cut across the packed sand at SAND CUT to straighten the hard left.',
    ];
    lines.forEach((line, i) => g.fillText(line, W / 2 - 300, 478 + i * 32));
  } else {
    drawButton(g, MENU_BUTTONS.start, inRect(mouse, MENU_BUTTONS.start), time);
    drawButton(g, MENU_BUTTONS.howto, inRect(mouse, MENU_BUTTONS.howto), time);
  }
}

function inRect(mouse, r) {
  return mouse.x >= r.x && mouse.x <= r.x + r.w && mouse.y >= r.y && mouse.y <= r.y + r.h;
}
export { inRect };

export function drawPause(g, muted) {
  g.fillStyle = 'rgba(24,12,38,.62)';
  g.fillRect(0, 0, W, H);
  bigText(g, 'PAUSED', W / 2, 300, 72, '#ffd23f');
  g.font = `700 22px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = PALETTE.paper;
  g.fillText(`P resume · M ${muted ? 'unmute' : 'mute'} · Enter restart`, W / 2, 352);
}

// Podium + full classification. The winner's kart sits on the top step.
export function drawResults(g, race, mouse, time) {
  g.fillStyle = 'rgba(24,12,38,.55)';
  g.fillRect(0, 0, W, H);
  const winner = race.standings[0];
  bigText(g, winner.isPlayer ? 'YOU WIN THE CALDERA COAST GP!' : `${winner.name} WINS THE GP`,
    W / 2, 92, 46, '#ffd23f');
  // podium steps 2-1-3
  const steps = [
    { kart: race.standings[1], x: W / 2 - 300, h: 92, place: '2' },
    { kart: race.standings[0], x: W / 2 - 110, h: 140, place: '1' },
    { kart: race.standings[2], x: W / 2 + 80, h: 64, place: '3' },
  ];
  const baseY = 408;
  for (const step of steps) {
    if (!step.kart) continue;
    g.fillStyle = step.place === '1' ? '#f59e0b' : step.place === '2' ? '#94a3b8' : '#b45309';
    g.beginPath(); g.roundRect(step.x, baseY - step.h, 220, step.h, 10); g.fill();
    bigText(g, step.place, step.x + 110, baseY - step.h / 2 + 26, 64, '#fff7e8');
    const sprite = kartSpriteFor(step.kart.racer);
    const w = 190, h = w * sprite.height / sprite.width;
    const bob = Math.sin(time * 4 + Number(step.place)) * 3;
    g.drawImage(sprite, step.x + 15, baseY - step.h - h + 12 + bob, w, h);
    bigText(g, step.kart.name, step.x + 110, baseY - step.h - h - 2, 24,
      step.kart.isPlayer ? '#ffd23f' : PALETTE.paper);
  }
  // classification table
  panel(g, W / 2 - 300, 424, 600, 164, 16, 0.82);
  race.standings.forEach((kart, i) => {
    const col = i < 4 ? 0 : 1;
    const row = i % 4;
    const x = W / 2 - 276 + col * 300;
    const y = 458 + row * 30;
    g.font = `900 19px ${FONT}`;
    g.textAlign = 'left';
    g.fillStyle = PALETTE.paper;
    g.fillText(`${i + 1}.`, x, y);
    g.fillStyle = kart.racer.kart;
    g.beginPath(); g.roundRect(x + 34, y - 14, 24, 15, 4); g.fill();
    g.font = `${kart.isPlayer ? 900 : 700} 19px ${FONT}`;
    g.fillStyle = kart.isPlayer ? '#ffd23f' : PALETTE.paper;
    g.fillText(kart.name, x + 68, y);
    g.font = `700 17px ${FONT}`;
    g.fillStyle = '#ffd9a8';
    g.fillText(kart.finished ? formatTime(kart.finishTime) : 'DNF', x + 176, y);
  });
  const player = race.player;
  g.font = `800 19px ${FONT}`;
  g.textAlign = 'center';
  g.fillStyle = PALETTE.paper;
  g.fillText(`You finished ${ordinal(player.position)} · best lap ${formatTime(player.bestLap)}`,
    W / 2, 580);
  drawButton(g, RESULTS_BUTTONS.again, inRect(mouse, RESULTS_BUTTONS.again), time);
}
