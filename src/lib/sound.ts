import type { Rarity } from '@/game/types';
import { keys, load, save } from './storage';

// Sonidos chiptune generados en el navegador con Web Audio: sin archivos de audio.

let ctx: AudioContext | null = null;
let muted = typeof window !== 'undefined' ? load<boolean>(keys.muted, false) : false;

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  save(keys.muted, value);
}

function audio(): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.08) {
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function sequence(notes: number[], step: number, dur = step * 0.9, type: OscillatorType = 'square') {
  notes.forEach((f, i) => tone(f, i * step, dur, type));
}

// Notas (Hz)
const C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5, E6 = 1318.5, G6 = 1568;
const A4 = 440, D5 = 587.33, B5 = 987.77;

const CORRECT: Record<Rarity, number[]> = {
  comun: [C5, G5],
  raro: [C5, E5, G5],
  super_raro: [C5, E5, G5, C6],
  especial: [E5, G5, C6, E6, G6],
  legendaria: [C5, E5, G5, C6, E6, G6, C6, G6],
};

export function playCorrect(rarity: Rarity) {
  sequence(CORRECT[rarity], rarity === 'legendaria' ? 0.09 : 0.07);
}

export function playWrong() {
  tone(160, 0, 0.18, 'sawtooth', 0.07);
  tone(110, 0.16, 0.25, 'sawtooth', 0.07);
}

export function playSoft() {
  tone(A4, 0, 0.06, 'triangle', 0.06);
}

export function playStep() {
  tone(220, 0, 0.04, 'triangle', 0.05);
}

export function playScore() {
  sequence([G5, G5, G5, C6, B5, C6], 0.08, 0.07);
  tone(C5, 0, 0.5, 'triangle', 0.05);
}

export function playGameOver(won: boolean) {
  if (won) sequence([C5, E5, G5, C6, G5, C6], 0.11);
  else sequence([G5, D5, A4, 220], 0.15, 0.14, 'triangle');
}
