// The Caldera Coast circuit: a segment road wrapped around a sunset
// volcano, down to a harbour hairpin and back along the beach.
// One clear job: build the track data every other system reads.

import { SEG_LEN, RUMBLE, makeRng } from './config.js';

const LENGTH = { none: 0, short: 26, medium: 48, long: 78 };
const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
const HILL = { none: 0, low: 14, medium: 34, high: 62 };

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.y;
}

function addSegment(segments, curve, y, zone) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    zone,
    p1: { y: lastY(segments), z: n * SEG_LEN },
    p2: { y, z: (n + 1) * SEG_LEN },
    sprites: [],        // roadside dressing: { kind, offset, scale }
    itemRow: false,     // a row of three floating item boxes
    shortcut: false,    // packed sand: off-road here does not slow you
    checkpoint: 0,      // 1..3 at quarter points, honest lap counting
    band: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segments, enter, hold, leave, curve, hill, zone) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN / 10;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter),
      startY + (endY - startY) * easeInOut(n / total), zone);
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve,
      startY + (endY - startY) * easeInOut((enter + n) / total), zone);
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave),
      startY + (endY - startY) * easeInOut((enter + hold + n) / total), zone);
  }
}
const easeInOut = (t) => t * t * (3 - 2 * t);
const straight = (s, len, zone) => addRoad(s, len, len, len, CURVE.none, HILL.none, zone);
const hill = (s, len, h, zone) => addRoad(s, len, len, len, CURVE.none, h, zone);
const curve = (s, len, c, h, zone) => addRoad(s, len, len, len, c, h, zone);
const sCurves = (s, zone) => {
  curve(s, LENGTH.short, -CURVE.easy, HILL.low, zone);
  curve(s, LENGTH.short, CURVE.medium, -HILL.low, zone);
  curve(s, LENGTH.short, CURVE.easy, HILL.none, zone);
  curve(s, LENGTH.short, -CURVE.medium, HILL.low, zone);
  curve(s, LENGTH.short, -CURVE.easy, -HILL.low, zone);
};

// The lap, in driving order. Named zones feed the HUD toast and give the
// outline (and the player) a course worth learning: a fast opening
// straight, palm S-curves, the caldera climb, a beach sand-cut shortcut,
// the harbour hairpin, and the long sunset sweep home.
export function buildCalderaCircuit() {
  const s = [];
  straight(s, LENGTH.long, 'EMBER STRAIGHT');            // start/finish straight
  curve(s, LENGTH.medium, CURVE.easy, HILL.low, 'PALM S-CURVES');
  sCurves(s, 'PALM S-CURVES');
  curve(s, LENGTH.long, CURVE.medium, HILL.high, 'CALDERA CLIMB');
  curve(s, LENGTH.medium, -CURVE.easy, HILL.medium, 'CALDERA CLIMB');
  hill(s, LENGTH.medium, -HILL.high, 'LAVA LOOKOUT');
  curve(s, LENGTH.long, -CURVE.hard, -HILL.medium, 'SAND CUT');
  curve(s, LENGTH.medium, CURVE.easy, HILL.none, 'SAND CUT');
  straight(s, LENGTH.medium, 'HARBOR HAIRPIN');
  curve(s, LENGTH.long, CURVE.hard, HILL.low, 'HARBOR HAIRPIN');
  sCurves(s, 'SUNSET SWEEP');
  curve(s, LENGTH.long, -CURVE.medium, -HILL.low, 'SUNSET SWEEP');
  hill(s, LENGTH.short, HILL.low, 'EMBER STRAIGHT');

  // Close the loop vertically: ease the last stretch back to start height
  // so the wrap from final segment to first is seamless.
  const drift = lastY(s);
  const fixFrom = Math.floor(s.length * 0.86);
  for (let i = fixFrom; i < s.length; i++) {
    const t = (i - fixFrom) / (s.length - fixFrom);
    s[i].p2.y -= drift * easeInOut(t);
    if (i + 1 < s.length) s[i + 1].p1.y = s[i].p2.y;
  }
  s[s.length - 1].p2.y = 0;

  dressRoadside(s);
  placeItemRows(s);
  markShortcutAndCheckpoints(s);
  return {
    segments: s,
    trackLength: s.length * SEG_LEN,
    minimapPath: buildMinimapPath(s),
  };
}

