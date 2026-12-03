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

/** Nombre de la rareza en el deporte (en fútbol: Puskás y Balón de Oro). */
export function rarityLabel(rarity: Rarity, sport: SportId): string {
  return SPORTS[sport].rarityLabels[rarity];
}

export function compareRarity(a: Rarity, b: Rarity): number {
  return RARITY_ORDER.indexOf(a) - RARITY_ORDER.indexOf(b);
}

/*
 * Por ahora la rareza viene fija en los datos (src/data/*.json).
 *
 * Para recalcularla con jugadores reales hace falta un backend que guarde, por
 * pregunta, cuántas veces se dio cada respuesta. Con eso:
 *
 *   pct = vecesQueSeDioEsaRespuesta / respuestasCorrectasALaPregunta
 *
 * y `rarityFromPercent` asigna la rareza.
 */
export function rarityFromPercent(pct: number): Rarity {
  if (pct >= 0.4) return 'comun';
  if (pct >= 0.2) return 'raro';
  if (pct >= 0.08) return 'super_raro';
  if (pct >= 0.02) return 'especial';
  return 'legendaria';
}
