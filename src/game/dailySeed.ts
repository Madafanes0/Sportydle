import type { Question, SportId } from './types';

/** Día 0 del juego. Cambiarlo reordena todas las preguntas diarias. */
export const EPOCH = '2026-01-01';

/** Fecha local como 'YYYY-MM-DD'. */
export function dateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Días transcurridos desde EPOCH (puede ser negativo). */
export function dayNumber(key: string): number {
  const toUtc = (k: string) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(key) - toUtc(EPOCH)) / 86_400_000);
}

/** Hash FNV-1a de 32 bits. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** PRNG determinista (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rand = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Preguntas del reto diario: `count` preguntas distintas, iguales para todas las
 * personas ese día. Cada día se baraja con otra semilla.
 */
export function dailyQuestionIds(questions: readonly Question[], sport: SportId, key: string = dateKey(), count: number): string[] {
  if (!questions.length) throw new Error(`No hay preguntas para ${sport}`);
  const order = seededShuffle(questions, hashString(`sportydle:${sport}:${key}`));
  return order.slice(0, Math.min(count, order.length)).map((q) => q.id);
}

/** Orden aleatorio para el modo práctica, sin repetir la última pregunta vista. */
export function practiceQuestionIds(questions: readonly Question[], avoidFirst?: string): string[] {
  const ids = seededShuffle(questions, Math.floor(Math.random() * 2 ** 32)).map((q) => q.id);
  if (avoidFirst && ids.length > 1 && ids[0] === avoidFirst) [ids[0], ids[1]] = [ids[1], ids[0]];
  return ids;
}
