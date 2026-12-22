// Caldera Coast GP — race orchestration: menu, countdown, the 3-lap
// race against seven rivals, finish and podium. Wires track, karts,
// items, AI, renderer, HUD, input and audio into one game loop.
// One clear job: the state machine and the rules of the race.

import {
  RACERS, TOTAL_LAPS, MAX_SPEED, SEG_LEN, DRIFT_TIERS, ITEMS,
  makeRng, clamp, ordinal,
} from './config.js';
import { buildCalderaCircuit, findSegment } from './track.js';
import { createKart, stepKartPhysics, bumpKarts } from './karts.js';
import { createItemState, checkItemPickup, settleRoulette, useItem, stepHazards } from './items.js';
import { aiInput, aiWantsItem, rubberBandSkill } from './ai.js';
import { renderRace, advanceParallax } from './render.js';
import {
  drawRaceHud, drawCountdown, drawMenu, drawPause, drawResults,
  MENU_BUTTONS, RESULTS_BUTTONS, inRect,
} from './hud.js';
import { Input } from './input.js';
import { KartAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new KartAudio();
const rng = makeRng(987654321);

export function createRace() {
  const track = buildCalderaCircuit();
  const karts = RACERS.map((racer, i) => {
    const kart = createKart(racer, i === 0 ? 7 : i - 1);
    kart.baseSkill = 0.9 + (i % 5) * 0.018;
    kart.skill = kart.baseSkill;
    kart.aggression = 0.4 + ((i * 37) % 10) / 16;
    return kart;
  });
  // karts[0] is the player; rivals keep RACERS order for shot staging.
  const race = {
    track,
    karts,
    player: karts[0],
    items: createItemState(track),
    standings: [...karts],
    state: 'menu', // menu | countdown | racing | paused | results
    time: 0,
    countdown: 0,
    banner: '',
    bannerUntil: -1,
    bannerColor: '#ffd23f',
    wrongWay: false,
    reverseTime: 0,
    showHowto: false,
    muted: false,
    zone: '',
    finishOrder: [],
  };
  placeGrid(race);
  refreshStandings(race);
  return race;
}

// Grid: two columns behind the line, player last — the comeback starts
// at lights-out. Slots are staggered so all eight karts read in frame.
export function placeGrid(race) {
  const order = [race.karts[1], race.karts[2], race.karts[3], race.karts[4],
    race.karts[5], race.karts[6], race.karts[7], race.player];
  order.forEach((kart, slot) => {
    const row = Math.floor(slot / 2);
    // The player starts a full row behind the last rival pair, so the
    // whole grid is in frame and 8th place is honestly earned back.
    const back = kart.isPlayer ? 1500 : 0;
    kart.z = race.track.trackLength - 1400 - row * 1000 - back;
    kart.x = kart.isPlayer ? 0 : (slot % 2 === 0 ? -0.42 : 0.42);
    kart.total = -1400 - row * 1000 - back - (slot % 2) * 10;
    kart.speed = 0;
    kart.lap = 1;
    kart.checkpoints = 0;
    kart.item = null;
    kart.pendingItem = null;
    kart.drift = null;
    kart.boostTime = 0;
    kart.spinTime = 0;
    kart.shieldTime = 0;
    kart.finished = false;
    kart.finishTime = 0;
    kart.bestLap = Infinity;
    kart.lapStart = 0;
  });
  race.items = createItemState(race.track);
  race.finishOrder = [];
  race.time = 0;
  race.banner = '';
  refreshStandings(race);
}

export function refreshStandings(race) {
  race.standings = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  race.standings.forEach((kart, i) => { kart.position = i + 1; });
}

// Screen-space particles: drift sparks, boost embers, dust, confetti.
const particles = [];
function spawnParticle(p) {
  if (particles.length < 700) particles.push({ maxLife: p.life, ...p });
}
function driftSparks(kart) {
  const tier = kart.drift ? kart.drift.tier : -1;
  const color = tier >= 0 ? DRIFT_TIERS[tier].color : '#cbd5e1';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      spawnParticle({
        x: 640 + side * 148 + (kart.drift ? kart.drift.dir * 30 : 0),
        y: 700, vx: side * (90 + rng() * 220), vy: -(70 + rng() * 190),
        life: 0.36 + rng() * 0.3, size: 4.5 + rng() * 4.5, color, grav: 340,
      });
    }
  }
}
function dustPuffs(kart) {
  for (let i = 0; i < 2; i++) {
    spawnParticle({
      x: 640 + (rng() - 0.5) * 240, y: 700,
      vx: (rng() - 0.5) * 90, vy: -(30 + rng() * 70),
      life: 0.5 + rng() * 0.4, size: 7 + rng() * 9,
      color: 'rgba(232,176,106,.8)', grav: -40,
    });
  }
}
function confetti(count) {
  const colors = ['#ffd23f', '#ff7a1a', '#38bdf8', '#f472b6', '#22c55e', '#f4f1ea'];
  for (let i = 0; i < count; i++) {
    spawnParticle({
      x: rng() * 1280, y: -30 - rng() * 320,
      vx: (rng() - 0.5) * 70, vy: 90 + rng() * 150,
      life: 2.6 + rng() * 1.6, size: 8 + rng() * 8,
      color: colors[i % colors.length], grav: 26, rect: true, rot: rng() * 6.28,
    });
  }
}
function stepParticles(dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
    if (p.rot !== undefined) p.rot += dt * 5;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
}

