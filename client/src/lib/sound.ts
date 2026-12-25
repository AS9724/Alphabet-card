/**
 * Sound effects, synthesised with Web Audio: no audio files to download.
 * Browsers only allow sound after a tap or key press, see unlockSound().
 */
const STORAGE_KEY = 'alphabet-card-muted';

let ctx: AudioContext | null = null;
let master: GainNode;
let noiseBuffer: AudioBuffer;
let muted = readMuted();

function readMuted(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
  try {
    localStorage.setItem(STORAGE_KEY, value ? '1' : '0');
  } catch {
    // Private mode: the choice lasts until the page is closed
  }
  if (ctx) master.gain.value = value ? 0 : 0.5;
}

/** Call from a tap or key handler: creates or resumes the audio context */
export function unlockSound(): void {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

/** Gain that rises quickly and fades to silence: every sound's volume shape */
function envelope(ac: AudioContext, start: number, length: number, volume: number, attack: number): GainNode {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(master);
  return gain;
}

function tone(from: number, to: number, length: number, volume: number, delay = 0, type: OscillatorType = 'sine', attack = 0.005): void {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  osc.connect(envelope(ctx, start, length, volume, attack));
  osc.start(start);
  osc.stop(start + length);
}

function noise(from: number, to: number, length: number, volume: number, delay = 0, filter: BiquadFilterType = 'bandpass', attack = 0.004): void {
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const biquad = ctx.createBiquadFilter();
  biquad.type = filter;
  biquad.Q.value = 0.9;
  biquad.frequency.setValueAtTime(from, start);
  biquad.frequency.exponentialRampToValueAtTime(to, start + length);
  source.connect(biquad).connect(envelope(ctx, start, length, volume, attack));
  source.start(start, Math.random() * 0.5);
  source.stop(start + length);
}

const notes = (freqs: number[], step: number, length: number, volume: number, type: OscillatorType = 'triangle') =>
  freqs.forEach((f, i) => tone(f, f, length, volume, i * step, type));

const SOUNDS = {
  tap: () => tone(620, 780, 0.06, 0.16, 0, 'triangle'),
  /** A card leaves the hand */
  cast: () => {
    noise(500, 4200, 0.32, 0.4, 0, 'bandpass', 0.12);
    notes([523, 784, 1047], 0.07, 0.35, 0.12);
  },
  /** A card dives at its target, or a Uni charges */
  dash: () => noise(700, 5200, 0.22, 0.45, 0, 'bandpass', 0.16),
  hit: () => {
    tone(210, 42, 0.34, 0.95);
    noise(3200, 260, 0.24, 0.75, 0, 'lowpass');
  },
  bigHit: () => {
    tone(150, 28, 0.75, 1);
    tone(320, 50, 0.3, 0.5, 0, 'sawtooth');
    noise(5000, 120, 0.65, 0.95, 0, 'lowpass');
  },
  /** Two Unis collide: shell crunch with a hard ring on top */
  clash: () => {
    tone(1500, 1180, 0.2, 0.22, 0, 'square');
    tone(180, 48, 0.28, 0.8);
    noise(6500, 700, 0.17, 0.8, 0, 'highpass');
    for (let i = 1; i < 5; i++) noise(3500, 2200, 0.035, 0.4, i * 0.045 + Math.random() * 0.02);
  },
  crack: () => {
    noise(4200, 900, 0.14, 0.7, 0, 'highpass');
    tone(260, 70, 0.18, 0.5);
  },
  summon: () => {
    tone(420, 95, 0.17, 0.7);
    noise(900, 200, 0.12, 0.55, 0.05, 'lowpass');
    tone(330, 500, 0.14, 0.16, 0.1, 'triangle');
  },
  draw: () => {
    noise(2600, 5200, 0.07, 0.3);
    noise(2600, 5200, 0.07, 0.3, 0.09);
  },
  heal: () => notes([523, 659, 784, 1047], 0.08, 0.5, 0.2, 'sine'),
  shield: () => {
    tone(392, 784, 0.35, 0.22, 0, 'triangle', 0.05);
    tone(1175, 1175, 0.6, 0.14, 0.14);
  },
  /** An attack is stopped by Block or Guard */
  block: () => {
    tone(1960, 1900, 0.7, 0.26, 0, 'square');
    tone(2630, 2600, 0.5, 0.16);
    noise(7000, 3000, 0.1, 0.6, 0, 'highpass');
  },
  curse: () => {
    tone(300, 74, 0.6, 0.3, 0, 'sawtooth', 0.04);
    tone(311, 70, 0.6, 0.24, 0, 'sawtooth', 0.04);
  },
  magic: () => notes([784, 988, 1175, 1568], 0.055, 0.3, 0.14),
  revive: () => {
    tone(98, 392, 0.7, 0.4, 0, 'triangle', 0.2);
    [392, 523, 659, 784].forEach(f => tone(f, f, 0.9, 0.13, 0.5));
  },
  fail: () => {
    tone(220, 208, 0.12, 0.24, 0, 'square');
    tone(165, 156, 0.2, 0.24, 0.13, 'square');
  },
  yourTurn: () => notes([659, 988], 0.1, 0.35, 0.2),
  aiTurn: () => notes([392, 294], 0.1, 0.3, 0.16),
  win: () => {
    notes([523, 523, 523, 698, 880, 1047], 0.13, 0.42, 0.24, 'square');
    [523, 659, 784, 1047].forEach(f => tone(f, f, 1.4, 0.15, 0.85, 'triangle'));
  },
  lose: () => notes([392, 349, 311, 233], 0.24, 0.6, 0.25),
};

export type SoundName = keyof typeof SOUNDS;

export function playSound(name: SoundName): void {
  if (muted || !ctx || ctx.state !== 'running' || document.hidden) return;
  SOUNDS[name]();
}
