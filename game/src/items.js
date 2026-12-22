// Items: floating boxes, the position-weighted roulette, and the four
// tools — ember-pepper boost, bubble shield, oil slick, seeker shell.
// One clear job: everything that is picked up, held, fired or slipped on.

import { ITEMS, itemWeightsForPosition, MAX_SPEED, SEG_LEN, clamp } from './config.js';
import { findSegment } from './track.js';
import { applyBoost, hitKart } from './karts.js';

export function createItemState(track) {
  const rows = new Map(); // segment index -> { taken: Set, respawnAt }
  track.segments.forEach((seg) => {
    if (seg.itemRow) rows.set(seg.index, { taken: new Set(), respawnAt: 0 });
  });
  return { rows, slicks: [], shells: [] };
}

export function drawItem(position, rng) {
  const weights = itemWeightsForPosition(position);
  let total = 0;
  for (const k of Object.keys(weights)) total += weights[k];
  let roll = rng() * total;
  for (const [key, w] of Object.entries(weights)) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return 'pepper';
}

// Called every step for every kart. Driving through a live box while
// empty-handed starts the roulette; the item lands a beat later.
export function checkItemPickup(state, kart, track, position, rng, now, events) {
  if (kart.item || kart.rouletteTime > 0 || kart.finished) return;
  const seg = findSegment(track, kart.z);
  if (!seg.itemRow) return;
  const row = state.rows.get(seg.index);
  if (!row || now < row.respawnAt) return;
  seg.itemOffsets.forEach((offset, i) => {
    if (row.taken.has(i)) return;
    if (Math.abs(kart.x - offset) < 0.34 && Math.abs(kart.speed) > MAX_SPEED * 0.1) {
      row.taken.add(i);
      kart.rouletteTime = 0.85;
      kart.pendingItem = drawItem(position, rng);
      events.push({ type: 'pickup', kart });
      if (row.taken.size >= seg.itemOffsets.length) {
        row.taken.clear();
        row.respawnAt = now + 9; // the row refills for the next lap fight
      }
    }
  });
}

export function settleRoulette(kart, events) {
  if (kart.rouletteTime <= 0 && kart.pendingItem) {
    kart.item = kart.pendingItem;
    kart.pendingItem = null;
    events.push({ type: 'itemReady', kart, item: kart.item });
  }
}

// Fire the held item. The seeker shell hunts the kart directly ahead in
// the standings — readable, dodgeable by shield, and the great equaliser.
export function useItem(state, kart, standings, events) {
  if (!kart.item || kart.rouletteTime > 0 || kart.spinTime > 0) return false;
  const item = kart.item;
  kart.item = null;
  events.push({ type: 'itemUsed', kart, item });
  if (item === 'pepper') {
    applyBoost(kart, 1.7, 1.42);
  } else if (item === 'bubble') {
    kart.shieldTime = 9;
  } else if (item === 'oil') {
    state.slicks.push({
      z: wrapZ(kart.z - SEG_LEN * 1.6), x: kart.x,
      owner: kart, bornAt: performance.now() / 1000, life: 22,
    });
  } else if (item === 'seeker') {
    const ahead = kartAheadOf(kart, standings);
    state.shells.push({
      z: kart.z + SEG_LEN, x: kart.x, owner: kart,
      target: ahead, speed: MAX_SPEED * 1.28, life: 7,
    });
  }
  return true;
}

function kartAheadOf(kart, standings) {
  const i = standings.indexOf(kart);
  return i > 0 ? standings[i - 1] : null;
}

function wrapZ(z) { return z; } // z wraps at render/physics; hazards compare by delta

// Signed shortest distance from a to b along the lap, in world units.
export function lapDelta(a, b, trackLength) {
  let d = (b - a) % trackLength;
  if (d > trackLength / 2) d -= trackLength;
  if (d < -trackLength / 2) d += trackLength;
  return d;
}

// Advance slicks and shells; resolve hits against every kart.
export function stepHazards(state, karts, track, dt, events) {
  for (const slick of state.slicks) slick.life -= dt;
  state.slicks = state.slicks.filter((s) => s.life > 0);
  for (const kart of karts) {
    if (kart.finished || kart.spinTime > 0) continue;
    for (const slick of state.slicks) {
      if (slick.owner === kart && slick.life > 20.5) continue; // grace for the dropper
      const dz = lapDelta(slick.z, kart.z, track.trackLength);
      if (Math.abs(dz) < SEG_LEN * 0.8 && Math.abs(kart.x - slick.x) < 0.34
          && Math.abs(kart.speed) > MAX_SPEED * 0.15) {
        const hitEvents = [];
        if (hitKart(kart, hitEvents)) events.push({ type: 'slickHit', kart });
        events.push(...hitEvents.map((type) => ({ type, kart })));
        slick.life = 0;
      }
    }
  }
  for (const shell of state.shells) {
    shell.life -= dt;
    shell.z += shell.speed * dt;
    if (shell.z >= track.trackLength) shell.z -= track.trackLength;
    if (shell.target && !shell.target.finished) {
      shell.x += clamp(shell.target.x - shell.x, -dt * 2.4, dt * 2.4);
      const dz = lapDelta(shell.z, shell.target.z, track.trackLength);
      if (Math.abs(dz) < SEG_LEN * 1.1 && Math.abs(shell.x - shell.target.x) < 0.42) {
        const hitEvents = [];
        if (hitKart(shell.target, hitEvents)) events.push({ type: 'shellHit', kart: shell.target });
        events.push(...hitEvents.map((type) => ({ type, kart: shell.target })));
        shell.life = 0;
      }
    } else {
      // No target (fired from the lead): it races on and fizzles out.
      shell.x *= 0.995;
    }
  }
  state.shells = state.shells.filter((s) => s.life > 0);
}

export { ITEMS };
