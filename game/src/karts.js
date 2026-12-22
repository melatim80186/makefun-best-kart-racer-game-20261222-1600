// Kart state and driving physics: throttle, steering, the drift-charge
// boost, spins, bumps and off-road slowdown.
// One clear job: how a kart moves. Items and AI live elsewhere.

import {
  MAX_SPEED, ACCEL, BRAKE, DECEL, OFFROAD_LIMIT, CENTRIFUGAL,
  DRIFT_TIERS, clamp,
} from './config.js';
import { findSegment } from './track.js';

export function createKart(racer, gridSlot) {
  return {
    racer,
    name: racer.name,
    isPlayer: gridSlot === 7,
    gridSlot,
    x: 0,                 // lateral offset, in road half-widths (-1..1 on road)
    z: 0,                 // distance along this lap's track, world units
    total: 0,             // distance across the whole race (position key)
    speed: 0,
    steerVisual: 0,       // smoothed steering for the sprite lean
    drift: null,          // { dir, charge, tier } while drifting
    boostTime: 0,
    boostPower: 1,
    spinTime: 0,          // >0 while spinning out from a hit
    shieldTime: 0,        // bubble shield remaining
    item: null,           // held item key, or null
    rouletteTime: 0,      // item roulette spinning after a pickup
    lap: 1,
    checkpoints: 0,       // quarter checkpoints passed this lap
    finished: false,
    finishTime: 0,
    bestLap: Infinity,
    lapStart: 0,
    offroad: false,
    bounce: 0,            // suspension bounce phase for rendering
    skill: 0.9,           // AI pace factor, set by the race builder
    aggression: 0.5,      // AI item/drift appetite
    itemCooldown: 0,
    wobbleSeed: gridSlot * 1.618,
  };
}

export function topSpeedOf(kart) {
  let top = MAX_SPEED * (kart.isPlayer ? 1 : kart.skill);
  if (kart.boostTime > 0) top *= kart.boostPower;
  if (kart.offroad) top = Math.min(top, OFFROAD_LIMIT);
  if (kart.spinTime > 0) top = Math.min(top, MAX_SPEED * 0.16);
  return top;
}

// Advance one kart by dt under a control input:
// { steer: -1..1, throttle: bool, brake: bool, drift: bool }
// Returns event tags the race layer turns into sound/particles.
export function stepKartPhysics(kart, input, dt, track) {
  const events = [];
  const seg = findSegment(track, kart.z);
  const speedPct = kart.speed / MAX_SPEED;
  kart.offroad = Math.abs(kart.x) > 1.04 && !seg.shortcut;
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);
  if (kart.rouletteTime > 0) kart.rouletteTime -= dt;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.speed = Math.max(0, kart.speed + BRAKE * 0.55 * dt);
    kart.drift = null;
  } else {
    updateDrift(kart, input, dt, seg, events);
    const top = topSpeedOf(kart);
    if (input.throttle) kart.speed += ACCEL * dt * (kart.boostTime > 0 ? 1.7 : 1);
    else kart.speed += DECEL * dt;
    if (input.brake) kart.speed += BRAKE * dt;
    kart.speed = clamp(kart.speed, -MAX_SPEED * 0.18, Math.max(top, kart.speed - ACCEL * 2.2 * dt));
    if (kart.speed > top) kart.speed = Math.max(top, kart.speed - ACCEL * 1.6 * dt);

    // Steering: sharper at speed, planted while drifting, lazy when slow.
    const steerRate = (1.02 + speedPct * 0.82) * (kart.drift ? 1.45 : 1);
    const grip = kart.drift ? 0.55 : 1;
    kart.x += input.steer * steerRate * grip * dt * Math.min(1, Math.abs(kart.speed) / (MAX_SPEED * 0.22));
    // Centrifugal push: curves throw the kart outward unless you drift.
    kart.x -= seg.curve * CENTRIFUGAL * speedPct * dt * (kart.drift ? 0.35 : 1);
    kart.x = clamp(kart.x, -2.6, 2.6);
  }
  kart.steerVisual += ((input.steer || 0) - kart.steerVisual) * Math.min(1, dt * 9);
  kart.bounce += dt * (4 + speedPct * 14);

  const dz = kart.speed * dt;
  kart.z += dz;
  kart.total += dz;
  if (kart.z >= track.trackLength) kart.z -= track.trackLength;
  if (kart.z < 0) kart.z += track.trackLength;
  return events;
}

// The drift decision: hold drift while steering at speed and the kart
// slides, charging spark tiers (blue, violet, gold). Release to cash the
// charge as boost. Charge faster the harder the corner — risk is the
// price of the gold tier, and a bump or spin throws the charge away.
function updateDrift(kart, input, dt, seg, events) {
  const fastEnough = kart.speed > MAX_SPEED * 0.42;
  if (!kart.drift && input.drift && Math.abs(input.steer) > 0.25 && fastEnough) {
    kart.drift = { dir: Math.sign(input.steer), charge: 0, tier: -1 };
    events.push('driftStart');
  }
  if (!kart.drift) return;
  if (!input.drift || kart.speed < MAX_SPEED * 0.3) {
    releaseDrift(kart, events);
    return;
  }
  const cornerLoad = 1 + Math.abs(seg.curve) * 0.16;
  kart.drift.charge += dt * cornerLoad;
  let tier = -1;
  DRIFT_TIERS.forEach((t, i) => { if (kart.drift.charge >= t.charge) tier = i; });
  if (tier > kart.drift.tier) {
    kart.drift.tier = tier;
    events.push('driftTier');
  }
}

function releaseDrift(kart, events) {
  const tier = kart.drift.tier;
  kart.drift = null;
  if (tier >= 0) {
    const t = DRIFT_TIERS[tier];
    kart.boostTime = Math.max(kart.boostTime, t.boostTime);
    kart.boostPower = Math.max(kart.boostPower, t.boostPower);
    events.push('driftBoost');
  } else {
    events.push('driftFizzle');
  }
}

export function applyBoost(kart, time, power) {
  kart.boostTime = Math.max(kart.boostTime, time);
  kart.boostPower = Math.max(kart.boostPower, power);
}

// A hit spins the kart exactly once — unless the bubble shield eats it.
export function hitKart(kart, events) {
  if (kart.finished) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    events.push('shieldPop');
    return false;
  }
  if (kart.spinTime > 0) return false;
  kart.spinTime = 1.15;
  kart.drift = null;
  kart.boostTime = 0;
  events.push('spinOut');
  return true;
}

// Kart-to-kart contact: the faster kart shoves, both scrub speed, and a
// drifting kart loses its charge — position is defended with elbows.
export function bumpKarts(a, b, events) {
  const push = a.x < b.x ? -1 : 1;
  a.x += push * 0.06;
  b.x -= push * 0.06;
  const scrub = 0.86;
  if (a.speed > b.speed) { a.speed *= scrub; b.speed *= 1.02; }
  else { b.speed *= scrub; a.speed *= 1.02; }
  for (const k of [a, b]) {
    if (k.drift && k.drift.tier < 0) k.drift = null;
  }
  events.push('bump');
}
