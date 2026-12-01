// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Glow comes from radial gradients (never shadowBlur, which is slow), canvas text
// for the HUD and the panels. Text that holds a number is rebuilt only when the number
// changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, MOTE, PALETTE, WISP } from './config.js';
import { KIND_WISP } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 640, top: 150, line: 36, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const scoreLabel = cachedLabel('Score ');
  const waveLabel = cachedLabel('Wave ');
  const quotaLabel = cachedLabel('');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const reachedLabel = cachedLabel('Reached Wave ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Convert client (CSS) pixels to playfield coordinates. */
  function screenToField(clientX, clientY) {
    return {
      x: (clientX * view.ratio - view.x) / view.scale,
      y: (clientY * view.ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `600 ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, inner, outer) {
    const g = context.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    context.fillStyle = g;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawBackdrop(state) {
    const g = context.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = g;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Soft ground glow along the bottom.
    const ground = context.createRadialGradient(
      FIELD.width / 2, FIELD.height, 60, FIELD.width / 2, FIELD.height, 720,
    );
    ground.addColorStop(0, 'rgba(46, 64, 110, 0.55)');
    ground.addColorStop(1, 'rgba(46, 64, 110, 0)');
    context.fillStyle = ground;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Ambient fireflies.
    for (const f of state.fireflies) {
      const twinkle = 0.45 + 0.55 * Math.sin(f.phase * 2.1);
      context.globalAlpha = 0.25 + 0.45 * twinkle;
      context.fillStyle = '#cfe08a';
      context.beginPath();
      context.arc(f.x, f.y, 2.2, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMotes(state) {
    for (const mote of state.motes) {
      if (!mote.active) continue;
      const pulse = 1 + 0.14 * Math.sin(mote.phase * 3.2);
      const r = MOTE.radius * pulse;
      glowCircle(mote.x, mote.y, r * 3.1, 'rgba(255, 217, 77, 0.34)', 'rgba(255, 217, 77, 0)');
      context.fillStyle = PALETTE.moteCore;
      context.beginPath();
      context.arc(mote.x, mote.y, r * 0.62, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.moteGlow;
      context.beginPath();
      context.arc(mote.x, mote.y, r, 0, Math.PI * 2);
      context.globalAlpha = 0.35;
      context.fill();
      context.globalAlpha = 1;
    }
  }

  function drawWisps(state) {
    for (const wisp of state.wisps) {
      if (!wisp.active) continue;
      const wobble = Math.sin(wisp.phase * 2.6) * 2;
      glowCircle(wisp.x, wisp.y, WISP.radius * 2.4, 'rgba(123, 92, 255, 0.30)', 'rgba(123, 92, 255, 0)');
      context.fillStyle = PALETTE.wispBody;
      context.beginPath();
      context.arc(wisp.x, wisp.y + wobble * 0.4, WISP.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.wispEdge;
      context.lineWidth = 2.5;
      context.beginPath();
      context.arc(wisp.x, wisp.y + wobble * 0.4, WISP.radius - 1, 0, Math.PI * 2);
      context.stroke();
      // One glaring eye, turned toward the lantern.
      const dx = state.player.x - wisp.x;
      const dy = state.player.y - wisp.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      const ex = wisp.x + (dx / d) * 5;
      const ey = wisp.y + wobble * 0.4 + (dy / d) * 5;
      context.fillStyle = PALETTE.wispEye;
      context.beginPath();
      context.arc(ex, ey, 4.6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(ex + 1.4, ey - 1.4, 1.6, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawPlayer(state) {
    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    const breathe = 1 + 0.06 * Math.sin(state.elapsed * 3.4);
    const glowR = player.radius * 4.6 * breathe;
    glowCircle(player.x, player.y, glowR, 'rgba(255, 179, 71, 0.42)', 'rgba(255, 179, 71, 0)');
    // Lantern body: a warm rounded lamp with a cap and a little handle.
    context.fillStyle = PALETTE.playerGlow;
    context.beginPath();
    context.roundRect(player.x - 11, player.y - 13, 22, 26, 7);
    context.fill();
    context.fillStyle = '#8a5a1d';
    context.fillRect(player.x - 7, player.y - 18, 14, 5);
    context.beginPath();
    context.arc(player.x, player.y - 18, 6, Math.PI, 0);
    context.strokeStyle = '#8a5a1d';
    context.lineWidth = 2.5;
    context.stroke();
    // The bright flame core.
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(player.x, player.y + 1, 6.5 * breathe, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.playerRing;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    context.stroke();
  }

  function drawHud(state, best, muted) {
    context.textBaseline = 'top';
    // Wave and quota, top left.
    text(waveLabel(state.wave), 24, 18, 30, PALETTE.text, 'left');
    text(`${state.gathered}/${state.quota} motes`, 24, 52, 20, PALETTE.muted, 'left');
    // Score, top centre.
    text(scoreLabel(state.score), FIELD.width / 2, 14, 34, PALETTE.text, 'center');
    if (state.streak >= 2) {
      text(`Combo x${Math.min(state.streak, 5)}`, FIELD.width / 2, 52, 22, PALETTE.gold, 'center');
    }
    // Lives as lantern flames, top right, with the best score beneath.
    const label = 'Lives';
    text(label, FIELD.width - 24, 18, 30, PALETTE.text, 'right');
    const flameW = 16;
    const gap = 8;
    const totalW = LIVES * flameW + (LIVES - 1) * gap;
    const x0 = FIELD.width - 24 - totalW;
    for (let i = 0; i < LIVES; i += 1) {
      const cx = x0 + i * (flameW + gap) + flameW / 2;
      const cy = 62;
      if (i < state.lives) {
        glowCircle(cx, cy, 15, 'rgba(255, 179, 71, 0.5)', 'rgba(255, 179, 71, 0)');
        context.fillStyle = PALETTE.playerGlow;
        context.beginPath();
        context.arc(cx, cy, 6, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.playerCore;
        context.beginPath();
        context.arc(cx, cy, 3, 0, Math.PI * 2);
        context.fill();
      } else {
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(cx, cy, 6, 0, Math.PI * 2);
        context.stroke();
      }
    }
    text(bestLabel(best), FIELD.width - 24, 84, 20, PALETTE.muted, 'right');
    // Controls, bottom centre, quiet.
    text('Move: arrows / WASD / hold mouse    Pause: P    Mute: M', FIELD.width / 2, FIELD.height - 26, 16, PALETTE.muted, 'center');
    if (muted) text('Muted', FIELD.width - 24, FIELD.height - 26, 16, PALETTE.muted, 'right');
  }

  function drawBanner(state) {
    if (state.bannerTimer <= 0 || state.banner === '') return;
    const alpha = Math.min(1, state.bannerTimer / 0.6);
    context.globalAlpha = alpha;
    text(state.banner, FIELD.width / 2, FIELD.height / 2 - 130, 64, PALETTE.gold, 'center');
    context.globalAlpha = 1;
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 18);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 52, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 23, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 42, 25, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Gather the golden light motes.',
    'Dodge the shadow wisps — a touch costs a life.',
    'Gather fast to build a combo.',
    'Clear the quota to raise the wave.',
    '',
  ];
  const PAUSED_LINES = ['The garden will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake after a hit.
    const shake = state.shake * 7;
    const ox = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const oy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + ox * view.scale, view.y + oy * view.scale);
    drawBackdrop(state);
    drawMotes(state);
    drawWisps(state);
    drawParticles(state);
    drawPlayer(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('Lumen', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state, best, muted);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = reachedLabel(state.wave);
      drawPanel('Game over', OVER_LINES, 'Press Space or click to play again');
    }
    // Red flash after a hit.
    if (state.flash > 0) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = `rgba(255, 60, 110, ${0.16 * state.flash})`;
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, screenToField };
}