function showBanner(race, text, color = '#ffd23f', seconds = 2.2) {
  race.banner = text;
  race.bannerColor = color;
  race.bannerUntil = race.time + seconds;
}

function handleEvents(race, events) {
  for (const ev of events) {
    const type = typeof ev === 'string' ? ev : ev.type;
    const kart = typeof ev === 'string' ? race.player : ev.kart;
    const mine = kart === race.player;
    if (type === 'driftTier' && mine) audio.cue('driftTier');
    if (type === 'driftBoost' && mine) audio.cue('boost');
    if (type === 'bump' && mine) audio.cue('bump');
    if (type === 'spinOut' && mine) { audio.cue('spinOut'); showBanner(race, 'SPUN OUT!', '#ff8a7a', 1.4); }
    if (type === 'shieldPop' && mine) { audio.cue('shieldPop'); showBanner(race, 'SHIELD SAVED YOU!', '#7dd3fc', 1.6); }
    if (type === 'pickup' && mine) audio.cue('pickup');
    if (type === 'itemReady' && mine) {
      audio.cue('itemReady');
      showBanner(race, ITEMS[ev.item].label + '!', ITEMS[ev.item].color, 1.5);
    }
    if (type === 'itemUsed') {
      if (ev.item === 'pepper' && mine) audio.cue('boost');
      if (ev.item === 'seeker') audio.cue('shellFire');
      if (ev.item === 'oil' && mine) audio.cue('oilDrop');
      if (mine) showBanner(race, ITEMS[ev.item].blurb, ITEMS[ev.item].color, 1.3);
    }
    if (type === 'shellHit' && mine) showBanner(race, 'SEEKER SHELL HIT!', '#ff8a7a', 1.6);
    if (type === 'slickHit' && mine) showBanner(race, 'OIL SLICK!', '#c4b5fd', 1.6);
  }
}

