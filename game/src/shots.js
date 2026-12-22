// Deterministic screenshot scenes: ?shot=cover|grid|item|finish stages
// the real race mid-action so the dossier screenshots are honest renders
// of the game at its best, composed to read at contact-sheet size.
// One clear job: place the karts, set the HUD story, script the player.

import { SEG_LEN, MAX_SPEED } from './config.js';

function setKart(kart, race, z, x, total, speed) {
  kart.z = ((z % race.track.trackLength) + race.track.trackLength) % race.track.trackLength;
  kart.x = x;
  kart.total = total;
  kart.speed = speed;
  kart.lap = Math.min(3, Math.floor(total / race.track.trackLength) + 1);
  kart.checkpoints = 3;
}

function itemRowZ(race, fraction) {
  const seg = race.track.segments.find((s) => s.itemRow
    && s.index > race.track.segments.length * (fraction - 0.05));
  return seg ? seg.p1.z : race.track.trackLength * fraction;
}

// Returns { input } — the scripted player input held during the shot.
export function stageShot(race, name, helpers) {
  const L = race.track.trackLength;
  const [player, marina, bruno, pippa, kofi, yuki, diego, sable] = race.karts;
  race.state = 'racing';
  race.time = 74.6;

  if (name === 'grid') {
    race.state = 'countdown';
    race.countdown = 2.2; // two red lights lit
    race.time = 0;
    helpers.placeGrid(race);
    return { input: { steer: 0, throttle: true, brake: false, drift: false } };
  }

  if (name === 'cover') {
    // Mid-drift on the caldera climb, LAP 2/3, running 3rd, item row
    // ahead, rivals alongside, volcano over the shoulder.
    const rowZ = itemRowZ(race, 0.38);
    const pz = rowZ - SEG_LEN * 42;
    const base = L + pz;
    setKart(player, race, pz, -0.18, base, MAX_SPEED * 0.94);
    player.item = 'seeker';
    player.drift = { dir: 1, charge: 1.45, tier: 1 };
    player.steerVisual = 0.8;
    setKart(marina, race, pz + 2350, -0.62, base + 2350, MAX_SPEED * 0.92);
    marina.drift = { dir: 1, charge: 0.8, tier: 0 };
    setKart(bruno, race, pz + 4700, 0.48, base + 4700, MAX_SPEED * 0.95);
    setKart(pippa, race, pz - 2600, 0.3, base - 2600, MAX_SPEED * 0.9);
    setKart(kofi, race, pz - 5200, -0.4, base - 5200, MAX_SPEED * 0.88);
    setKart(yuki, race, pz - 8100, 0.15, base - 8100, MAX_SPEED * 0.87);
    setKart(diego, race, pz - 11200, -0.25, base - 11200, MAX_SPEED * 0.85);
    setKart(sable, race, pz - 14500, 0.45, base - 14500, MAX_SPEED * 0.84);
    player.bestLap = 41.2;
    helpers.refreshStandings(race);
    return { input: { steer: 1, throttle: true, brake: false, drift: true } };
  }

  if (name === 'item') {
    // Final lap: shield up, pepper boost burning, seeker shell in flight
    // toward the leader, standings ticker telling the story.
    const pz = L * 0.83;
    const base = L * 2 + pz;
    setKart(player, race, pz, 0.12, base, MAX_SPEED * 1.05);
    player.shieldTime = 6;
    player.boostTime = 1.2;
    player.boostPower = 1.42;
    player.item = 'oil';
    player.bestLap = 39.8;
    setKart(pippa, race, pz + 3900, -0.58, base + 3900, MAX_SPEED * 0.93);
    setKart(marina, race, pz - 2400, 0.42, base - 2400, MAX_SPEED * 0.91);
    marina.boostTime = 0.9; marina.boostPower = 1.3;
    setKart(bruno, race, pz - 5600, -0.5, base - 5600, MAX_SPEED * 0.9);
    setKart(kofi, race, pz - 8800, 0.2, base - 8800, MAX_SPEED * 0.88);
    setKart(yuki, race, pz - 12100, -0.15, base - 12100, MAX_SPEED * 0.86);
    setKart(diego, race, pz - 15400, 0.38, base - 15400, MAX_SPEED * 0.85);
    setKart(sable, race, pz - 18900, -0.42, base - 18900, MAX_SPEED * 0.83);
    race.items.shells.push({
      z: pz + 2000, x: 0.34, owner: player, target: pippa,
      speed: MAX_SPEED * 1.28, life: 7,
    });
    race.items.slicks.push({
      z: pz - 1500, x: 0.55, owner: marina, bornAt: 0, life: 18,
    });
    helpers.refreshStandings(race);
    race.banner = 'FINAL LAP!';
    race.bannerUntil = race.time + 2.4;
    race.bannerColor = '#ffd23f';
    return { input: { steer: 0.25, throttle: true, brake: false, drift: false } };
  }

  // finish: crossing under the checkered gantry in 1st, confetti falling.
  const pz = -SEG_LEN * 19;
  const base = L * 3 - SEG_LEN * 19;
  setKart(player, race, pz, 0, base, MAX_SPEED * 1.02);
  player.lap = 3;
  player.boostTime = 1.4;
  player.boostPower = 1.35;
  player.bestLap = 38.9;
  setKart(marina, race, pz - 3400, -0.45, base - 3400, MAX_SPEED * 0.92);
  setKart(bruno, race, pz - 6100, 0.4, base - 6100, MAX_SPEED * 0.9);
  setKart(pippa, race, pz - 9200, -0.2, base - 9200, MAX_SPEED * 0.89);
  setKart(kofi, race, pz - 12600, 0.3, base - 12600, MAX_SPEED * 0.87);
  setKart(yuki, race, pz - 15900, -0.38, base - 15900, MAX_SPEED * 0.86);
  setKart(diego, race, pz - 19300, 0.18, base - 19300, MAX_SPEED * 0.84);
  setKart(sable, race, pz - 22800, -0.3, base - 22800, MAX_SPEED * 0.82);
  helpers.refreshStandings(race);
  race.banner = 'FINISH — 1st!';
  race.bannerUntil = race.time + 3;
  race.bannerColor = '#7ee2a0';
  helpers.confetti(220);
  return { input: { steer: 0, throttle: true, brake: false, drift: false } };
}
