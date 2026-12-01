// Synthesised sound through WebAudio: no audio files, no network. Every sound is a
// short oscillator envelope. The context is created on the first user gesture (browsers
// refuse audio before one), and M toggles mute, remembered between visits.

import { MUTE_KEY } from './config.js';

export function createSound() {
  let context = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context === null) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    /** Call from a user gesture so the browser lets audio start. */
    unlock() {
      ensure();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      } catch {
        // Storage can be off: the choice then lasts this visit only.
      }
      return muted;
    },
    /** A bright chime; the pitch climbs with the combo. */
    gather(combo) {
      const base = 620 * 2 ** (Math.min(combo, 8) / 12);
      tone(base, 0.16, 'sine', 0.16, 0);
      tone(base * 1.5, 0.2, 'sine', 0.1, 0.02);
    },
    /** A dull thud for a wisp hit. */
    hit() {
      tone(150, 0.28, 'sine', 0.28, 0, 55);
      tone(90, 0.2, 'triangle', 0.18, 0, 50);
    },
    /** A rising arpeggio for clearing a wave. */
    wave() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      for (let i = 0; i < notes.length; i += 1) tone(notes[i], 0.22, 'sine', 0.14, i * 0.07);
    },
    /** Three falling notes for game over. */
    over() {
      const notes = [392, 311.13, 233.08];
      for (let i = 0; i < notes.length; i += 1) tone(notes[i], 0.34, 'triangle', 0.16, i * 0.16);
    },
  };
}
