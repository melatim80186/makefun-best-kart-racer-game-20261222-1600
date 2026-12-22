// Procedural art: every kart, palm, grandstand and item box is drawn
// with shapes at load time — no image files, no emoji, all original.
// One clear job: paint the sprites the road renderer stamps down.

import { PALETTE } from './config.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A kart from behind, big and readable: fat rear tyres, spoiler, exhausts,
// driver torso and a helmet in the racer's colours.
export function paintKartSprite(racer) {
  const c = makeCanvas(280, 210);
  const g = c.getContext('2d');
  const cx = 140;
  // rear tyres
  for (const side of [-1, 1]) {
    g.fillStyle = '#191423';
    roundRect(g, cx + side * 92 - 34, 128, 68, 76, 18); g.fill();
    g.fillStyle = '#2c2438';
    roundRect(g, cx + side * 92 - 26, 138, 52, 56, 14); g.fill();
    g.fillStyle = '#cbd5e1';
    g.beginPath(); g.arc(cx + side * 92, 168, 15, 0, Math.PI * 2); g.fill();
    g.fillStyle = racer.kart;
    g.beginPath(); g.arc(cx + side * 92, 168, 8, 0, Math.PI * 2); g.fill();
    // front tyres peeking out
    g.fillStyle = '#191423';
    roundRect(g, cx + side * 78 - 20, 104, 40, 48, 12); g.fill();
  }
  // body shell
  const bodyGrad = g.createLinearGradient(0, 70, 0, 190);
  bodyGrad.addColorStop(0, racer.kart);
  bodyGrad.addColorStop(1, racer.stripe);
  g.fillStyle = bodyGrad;
  g.beginPath();
  g.moveTo(cx - 96, 186);
  g.quadraticCurveTo(cx - 104, 118, cx - 58, 100);
  g.lineTo(cx + 58, 100);
  g.quadraticCurveTo(cx + 104, 118, cx + 96, 186);
  g.closePath(); g.fill();
  // centre stripe + nose hint
  g.fillStyle = 'rgba(255,255,255,.85)';
  g.beginPath();
  g.moveTo(cx - 16, 188); g.lineTo(cx - 10, 104); g.lineTo(cx + 10, 104); g.lineTo(cx + 16, 188);
  g.closePath(); g.fill();
  // seat + driver torso
  g.fillStyle = '#241a33';
  roundRect(g, cx - 44, 66, 88, 66, 16); g.fill();
  g.fillStyle = racer.suit;
  roundRect(g, cx - 36, 58, 72, 62, 20); g.fill();
  g.fillStyle = racer.kart;
  roundRect(g, cx - 36, 92, 72, 14, 6); g.fill();
  // arms to the wheel
  g.strokeStyle = racer.suit;
  g.lineWidth = 17; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cx - 34, 76); g.lineTo(cx - 52, 104); g.stroke();
  g.beginPath(); g.moveTo(cx + 34, 76); g.lineTo(cx + 52, 104); g.stroke();
  // helmet with visor stripe
  const helmGrad = g.createRadialGradient(cx - 12, 22, 6, cx, 40, 42);
  helmGrad.addColorStop(0, '#ffffff');
  helmGrad.addColorStop(0.25, racer.helmet);
  helmGrad.addColorStop(1, racer.stripe);
  g.fillStyle = helmGrad;
  g.beginPath(); g.arc(cx, 40, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(20,16,40,.88)';
  roundRect(g, cx - 30, 34, 60, 13, 6); g.fill();
  g.fillStyle = racer.kart;
  roundRect(g, cx - 6, 8, 12, 26, 5); g.fill();
  // spoiler on struts
  g.fillStyle = '#241a33';
  g.fillRect(cx - 62, 96, 10, 34);
  g.fillRect(cx + 52, 96, 10, 34);
  g.fillStyle = racer.stripe;
  roundRect(g, cx - 104, 78, 208, 22, 9); g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.font = '900 15px system-ui, sans-serif';
  g.textAlign = 'center';
  g.fillText(racer.name, cx, 94);
  // exhausts
  for (const side of [-1, 1]) {
    g.fillStyle = '#94a3b8';
    roundRect(g, cx + side * 38 - 11, 176, 22, 20, 6); g.fill();
    g.fillStyle = '#1e293b';
    g.beginPath(); g.ellipse(cx + side * 38, 192, 8, 5, 0, 0, Math.PI * 2); g.fill();
  }
  return c;
}