function dressRoadside(segments) {
  const rng = makeRng(20261222);
  const kindsByZone = {
    'EMBER STRAIGHT': ['grandstand', 'palm', 'bannerPost', 'lamp'],
    'PALM S-CURVES': ['palm', 'palm', 'rock', 'bush'],
    'CALDERA CLIMB': ['rock', 'pine', 'rock', 'bush'],
    'LAVA LOOKOUT': ['rock', 'pine', 'bush', 'lamp'],
    'SAND CUT': ['palm', 'umbrella', 'rock', 'palm'],
    'HARBOR HAIRPIN': ['lamp', 'crate', 'palm', 'sign'],
    'SUNSET SWEEP': ['palm', 'bush', 'lamp', 'rock'],
  };
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const kinds = kindsByZone[seg.zone] || ['palm'];
    if (i % 4 === 0) {
      seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)],
        offset: -(1.7 + rng() * 2.4), scale: 0.8 + rng() * 0.7 });
    }
    if (i % 4 === 2) {
      seg.sprites.push({ kind: kinds[Math.floor(rng() * kinds.length)],
        offset: 1.7 + rng() * 2.4, scale: 0.8 + rng() * 0.7 });
    }
    if (i % 37 === 0) { // distant volcano-side silhouettes for parallax depth
      seg.sprites.push({ kind: 'farPeak', offset: (rng() < 0.5 ? -1 : 1) * (7 + rng() * 5),
        scale: 2.2 + rng() * 1.6 });
    }
  }
  // The start gantry and grandstands frame the grid and the finish.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, scale: 1 });
  for (const i of [12, 24, 36]) {
    segments[i].sprites.push({ kind: 'grandstand', offset: -4.3, scale: 1.35 });
    segments[i].sprites.push({ kind: 'grandstand', offset: 4.3, scale: 1.35 });
  }
}

function placeItemRows(segments) {
  // Six rows a lap: after the grid, mid S-curves, on the climb, before the
  // sand cut, into the hairpin, and on the sweep home. Comeback fuel is
  // never more than ~15 seconds away.
  const at = [0.055, 0.21, 0.38, 0.52, 0.68, 0.86];
  for (const f of at) {
    const i = Math.floor(segments.length * f);
    segments[i].itemRow = true;
    segments[i].itemOffsets = [-0.58, 0, 0.58];
  }
}

function markShortcutAndCheckpoints(segments) {
  // The SAND CUT: packed beach sand on the outside of the hard left.
  // Cutting across it straightens the corner — find it by trying.
  for (const seg of segments) {
    if (seg.zone === 'SAND CUT') seg.shortcut = true;
  }
  const n = segments.length;
  segments[Math.floor(n * 0.25)].checkpoint = 1;
  segments[Math.floor(n * 0.5)].checkpoint = 2;
  segments[Math.floor(n * 0.75)].checkpoint = 3;
}

// Integrate heading from segment curves to get a top-down course outline
// for the minimap. Normalised into a 0..1 box, y flipped for screen space.
function buildMinimapPath(segments) {
  let heading = -Math.PI / 2, x = 0, y = 0;
  const pts = [];
  for (const seg of segments) {
    heading += seg.curve * 0.0068;
    x += Math.cos(heading);
    y += Math.sin(heading);
    pts.push({ x, y });
  }
  // Close the loop smoothly by blending the end back to the start.
  const dx = pts[0].x - pts[pts.length - 1].x;
  const dy = pts[0].y - pts[pts.length - 1].y;
  pts.forEach((p, i) => {
    const t = i / pts.length;
    p.x += dx * t; p.y += dy * t;
  });
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  return pts.map((p) => ({
    x: 0.5 + (p.x - (minX + maxX) / 2) / span,
    y: 0.5 + (p.y - (minY + maxY) / 2) / span,
  }));
}

export function findSegment(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}
export function segmentPercent(z) {
  return (z % SEG_LEN) / SEG_LEN;
}
