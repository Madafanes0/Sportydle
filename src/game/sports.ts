import type { Rarity, SportId } from './types';

export interface SportConfig {
  id: SportId;
  name: string;
  emoji: string;
  /** Nombre de cada rareza en este deporte. */
  rarityLabels: Record<Rarity, string>;
  /**
   * Cómo avanza el jugador:
   * - distance: metros/porcentaje de cancha (0 = salida, `length` = anotación).
   * - bases: bases en béisbol (0 = home, 4 = carrera).
   */
  track: 'distance' | 'bases';
  length: number;
  /** Dónde arranca el jugador y a dónde vuelve después de anotar. */
  restart: number;
  /** Cuánto avanza cada rareza. Las raras avanzan más. */
  gains: Record<Rarity, number>;
  /** Unidad para mostrar el avance ("m", "base"). */
  unit: (n: number) => string;
  scoreLabel: string;
  scoreNoun: { one: string; many: string };
  /** Nombre del movimiento especial que hace el jugador en cada rareza alta. */
  specialMoves: Partial<Record<Rarity, string>>;
}

const BASE_LABELS = { comun: 'Común', raro: 'Raro', super_raro: 'Super Raro' } as const;

export const SPORTS: Record<SportId, SportConfig> = {
  futbol: {
    id: 'futbol',
    name: 'Fútbol',
    emoji: '⚽',
    rarityLabels: { ...BASE_LABELS, especial: 'Puskás', legendaria: 'Balón de Oro' },
    track: 'distance',
    length: 100,
    restart: 30,
    gains: { comun: 14, raro: 22, super_raro: 32, especial: 45, legendaria: 65 },
    unit: (n) => `${n} m`,
    scoreLabel: '¡GOOOL!',
    scoreNoun: { one: 'gol', many: 'goles' },
    specialMoves: { especial: '¡RABONA!', legendaria: '¡FLICK UP DE TACÓN!' },
  },
  beisbol: {
    id: 'beisbol',
    name: 'Béisbol',
    emoji: '⚾',
    rarityLabels: { ...BASE_LABELS, especial: 'Especial', legendaria: 'Home Run' },
    track: 'bases',
    length: 4,
    restart: 0,
    gains: { comun: 1, raro: 2, super_raro: 3, especial: 4, legendaria: 4 },
    unit: (n) => (n === 1 ? '1 base' : `${n} bases`),
    scoreLabel: '¡CARRERA!',
    scoreNoun: { one: 'carrera', many: 'carreras' },
    specialMoves: { especial: '¡DESLIZADA!', legendaria: '¡HOME RUN!' },
  },
  basketball: {
    id: 'basketball',
    name: 'Basketball',
    emoji: '🏀',
    rarityLabels: { ...BASE_LABELS, especial: 'Especial', legendaria: 'Gol de Campo' },
    track: 'distance',
    length: 100,
    restart: 10,
    gains: { comun: 20, raro: 30, super_raro: 40, especial: 55, legendaria: 75 },
    unit: (n) => `${n} pies`,
    scoreLabel: '¡CANASTA!',
    scoreNoun: { one: 'canasta', many: 'canastas' },
    specialMoves: { especial: '¡SPIN MOVE!', legendaria: '¡CLAVADA!' },
  },
  nfl: {
    id: 'nfl',
    name: 'Fútbol Americano',
    emoji: '🏈',
    rarityLabels: { ...BASE_LABELS, especial: 'Pro Bowl', legendaria: 'Hall of Fame' },
    track: 'distance',
    // Yardas desde tu propia línea de gol; 100 = touchdown. Tras anotar sales de tu 25.
    length: 100,
    restart: 25,
    gains: { comun: 12, raro: 20, super_raro: 30, especial: 45, legendaria: 65 },
    unit: (n) => (n === 1 ? '1 yarda' : `${n} yardas`),
    scoreLabel: '¡TOUCHDOWN!',
    scoreNoun: { one: 'touchdown', many: 'touchdowns' },
    specialMoves: { especial: '¡STIFF ARM!', legendaria: '¡HURDLE!' },
  },
};

export const SPORT_IDS = Object.keys(SPORTS) as SportId[];
