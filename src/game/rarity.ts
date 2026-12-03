import { SPORTS } from './sports';
import type { Rarity, SportId } from './types';

/** De menos a más rara. */
export const RARITY_ORDER: Rarity[] = ['comun', 'raro', 'super_raro', 'especial', 'legendaria'];

export const RARITY_POINTS: Record<Rarity, number> = {
  comun: 1,
  raro: 2,
  super_raro: 4,
  especial: 8,
  legendaria: 16,
};

export const RARITY_EMOJI: Record<Rarity, string> = {
  comun: '⬜',
  raro: '🟦',
  super_raro: '🟪',
  especial: '🟨',
  legendaria: '🟥',
};

const BASE_LABELS: Record<Exclude<Rarity, 'legendaria'>, string> = {
  comun: 'Común',
  raro: 'Raro',
  super_raro: 'Super Raro',
  especial: 'Especial',
};

/** La rareza Legendaria toma el nombre del deporte (CHILENA, HOME RUN, GOL DE CAMPO). */
export function rarityLabel(rarity: Rarity, sport: SportId): string {
  return rarity === 'legendaria' ? SPORTS[sport].legendaryLabel : BASE_LABELS[rarity];
}

export function compareRarity(a: Rarity, b: Rarity): number {
  return RARITY_ORDER.indexOf(a) - RARITY_ORDER.indexOf(b);
}

/*
 * Por ahora la rareza viene fija en los datos (src/data/*.json).
 *
 * Para recalcularla con jugadores reales hace falta un backend que guarde, por
 * pregunta, cuántas partidas encontraron cada respuesta. Con eso:
 *
 *   pct = partidasQueLaEncontraron / partidasJugadas
 *
 * y se asigna, por ejemplo:
 *   pct >= 40%  → comun
 *   pct >= 20%  → raro
 *   pct >= 8%   → super_raro
 *   pct >= 2%   → especial
 *   pct <  2%   → legendaria
 *
 * `rarityFromPercent` implementa esa tabla para cuando exista el dato.
 */
export function rarityFromPercent(pct: number): Rarity {
  if (pct >= 0.4) return 'comun';
  if (pct >= 0.2) return 'raro';
  if (pct >= 0.08) return 'super_raro';
  if (pct >= 0.02) return 'especial';
  return 'legendaria';
}
