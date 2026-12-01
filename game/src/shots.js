// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the nearest mote, shy away from wisps), so the frame is what a short game
// really looks like and the same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_MOTE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 300;
/** How close a wisp must be before the careful pilot flees from it outright. */
const FLEE_PLAY = 175;
/** How close a wisp must be before the careful pilot starts shying away. */
const DANGER_PLAY = 280;
const DANGER_END = 55;

/** The nearest mote, or null when the field is empty. */
function nearestMote(state) {
  const player = state.player;
  let best = null;
  let bestD = Infinity;
  for (const mote of state.motes) {
    if (!mote.active) continue;
    const dx = mote.x - player.x;
    const dy = mote.y - player.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = mote;
    }
  }
  return best;
}

/**
 * A steering vector: toward the nearest mote, pushed away from any wisp closer than
 * `danger`. When a wisp is very close the pilot flees it outright and ignores motes.
 * The end scene's pilot is nearly blind, so it is caught out, as a hurried player is.
 */
function autopilot(state, danger) {
  const player = state.player;
  // Flee the nearest wisp when it is right on top of the lantern.
  let nearestWisp = null;
  let nearestD = Infinity;
  for (const wisp of state.wisps) {
    if (!wisp.active) continue;
    const dx = player.x - wisp.x;
    const dy = player.y - wisp.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < nearestD) {
      nearestD = d;
      nearestWisp = { dx: dx / d, dy: dy / d };
    }
  }
  if (nearestWisp !== null && nearestD < FLEE_PLAY && danger > DANGER_END) {
    return { x: nearestWisp.dx, y: nearestWisp.dy };
  }
  let x = 0;
  let y = 0;
  const mote = nearestMote(state);
  if (mote !== null) {
    const dx = mote.x - player.x;
    const dy = mote.y - player.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    x += dx / d;
    y += dy / d;
  }
  for (const wisp of state.wisps) {
    if (!wisp.active) continue;
    const dx = player.x - wisp.x;
    const dy = player.y - wisp.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < danger) {
      const push = (danger - d) / danger;
      x += (dx / d) * push * 2.4;
      y += (dy / d) * push * 2.4;
    }
  }
  // Do not let the pilot hug a wall while a wisp closes in.
  const margin = 80;
  if (player.x < margin) x += (margin - player.x) / margin;
  else if (player.x > FIELD.width - margin) x -= (player.x - (FIELD.width - margin)) / margin;
  if (player.y < margin) y += (margin - player.y) / margin;
  else if (player.y > FIELD.height - margin) y -= (player.y - (FIELD.height - margin)) / margin;
  const len = Math.sqrt(x * x + y * y);
  if (len < 0.001) return { x: 0, y: 0 };
  const cap = Math.min(1, len);
  return { x: (x / len) * cap, y: (y / len) * cap };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const danger = name === 'end' ? DANGER_END : DANGER_PLAY;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const move = autopilot(world.state, danger);
    if (world.step(STEP, move.x, move.y, false) & EVENT_OVER) {
      over = true;
      // Let the hit flash fade and the burst settle before the frame is painted.
      for (let j = 0; j < 45; j += 1) world.step(STEP, 0, 0, false);
      break;
    }
  }
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
