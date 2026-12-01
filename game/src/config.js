// Every tuning number and colour for Lumen in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 430,
  /** How fast velocity chases the wanted velocity (per second). */
  chase: 14,
  invulnerable: 1.6,
};

export const LIVES = 3;

export const MOTE = {
  radius: 11,
  points: 10,
  /** Motes kept on the field (grows a little with the wave). */
  baseCount: 7,
  extraPerWave: 1,
  maxCount: 12,
  /** Drift speed of a mote's slow wander. */
  drift: 26,
  /** Seconds a mote bobs through one wobble cycle. */
  wobble: 2.4,
};

export const WISP = {
  radius: 18,
  /** Base chase speed; grows per wave. */
  speed: 62,
  speedPerWave: 13,
  maxSpeed: 205,
  /** Wisps kept on the field (grows with the wave). */
  baseCount: 1,
  extraPerWave: 1,
  maxCount: 6,
  /** Seconds between wisp spawns while the field is under its count. */
  spawnInterval: 1.6,
  /** How much a wisp weaves side to side while it chases. */
  weave: 0.55,
};

/** Motes to gather to clear a wave; the wave's clear bonus is BONUS_PER_WAVE * wave. */
export const WAVE = { quotaBase: 5, quotaPerWave: 3, bonusPerWave: 50, max: 99 };

/** Combo: gathers inside this window raise the multiplier (to a cap); a hit or a lapse resets it. */
export const COMBO = { window: 2.5, max: 5 };

/** Ambient fireflies drifting in the garden backdrop (decoration only). */
export const FIREFLIES = 26;

export const PALETTE = {
  backdrop: '#0a0d1f',
  skyTop: '#131a38',
  skyBottom: '#0a0d1f',
  ground: '#141a30',
  playerCore: '#fff3c4',
  playerGlow: '#ffb347',
  playerRing: '#ffd97a',
  moteCore: '#fff8d6',
  moteGlow: '#ffd94d',
  wispBody: '#2a2140',
  wispEdge: '#7b5cff',
  wispEye: '#ff5c8a',
  panel: '#171d33',
  panelEdge: '#2c3a5e',
  text: '#f2f4fa',
  muted: '#9aa3c0',
  gold: '#ffd94d',
  danger: '#ff5c8a',
  good: '#7ee2a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen.best';
/** Where the mute choice is kept between visits (this browser only). */
export const MUTE_KEY = 'lumen.muted';
