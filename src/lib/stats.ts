import type { SportId } from '@/game/types';
import { keys, load, save } from './storage';

export interface SportStats {
  played: number;
  currentStreak: number;
  maxStreak: number;
  /** Último día (YYYY-MM-DD) en que se terminó el reto diario. */
  lastPlayed: string | null;
  /** Mejor número de anotaciones (goles, carreras, canastas) en un run. */
  bestScores: number;
  bestPoints: number;
  legendaries: number;
}

export const EMPTY_STATS: SportStats = {
  played: 0,
  currentStreak: 0,
  maxStreak: 0,
  lastPlayed: null,
  bestScores: 0,
  bestPoints: 0,
  legendaries: 0,
};

function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

export function getStats(sport: SportId): SportStats {
  return { ...EMPTY_STATS, ...load<Partial<SportStats>>(keys.stats(sport), {}) };
}

/** Racha vigente: si no jugó ni hoy ni ayer, ya se rompió. */
export function liveStreak(stats: SportStats, today: string): number {
  if (!stats.lastPlayed) return 0;
  return stats.lastPlayed === today || stats.lastPlayed === previousDay(today) ? stats.currentStreak : 0;
}

/** Guarda récords de cualquier run (diario o práctica). */
export function recordBest(sport: SportId, scores: number, points: number, legendaries: number): SportStats {
  const prev = getStats(sport);
  const next = {
    ...prev,
    bestScores: Math.max(prev.bestScores, scores),
    bestPoints: Math.max(prev.bestPoints, points),
    legendaries: prev.legendaries + legendaries,
  };
  save(keys.stats(sport), next);
  return next;
}

/** Registra un reto diario terminado (racha). Ignora llamadas repetidas el mismo día. */
export function recordDaily(sport: SportId, today: string): SportStats {
  const prev = getStats(sport);
  if (prev.lastPlayed === today) return prev;
  const currentStreak = prev.lastPlayed === previousDay(today) ? prev.currentStreak + 1 : 1;
  const next: SportStats = {
    ...prev,
    played: prev.played + 1,
    currentStreak,
    maxStreak: Math.max(prev.maxStreak, currentStreak),
    lastPlayed: today,
  };
  save(keys.stats(sport), next);
  return next;
}
