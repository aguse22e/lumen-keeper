// The game's rules and state, with no drawing and no browser in it: the lantern, the
// light motes it gathers, the shadow wisps that hunt it, waves, combo, score, lives.
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { COMBO, FIELD, FIREFLIES, LIVES, MOTE, PLAYER, WAVE, WISP } from './config.js';

export const KIND_MOTE = 0;
export const KIND_WISP = 1;

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function moteTarget(wave) {
  return Math.min(MOTE.maxCount, MOTE.baseCount + MOTE.extraPerWave * (wave - 1));
}

function wispTarget(wave) {
  return Math.min(WISP.maxCount, WISP.baseCount + WISP.extraPerWave * (wave - 1));
}

function wispSpeed(wave) {
  return Math.min(WISP.maxSpeed, WISP.speed + WISP.speedPerWave * (wave - 1));
}

function waveQuota(wave) {
  return WAVE.quotaBase + WAVE.quotaPerWave * wave;
}

export function createWorld(random) {
  const player = { x: FIELD.width / 2, y: FIELD.height / 2, vx: 0, vy: 0, radius: PLAYER.radius, invulnerable: 0 };

  const motes = [];
  for (let i = 0; i < MOTE.maxCount; i += 1) {
    motes.push({ active: false, x: 0, y: 0, dx: 0, dy: 0, phase: 0, kind: KIND_MOTE });
  }
  const wisps = [];
  for (let i = 0; i < WISP.maxCount; i += 1) {
    wisps.push({ active: false, x: 0, y: 0, phase: 0, kind: KIND_WISP });
  }
  const fireflies = [];
  for (let i = 0; i < FIREFLIES; i += 1) {
    fireflies.push({ x: 0, y: 0, phase: 0, speed: 0 });
  }
  const particles = [];
  for (let i = 0; i < 96; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#ffffff' });
  }

  const state = {
    player, motes, wisps, fireflies, particles,
    score: 0, lives: LIVES, wave: 1, gathered: 0, quota: waveQuota(1),
    streak: 0, comboTimer: 0, elapsed: 0,
    wispTimer: 0, shake: 0, flash: 0, banner: '', bannerTimer: 0,
  };

  function freeSlot(pool) {
    for (let i = 0; i < pool.length; i += 1) if (!pool[i].active) return pool[i];
    return null;
  }

  function farFromPlayer(x, y, minDist) {
    return dist2(x, y, player.x, player.y) > minDist * minDist;
  }

  function spawnMote() {
    const mote = freeSlot(motes);
    if (mote === null) return;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      x = 40 + random() * (FIELD.width - 80);
      y = 60 + random() * (FIELD.height - 120);
      if (farFromPlayer(x, y, 140)) break;
    }
    mote.active = true;
    mote.x = x;
    mote.y = y;
    const angle = random() * Math.PI * 2;
    mote.dx = Math.cos(angle) * MOTE.drift;
    mote.dy = Math.sin(angle) * MOTE.drift;
    mote.phase = random() * Math.PI * 2;
  }

  function spawnWisp() {
    const wisp = freeSlot(wisps);
    if (wisp === null) return;
    // Enter from a random edge, away from the lantern.
    const edge = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (edge === 0) { x = random() * FIELD.width; y = -24; }
    else if (edge === 1) { x = FIELD.width + 24; y = random() * FIELD.height; }
    else if (edge === 2) { x = random() * FIELD.width; y = FIELD.height + 24; }
    else { x = -24; y = random() * FIELD.height; }
    if (!farFromPlayer(x, y, 220)) {
      x = FIELD.width - x;
      y = FIELD.height - y;
    }
    wisp.active = true;
    wisp.x = x;
    wisp.y = y;
    wisp.phase = random() * Math.PI * 2;
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (let i = 0; i < particles.length && made < count; i += 1) {
      const p = particles[i];
      if (p.active) continue;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.max = 0.45 + random() * 0.35;
      p.life = p.max;
      p.size = 2 + random() * 3;
      p.color = color;
      made += 1;
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.vx = 0;
    player.vy = 0;
    player.invulnerable = 0;
    for (const mote of motes) mote.active = false;
    for (const wisp of wisps) wisp.active = false;
    for (const p of particles) p.active = false;
    for (const f of fireflies) {
      f.x = random() * FIELD.width;
      f.y = random() * FIELD.height;
      f.phase = random() * Math.PI * 2;
      f.speed = 8 + random() * 18;
    }
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.gathered = 0;
    state.quota = waveQuota(1);
    state.streak = 0;
    state.comboTimer = 0;
    state.elapsed = 0;
    state.wispTimer = WISP.spawnInterval;
    state.shake = 0;
    state.flash = 0;
    state.banner = 'Wave 1';
    state.bannerTimer = 2.2;
    for (let i = 0; i < moteTarget(1); i += 1) spawnMote();
    spawnWisp();
  }

  /**
   * One fixed step. `moveX`/`moveY` is the wanted direction (each -1..1, magnitude 0..1).
   * With `harmless` set (the title screen's backdrop) the lantern drifts in a slow circle,
   * motes and wisps wander, and nothing is gathered, hit or scored.
   */
  function step(dt, moveX, moveY, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.8);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.streak = 0;
    }

    // Ambient fireflies drift and wrap.
    for (const f of fireflies) {
      f.phase += dt;
      f.x += Math.cos(f.phase * 0.7) * f.speed * dt;
      f.y += Math.sin(f.phase * 0.9) * f.speed * dt * 0.6;
      if (f.x < -10) f.x = FIELD.width + 10;
      else if (f.x > FIELD.width + 10) f.x = -10;
      if (f.y < -10) f.y = FIELD.height + 10;
      else if (f.y > FIELD.height + 10) f.y = -10;
    }

    // Particles fade and fly.
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy *= 1 - 2.4 * dt;
    }

    if (harmless) {
      // Title backdrop: the lantern circles the centre while the garden lives around it.
      const angle = state.elapsed * 0.35;
      player.x = FIELD.width / 2 + Math.cos(angle) * 190;
      player.y = FIELD.height / 2 + Math.sin(angle) * 110;
      player.vx = 0;
      player.vy = 0;
    } else {
      const wantX = moveX * PLAYER.speed;
      const wantY = moveY * PLAYER.speed;
      const k = Math.min(1, PLAYER.chase * dt);
      player.vx += (wantX - player.vx) * k;
      player.vy += (wantY - player.vy) * k;
      player.x = Math.min(FIELD.width - player.radius, Math.max(player.radius, player.x + player.vx * dt));
      player.y = Math.min(FIELD.height - 52, Math.max(player.radius, player.y + player.vy * dt));
      if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    }

    // Motes drift and are gathered on touch.
    let activeMotes = 0;
    for (const mote of motes) {
      if (!mote.active) continue;
      activeMotes += 1;
      mote.phase += dt;
      mote.x += mote.dx * dt;
      mote.y += mote.dy * dt;
      if (mote.x < 24 || mote.x > FIELD.width - 24) mote.dx = -mote.dx;
      if (mote.y < 48 || mote.y > FIELD.height - 52) mote.dy = -mote.dy;
      if (harmless) continue;
      const reach = player.radius + MOTE.radius + 4;
      if (dist2(mote.x, mote.y, player.x, player.y) < reach * reach) {
        mote.active = false;
        state.streak += 1;
        state.comboTimer = COMBO.window;
        const mult = Math.min(state.streak, COMBO.max);
        state.score += MOTE.points * mult;
        state.gathered += 1;
        burst(mote.x, mote.y, '#ffd94d', 10, 190);
        events |= EVENT_GATHER;
        if (state.gathered >= state.quota) {
          state.score += WAVE.bonusPerWave * state.wave;
          state.wave = Math.min(WAVE.max, state.wave + 1);
          state.gathered = 0;
          state.quota = waveQuota(state.wave);
          state.banner = `Wave ${state.wave}`;
          state.bannerTimer = 2.2;
          burst(player.x, player.y, '#7ee2a8', 16, 260);
          events |= EVENT_WAVE;
        }
      }
    }
    if (!harmless) {
      while (activeMotes < moteTarget(state.wave)) {
        spawnMote();
        activeMotes += 1;
      }
    }

    // Wisps hunt the lantern.
    let activeWisps = 0;
    for (const wisp of wisps) {
      if (!wisp.active) continue;
      activeWisps += 1;
      wisp.phase += dt;
      const dx = player.x - wisp.x;
      const dy = player.y - wisp.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const speed = harmless ? WISP.speed * 0.45 : wispSpeed(state.wave);
      const weave = Math.sin(wisp.phase * 2.2) * WISP.weave;
      const nx = dx / d;
      const ny = dy / d;
      wisp.x += (nx * speed - ny * weave * speed * 0.5) * dt;
      wisp.y += (ny * speed + nx * weave * speed * 0.5) * dt;
      if (harmless) continue;
      const reach = player.radius + WISP.radius - 4;
      if (player.invulnerable === 0 && dist2(wisp.x, wisp.y, player.x, player.y) < reach * reach) {
        wisp.active = false;
        state.lives -= 1;
        state.streak = 0;
        state.comboTimer = 0;
        player.invulnerable = PLAYER.invulnerable;
        state.shake = 1;
        state.flash = 1;
        burst(player.x, player.y, '#7b5cff', 18, 300);
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    if (!harmless) {
      state.wispTimer -= dt;
      if (state.wispTimer <= 0) {
        if (activeWisps < wispTarget(state.wave)) spawnWisp();
        state.wispTimer = WISP.spawnInterval;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
