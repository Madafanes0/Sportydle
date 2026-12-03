import type { SportId } from './types';

export interface SportConfig {
  id: SportId;
  name: string;
  emoji: string;
  /** Nombre del nivel de rareza máximo (Legendaria) para este deporte. */
  legendaryLabel: string;
  /** Cuántas respuestas correctas hacen falta para "anotar" en la animación de avance. */
  stepsPerScore: number;
  /** Texto que aparece al anotar. */
  scoreLabel: string;
}

export const SPORTS: Record<SportId, SportConfig> = {
  futbol: {
    id: 'futbol',
    name: 'Fútbol',
    emoji: '⚽',
    legendaryLabel: 'CHILENA',
    stepsPerScore: 5,
    scoreLabel: '¡GOOOL!',
  },
  beisbol: {
    id: 'beisbol',
    name: 'Béisbol',
    emoji: '⚾',
    legendaryLabel: 'HOME RUN',
    // 1ª, 2ª, 3ª base y home.
    stepsPerScore: 4,
    scoreLabel: '¡CARRERA!',
  },
  basketball: {
    id: 'basketball',
    name: 'Basketball',
    emoji: '🏀',
    legendaryLabel: 'GOL DE CAMPO',
    stepsPerScore: 3,
    scoreLabel: '¡CANASTA!',
  },
};

export const SPORT_IDS = Object.keys(SPORTS) as SportId[];