// One simulation step of the race: inputs, physics, items, contact,
// laps, checkpoints, finish. dt is fixed-stepped by the loop.
function stepRace(race, playerInput, dt) {
  race.time += dt;
  const events = [];
  for (const kart of race.karts) {
    let input;
    if (kart.isPlayer) {
      input = playerInput;
      if (input.useItem && !race.itemLatch) {
        useItem(race.items, kart, race.standings, events);
      }
      race.itemLatch = input.useItem;
    } else {
      kart.skill = rubberBandSkill(kart, race.player);
      input = aiInput(kart, race, dt);
      if (aiWantsItem(kart, race)) {
        useItem(race.items, kart, race.standings, events);
        kart.itemCooldown = 2.5;
      }
    }
    if (kart.finished) input = { steer: input.steer, throttle: true, brake: false, drift: false };
    events.push(...stepKartPhysics(kart, input, dt, race.track)
      .map((type) => ({ type, kart })));
    settleRoulette(kart, events);
    checkItemPickup(race.items, kart, race.track, kart.position || 8, rng, race.time, events);
    trackLapProgress(race, kart, events);
  }
  // kart-to-kart contact
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      if (Math.abs(a.total - b.total) < 340 && Math.abs(a.x - b.x) < 0.44) {
        const bumpEvents = [];
        bumpKarts(a, b, bumpEvents);
        events.push(...bumpEvents.map((type) => ({ type, kart: a.isPlayer ? a : b })));
      }
    }
  }
  stepHazards(race.items, race.karts, race.track, dt, events);
  refreshStandings(race);
  handleEvents(race, events);

  const player = race.player;
  if (player.drift) driftSparks(player);
  if (player.offroad && player.speed > 3000) dustPuffs(player);
  const seg = findSegment(race.track, player.z);
  if (seg.zone !== race.zone && race.state === 'racing') {
    race.zone = seg.zone;
    if (seg.zone === 'SAND CUT') showBanner(race, 'SAND CUT — SHORTCUT!', '#ffd9a8', 1.8);
  }
  race.wrongWay = player.speed < -900;
  advanceParallax(seg.curve, clamp(player.speed / MAX_SPEED, 0, 1.2), dt);
  audio.updateEngine(clamp(Math.abs(player.speed) / MAX_SPEED, 0, 1.25),
    !!player.drift, player.boostTime > 0);
}

function trackLapProgress(race, kart, events) {
  const seg = findSegment(race.track, kart.z);
  if (seg.checkpoint > kart.checkpoints) kart.checkpoints = seg.checkpoint;
  const lapFromTotal = Math.floor(kart.total / race.track.trackLength) + 1;
  if (lapFromTotal > kart.lap && kart.total > 0) {
    if (kart.checkpoints >= 3 || kart.lap === 1) {
      const lapTime = race.time - kart.lapStart;
      if (kart.lap >= 1 && lapTime > 5) kart.bestLap = Math.min(kart.bestLap, lapTime);
      kart.lapStart = race.time;
      kart.checkpoints = 0;
      kart.lap = lapFromTotal;
      if (kart.isPlayer && !kart.finished) {
        if (kart.lap === TOTAL_LAPS) { showBanner(race, 'FINAL LAP!', '#ffd23f', 2.4); audio.cue('finalLap'); }
        else if (kart.lap <= TOTAL_LAPS) { showBanner(race, `LAP ${kart.lap}/${TOTAL_LAPS}`, '#fff7e8', 1.8); audio.cue('lap'); }
      }
    }
  }
  if (!kart.finished && kart.total >= TOTAL_LAPS * race.track.trackLength) {
    kart.finished = true;
    kart.finishTime = race.time;
    race.finishOrder.push(kart);
    if (kart.isPlayer) {
      refreshStandings(race);
      if (!race.shotMode) {
        race.state = 'results';
        audio.cue('fanfare');
        if (kart.position <= 3) confetti(240);
        statusEl.textContent = `Finished ${ordinal(kart.position)} of 8`;
      }
    } else if (race.player.finished === false && race.finishOrder.length === 1) {
      showBanner(race, `${kart.name} FINISHED — KEEP PUSHING!`, '#ffb347', 2.2);
    }
  }
  void events;
}

const race = createRace();
let shotInput = null;
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
if (shotName) {
  race.shotMode = true;
  const staged = stageShot(race, shotName, {
    placeGrid, refreshStandings, confetti,
  });
  shotInput = staged.input;
  if (shotName === 'cover') {
    for (let i = 0; i < 26; i++) driftSparks(race.player);
  }
} else {
  // Menu backdrop: the player kart cruises the circuit on autopilot.
  race.state = 'menu';
  race.player.z = race.track.trackLength * 0.3;
  race.player.total = race.player.z;
  race.player.speed = MAX_SPEED * 0.72;
  race.karts.slice(1).forEach((kart, i) => {
    kart.z = race.player.z + 1800 + i * 2600;
    kart.total = kart.z;
    kart.x = (i % 2 ? 0.45 : -0.45);
    kart.speed = MAX_SPEED * 0.72;
  });
  refreshStandings(race);
}

