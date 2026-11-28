"use client";

/**
 * A small, warm "dawn chorus" made entirely with the Web Audio API — no audio file, no licence, no
 * network request. It is the sound that goes with the robin's welcome (components/motion/RobinWelcome.tsx).
 *
 * Three layers, all deliberately quiet:
 *   - a soft pad (a low A major chord through a slowly breathing low-pass filter) — the "morning air"
 *   - filtered noise, barely there, like a distant breeze
 *   - sparse bird calls: two or three quick upward sweeps, panned left or right at random
 *
 * Browsers refuse to start audio without a gesture, so this is only ever called from the visitor's
 * "Play sound" click. Everything is wrapped so a blocked/unsupported context simply means silence —
 * the welcome still works. `stop()` fades out gently and closes the context.
 */

export interface DawnChorus {
  stop: () => void;
}

type AudioContextCtor = typeof AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** The pad: an A major spread, very quiet, with a little detune so it breathes instead of humming. */
const PAD_VOICES: Array<{ hz: number; gain: number; type: OscillatorType; detune: number }> = [
  { hz: 110, gain: 0.14, type: "sine", detune: -3 },
  { hz: 164.81, gain: 0.09, type: "sine", detune: 2 },
  { hz: 220, gain: 0.09, type: "triangle", detune: -4 },
  { hz: 277.18, gain: 0.06, type: "sine", detune: 3 },
  { hz: 329.63, gain: 0.05, type: "sine", detune: -2 },
];

/** Deterministic white noise, so the air layer is identical every time. */
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < data.length; i += 1) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

export function playDawnChorus(): DawnChorus | null {
  const Ctor = audioContextCtor();
  if (!Ctor) return null;

  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    return null;
  }

  void ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  const closers: Array<() => void> = [];
  let stopped = false;
  let chirpTimer = 0;

  // master — starts silent, comes up over 1.6s
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.16, now + 1.6);
  master.connect(ctx.destination);

  // ---- pad ---------------------------------------------------------------------------------------
  const padBus = ctx.createGain();
  padBus.gain.value = 0.9;
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = "lowpass";
  padFilter.frequency.value = 760;
  padFilter.Q.value = 0.4;
  padBus.connect(padFilter).connect(master);

  const lfo = ctx.createOscillator();
  const lfoDepth = ctx.createGain();
  lfo.type = "sine";
  lfo.frequency.value = 0.06;
  lfoDepth.gain.value = 220;
  lfo.connect(lfoDepth).connect(padFilter.frequency);
  lfo.start(now);
  closers.push(() => lfo.stop());

  for (const voice of PAD_VOICES) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = voice.type;
    osc.frequency.value = voice.hz;
    osc.detune.value = voice.detune;
    gain.gain.value = voice.gain;
    osc.connect(gain).connect(padBus);
    osc.start(now);
    closers.push(() => osc.stop());
  }

  // ---- air ---------------------------------------------------------------------------------------
  const air = ctx.createBufferSource();
  air.buffer = noiseBuffer(ctx);
  air.loop = true;
  const airFilter = ctx.createBiquadFilter();
  airFilter.type = "bandpass";
  airFilter.frequency.value = 1500;
  airFilter.Q.value = 0.5;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.016;
  air.connect(airFilter).connect(airGain).connect(master);
  air.start(now);
  closers.push(() => air.stop());

  // ---- bird calls --------------------------------------------------------------------------------
  const chirp = () => {
    if (stopped) return;
    const at = ctx.currentTime + 0.02;
    const out = ctx.createGain();
    out.gain.value = 1;

    // StereoPanner is universally supported now; the try is for very old engines.
    try {
      const pan = ctx.createStereoPanner();
      pan.pan.value = Math.random() * 1.2 - 0.6;
      out.connect(pan).connect(master);
    } catch {
      out.connect(master);
    }

    const notes = 2 + Math.floor(Math.random() * 3);
    for (let n = 0; n < notes; n += 1) {
      const start = at + n * 0.085 + Math.random() * 0.02;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const base = 2100 + Math.random() * 900;
      osc.type = "sine";
      osc.frequency.setValueAtTime(base, start);
      osc.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.25), start + 0.07);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.09, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 0.13);
    }

    chirpTimer = window.setTimeout(chirp, 900 + Math.random() * 1600);
  };
  chirpTimer = window.setTimeout(chirp, 420);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(chirpTimer);

    const t = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), t);
      master.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    } catch {
      /* the context may already be closing */
    }

    window.setTimeout(() => {
      for (const close of closers) {
        try {
          close();
        } catch {
          /* already stopped */
        }
      }
      void ctx.close().catch(() => {});
    }, 1400);
  };

  return { stop };
}