// Roadside painters. Each takes (ctx, x, yBottom, w) and draws upward.
// Silhouettes first: at race speed the shape is the information.
export const ROADSIDE_PAINTERS = {
  palm(g, x, y, w) {
    const h = w * 1.9;
    g.strokeStyle = '#6b4423'; g.lineWidth = w * 0.09; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + w * 0.16, y - h * 0.55, x + w * 0.3, y - h);
    g.stroke();
    const tx = x + w * 0.3, ty = y - h;
    g.strokeStyle = '#2e7d46'; g.lineWidth = w * 0.07;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.05 + i * 0.15);
      g.beginPath(); g.moveTo(tx, ty);
      g.quadraticCurveTo(tx + Math.cos(a) * w * 0.55, ty - Math.sin(a) * w * 0.5 - w * 0.12,
        tx + Math.cos(a) * w * 0.85, ty - Math.sin(a) * w * 0.34 + w * 0.22);
      g.stroke();
    }
    g.fillStyle = '#8a5a2b';
    g.beginPath(); g.arc(tx - w * 0.08, ty + w * 0.08, w * 0.09, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(tx + w * 0.1, ty + w * 0.1, w * 0.08, 0, Math.PI * 2); g.fill();
  },
  pine(g, x, y, w) {
    g.fillStyle = '#5b3a1e';
    g.fillRect(x - w * 0.05, y - w * 0.35, w * 0.1, w * 0.35);
    g.fillStyle = '#24513a';
    for (let i = 0; i < 3; i++) {
      const ty = y - w * (0.3 + i * 0.42), tw = w * (0.62 - i * 0.16);
      g.beginPath();
      g.moveTo(x - tw, ty); g.lineTo(x + tw, ty); g.lineTo(x, ty - w * 0.62);
      g.closePath(); g.fill();
    }
  },
  rock(g, x, y, w) {
    g.fillStyle = '#6d5a6e';
    g.beginPath();
    g.moveTo(x - w * 0.55, y); g.lineTo(x - w * 0.34, y - w * 0.52);
    g.lineTo(x + w * 0.05, y - w * 0.78); g.lineTo(x + w * 0.48, y - w * 0.4);
    g.lineTo(x + w * 0.58, y); g.closePath(); g.fill();
    g.fillStyle = '#8a738c';
    g.beginPath();
    g.moveTo(x - w * 0.34, y - w * 0.52); g.lineTo(x + w * 0.05, y - w * 0.78);
    g.lineTo(x + w * 0.2, y - w * 0.3); g.lineTo(x - w * 0.1, y - w * 0.24);
    g.closePath(); g.fill();
  },
  bush(g, x, y, w) {
    g.fillStyle = '#2f6b3e';
    for (const [dx, dy, r] of [[-0.3, 0.22, 0.34], [0.05, 0.4, 0.42], [0.36, 0.2, 0.3]]) {
      g.beginPath(); g.arc(x + dx * w, y - dy * w, r * w, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#e85d8f';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.arc(x + Math.sin(i * 2.4) * w * 0.36, y - w * (0.25 + (i % 3) * 0.16), w * 0.05, 0, Math.PI * 2);
      g.fill();
    }
  },
  lamp(g, x, y, w) {
    g.strokeStyle = '#2b2138'; g.lineWidth = w * 0.07; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - w * 1.7);
    g.quadraticCurveTo(x, y - w * 1.92, x + w * 0.42, y - w * 1.92); g.stroke();
    const glow = g.createRadialGradient(x + w * 0.46, y - w * 1.86, 2, x + w * 0.46, y - w * 1.86, w * 0.42);
    glow.addColorStop(0, 'rgba(255,214,130,.95)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    g.fillStyle = glow;
    g.beginPath(); g.arc(x + w * 0.46, y - w * 1.86, w * 0.42, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffe9b0';
    g.beginPath(); g.arc(x + w * 0.46, y - w * 1.86, w * 0.11, 0, Math.PI * 2); g.fill();
  },
  crate(g, x, y, w) {
    g.fillStyle = '#9a6a35';
    g.fillRect(x - w * 0.42, y - w * 0.84, w * 0.84, w * 0.84);
    g.strokeStyle = '#6f4a20'; g.lineWidth = w * 0.07;
    g.strokeRect(x - w * 0.42, y - w * 0.84, w * 0.84, w * 0.84);
    g.beginPath();
    g.moveTo(x - w * 0.42, y - w * 0.84); g.lineTo(x + w * 0.42, y);
    g.moveTo(x + w * 0.42, y - w * 0.84); g.lineTo(x - w * 0.42, y);
    g.stroke();
    g.fillStyle = '#b07f42';
    g.fillRect(x - w * 0.3, y - w * 1.34, w * 0.6, w * 0.5);
  },
  umbrella(g, x, y, w) {
    g.strokeStyle = '#e8e2d4'; g.lineWidth = w * 0.06;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * 0.14, y - w * 1.25); g.stroke();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#f4f1ea' : '#d64541';
      g.beginPath();
      g.moveTo(x + w * 0.14, y - w * 1.42);
      g.arc(x + w * 0.14, y - w * 1.18, w * 0.78, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      g.closePath(); g.fill();
    }
  },
  sign(g, x, y, w) {
    g.fillStyle = '#4a3620';
    g.fillRect(x - w * 0.05, y - w * 0.95, w * 0.1, w * 0.95);
    g.fillStyle = '#ffb347';
    roundRect(g, x - w * 0.55, y - w * 1.5, w * 1.1, w * 0.58, w * 0.1); g.fill();
    g.fillStyle = PALETTE.ink;
    g.font = `900 ${Math.max(8, w * 0.34)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText('GP', x, y - w * 1.08);
  },
  bannerPost(g, x, y, w) {
    g.fillStyle = '#2b2138';
    g.fillRect(x - w * 0.04, y - w * 1.9, w * 0.08, w * 1.9);
    g.fillStyle = '#e85d4f';
    g.beginPath();
    g.moveTo(x, y - w * 1.9); g.lineTo(x + w * 0.85, y - w * 1.68); g.lineTo(x, y - w * 1.42);
    g.closePath(); g.fill();
    g.fillStyle = '#ffd23f';
    g.beginPath(); g.arc(x + w * 0.3, y - w * 1.66, w * 0.11, 0, Math.PI * 2); g.fill();
  },
  farPeak(g, x, y, w) {
    g.fillStyle = 'rgba(74,35,88,.55)';
    g.beginPath();
    g.moveTo(x - w, y); g.lineTo(x - w * 0.25, y - w * 1.15);
    g.lineTo(x + w * 0.15, y - w * 0.8); g.lineTo(x + w, y);
    g.closePath(); g.fill();
  },
};

// Big set pieces: the grandstand (crowd dots, striped roof) and the
// checkered start/finish gantry the winner crosses first.
export function paintGrandstand(g, x, y, w) {
  const h = w * 0.78;
  g.fillStyle = '#3a2a4d';
  g.fillRect(x - w / 2, y - h, w, h);
  const crowd = ['#ffd23f', '#38bdf8', '#f472b6', '#f4f1ea', '#22c55e', '#ff7a1a'];
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < 24; i++) {
      g.fillStyle = crowd[(row * 7 + i * 3) % crowd.length];
      const dx = x - w / 2 + (i + 0.5) * w / 24;
      const dy = y - h * 0.14 - row * h * 0.11;
      g.beginPath(); g.arc(dx, dy, Math.max(1.2, w * 0.011), 0, Math.PI * 2); g.fill();
    }
  }
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#f4f1ea' : '#d64541';
    g.beginPath();
    g.moveTo(x - w / 2 + i * w / 8, y - h);
    g.lineTo(x - w / 2 + (i + 1) * w / 8, y - h);
    g.lineTo(x - w / 2 + (i + 0.5) * w / 8, y - h - w * 0.16);
    g.closePath(); g.fill();
  }
  g.fillStyle = PALETTE.paper;
  g.font = `900 ${Math.max(9, w * 0.085)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillText('CALDERA COAST', x, y - h * 0.88);
}

export function paintGantry(g, x1, x2, y, scale) {
  const postW = Math.max(4, 26 * scale);
  const topY = y - 330 * scale;
  g.fillStyle = '#241a33';
  g.fillRect(x1 - postW / 2, topY, postW, y - topY);
  g.fillRect(x2 - postW / 2, topY, postW, y - topY);
  // checkered banner across the road
  const bannerH = 74 * scale;
  const cols = 16, rows = 3;
  const cellW = (x2 - x1) / cols, cellH = bannerH / rows;
  for (let r = 0; r < rows; r++) {
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      g.fillStyle = (r + cIdx) % 2 ? '#191423' : '#f8fafc';
      g.fillRect(x1 + cIdx * cellW, topY + r * cellH, cellW + 1, cellH + 1);
    }
  }
  g.fillStyle = '#ff7a1a';
  g.fillRect(x1, topY + bannerH, x2 - x1, 30 * scale);
  g.fillStyle = '#fff7e8';
  g.font = `900 ${Math.max(10, 24 * scale)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.fillText('CALDERA COAST GP', (x1 + x2) / 2, topY + bannerH + 23 * scale);
}

// A floating item box: glowing cube with a bold question mark, bobbing
// and spinning so it reads as "pick me up" from half a lap away.
export function paintItemBox(g, x, y, w, time, seed) {
  const bob = Math.sin(time * 3.2 + seed * 2.1) * w * 0.14;
  const squash = 0.82 + Math.abs(Math.sin(time * 2.2 + seed)) * 0.18;
  const bw = w * squash, bh = w;
  const cy = y - bh * 0.72 + bob;
  const glow = g.createRadialGradient(x, cy, 2, x, cy, w * 1.15);
  glow.addColorStop(0, 'rgba(255,210,63,.55)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  g.fillStyle = glow;
  g.beginPath(); g.arc(x, cy, w * 1.15, 0, Math.PI * 2); g.fill();
  const grad = g.createLinearGradient(x - bw / 2, cy - bh / 2, x + bw / 2, cy + bh / 2);
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(0.55, '#ffb347');
  grad.addColorStop(1, '#ff7a1a');
  g.fillStyle = grad;
  roundRect(g, x - bw / 2, cy - bh / 2, bw, bh, w * 0.16); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = Math.max(2, w * 0.06);
  roundRect(g, x - bw / 2, cy - bh / 2, bw, bh, w * 0.16); g.stroke();
  g.fillStyle = '#7c2d12';
  g.font = `900 ${bh * 0.72}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('?', x, cy + bh * 0.04);
  g.textBaseline = 'alphabetic';
}

// The seeker shell: green, finned, angry-eyed, impossible to mistake.
export function paintSeekerShell(g, x, y, w, time) {
  const cy = y - w * 0.42 + Math.sin(time * 14) * w * 0.05;
  g.fillStyle = '#16a34a';
  g.beginPath(); g.ellipse(x, cy, w * 0.52, w * 0.4, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#bbf7d0';
  g.beginPath(); g.ellipse(x, cy + w * 0.14, w * 0.4, w * 0.24, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#15803d';
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + side * w * 0.34, cy - w * 0.2);
    g.lineTo(x + side * w * 0.72, cy - w * 0.52);
    g.lineTo(x + side * w * 0.6, cy + w * 0.05);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    g.beginPath(); g.arc(x + side * w * 0.18, cy - w * 0.14, w * 0.13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#191423';
    g.beginPath(); g.arc(x + side * w * 0.18, cy - w * 0.12, w * 0.06, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
  }
}

export function paintOilSlick(g, x, y, w) {
  const grad = g.createRadialGradient(x, y, 2, x, y, w * 0.62);
  grad.addColorStop(0, 'rgba(30,20,50,.92)');
  grad.addColorStop(0.7, 'rgba(50,30,80,.85)');
  grad.addColorStop(1, 'rgba(80,50,120,0)');
  g.fillStyle = grad;
  g.beginPath(); g.ellipse(x, y, w * 0.62, w * 0.2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(160,120,255,.5)';
  g.beginPath(); g.ellipse(x - w * 0.18, y - w * 0.04, w * 0.2, w * 0.05, -0.3, 0, Math.PI * 2); g.fill();
}