function startCountdown() {
  placeGrid(race);
  race.state = 'countdown';
  race.countdown = 3.6;
  race.lastCount = 4;
  statusEl.textContent = 'Race starting';
}

const input = new Input(canvas, {
  onAnyGesture: () => audio.unlock(),
  onPause: () => {
    if (race.state === 'racing') race.state = 'paused';
    else if (race.state === 'paused') race.state = 'racing';
  },
  onMute: () => { race.muted = audio.toggleMute(); },
  onConfirm: () => {
    if (race.state === 'menu') startCountdown();
    else if (race.state === 'results' || race.state === 'paused') startCountdown();
  },
});

function handleClicks() {
  if (!input.consumeClick()) return;
  audio.cue('click');
  if (race.state === 'menu') {
    if (race.showHowto) race.showHowto = false;
    else if (inRect(input.mouse, MENU_BUTTONS.start)) startCountdown();
    else if (inRect(input.mouse, MENU_BUTTONS.howto)) race.showHowto = true;
  } else if (race.state === 'results') {
    if (inRect(input.mouse, RESULTS_BUTTONS.again)) startCountdown();
  }
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  handleClicks();

  if (race.state === 'countdown') {
    race.countdown -= dt;
    const count = Math.ceil(race.countdown - 0.6);
    if (count !== race.lastCount && count >= 0) {
      race.lastCount = count;
      audio.cue(count === 0 ? 'countGo' : 'countBeep');
    }
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.time = 0;
      race.karts.forEach((k) => { k.lapStart = 0; });
      showBanner(race, 'GO!', '#7ee2a0', 1.2);
    }
  }

  const simScale = race.shotMode ? 0.22 : 1;
  if (race.state === 'racing' || race.state === 'menu') {
    accumulator += dt * simScale;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      let playerInput;
      if (shotInput) playerInput = shotInput;
      else if (race.state === 'menu') playerInput = aiInput(race.player, race, STEP);
      else playerInput = input.read();
      if (race.state === 'menu') {
        // gentle cruise: no items, no finish, just the circuit rolling by
        const events = [];
        for (const kart of race.karts) {
          const inp = kart.isPlayer ? playerInput : aiInput(kart, race, STEP);
          stepKartPhysics(kart, inp, STEP, race.track);
          kart.speed = Math.max(kart.speed, MAX_SPEED * 0.66);
        }
        void events;
        const seg = findSegment(race.track, race.player.z);
        advanceParallax(seg.curve, 0.7, STEP);
      } else {
        stepRace(race, playerInput, STEP);
      }
    }
  }
  stepParticles(dt);

  renderRace(ctx, race, particles, time);
  if (race.state === 'menu') drawMenu(ctx, race, input.mouse, time, race.showHowto);
  else if (race.state === 'countdown') { drawRaceHud(ctx, race, time); drawCountdown(ctx, race); }
  else if (race.state === 'racing' || race.shotMode) drawRaceHud(ctx, race, time);
  else if (race.state === 'paused') { drawRaceHud(ctx, race, time); drawPause(ctx, race.muted); }
  else if (race.state === 'results') drawResults(ctx, race, input.mouse, time);
}
requestAnimationFrame(frame);

// Small debug surface for automated play-tests: read state, start a race,
// hand the player an item. Not used by normal play.
window.__caldera = {
  race,
  start: () => startCountdown(),
  giveItem: (key) => { race.player.item = key; },
  snapshot: () => ({
    state: race.state,
    time: race.time,
    position: race.player.position,
    lap: race.player.lap,
    speed: Math.round(race.player.speed),
    item: race.player.item,
    drifting: !!race.player.drift,
    boost: race.player.boostTime > 0,
    shield: race.player.shieldTime > 0,
    finished: race.player.finished,
    standings: race.standings.map((k) => k.name),
  }),
};
