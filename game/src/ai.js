// Rival drivers: racing lines, corner drifting, item timing and mild
// rubber-banding so the pack stays a pack without feeling rigged.
// One clear job: turn race state into a control input per AI kart.

import { MAX_SPEED, clamp } from './config.js';
import { findSegment } from './track.js';
import { lapDelta } from './items.js';

// Look ahead down the road: the line bends against the coming curve,
// each driver has a personal wobble, and nobody drives through a rival.
export function aiInput(kart, race, dt) {
  const track = race.track;
  const here = findSegment(track, kart.z);
  const aheadSeg = findSegment(track, kart.z + 2600);
  const lineX = clamp(-aheadSeg.curve * 0.16, -0.72, 0.72);
  const wobble = Math.sin(race.time * 0.35 + kart.wobbleSeed * 7) * 0.22;
  let targetX = lineX + wobble;

  for (const other of race.karts) {
    if (other === kart) continue;
    const dz = lapDelta(kart.z, other.z, track.trackLength)
      + (other.total - kart.total > track.trackLength / 2 ? 0 : 0);
    const gap = other.total - kart.total;
    if (gap > 0 && gap < 1500 && Math.abs(other.x - kart.x) < 0.5) {
      targetX = clamp(other.x + (kart.x <= other.x ? -0.62 : 0.62), -0.9, 0.9);
    }
    void dz;
  }

  const steer = clamp((targetX - kart.x) * 2.4, -1, 1);
  const corner = Math.abs(here.curve);
  const wantDrift = corner >= 3.4 && kart.speed > MAX_SPEED * 0.55
    && Math.abs(steer) > 0.3 && kart.aggression > 0.35;
  const brakeForHairpin = corner >= 5.6 && kart.speed > MAX_SPEED * 0.86 && !kart.drift;

  return {
    steer,
    throttle: !brakeForHairpin,
    brake: brakeForHairpin,
    drift: wantDrift || (kart.drift && kart.drift.charge < 0.7 + kart.aggression),
  };
}

// Rubber-banding, kept honest: a rival far behind the player finds a
// little pace, a rival far ahead cruises a touch. Capped at ±6% so a
// clean lap still beats a messy one.
export function rubberBandSkill(kart, player) {
  const gap = player.total - kart.total; // positive: rival is behind
  const adjust = clamp(gap / 26000, -0.06, 0.06);
  return kart.baseSkill + adjust;
}

// When does a rival spend its item? Pepper on straights, bubble when a
// shell could be coming, oil with a kart on its tail, seeker at once.
export function aiWantsItem(kart, race) {
  if (!kart.item || kart.rouletteTime > 0 || kart.itemCooldown > 0) return false;
  const seg = findSegment(race.track, kart.z);
  const tailgated = race.karts.some((o) => o !== kart
    && kart.total - o.total > 0 && kart.total - o.total < 2600);
  switch (kart.item) {
    case 'pepper': return Math.abs(seg.curve) < 2.4 && kart.speed > MAX_SPEED * 0.5;
    case 'bubble': return tailgated || kart.position <= 2;
    case 'oil': return tailgated;
    case 'seeker': return kart.position > 1;
    default: return false;
  }
}
