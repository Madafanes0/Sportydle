import { findAnswer, normalize } from './matching';
import { RARITY_EMOJI, RARITY_POINTS, compareRarity } from './rarity';
import { SPORTS } from './sports';
import type { Answer, Question, Rarity } from './types';

export const MAX_LIVES = 3;

export type GameStatus = 'playing' | 'won' | 'lost' | 'gave_up';

export interface GameState {
  questionId: string;
  /** Índices de respuestas encontradas, en el orden en que se adivinaron. */
  found: number[];
  /** Intentos incorrectos (normalizados) para no castigar dos veces el mismo error. */
  wrong: string[];
  lives: number;
  status: GameStatus;
}

export type GuessResult =
  | { kind: 'correct'; answer: Answer; index: number }
  | { kind: 'duplicate'; answer: Answer }
  | { kind: 'wrong' }
  | { kind: 'repeated_wrong' }
  | { kind: 'empty' }
  | { kind: 'finished' };

export function newGame(question: Question): GameState {
  return { questionId: question.id, found: [], wrong: [], lives: MAX_LIVES, status: 'playing' };
}

/** Función pura: no modifica `state`, devuelve el estado nuevo y qué pasó. */
export function guess(state: GameState, question: Question, input: string): { state: GameState; result: GuessResult } {
  if (state.status !== 'playing') return { state, result: { kind: 'finished' } };

  const normalized = normalize(input);
  if (!normalized) return { state, result: { kind: 'empty' } };

  const index = findAnswer(input, question.answers);

  if (index === -1) {
    if (state.wrong.includes(normalized)) return { state, result: { kind: 'repeated_wrong' } };
    const lives = state.lives - 1;
    return {
      state: { ...state, wrong: [...state.wrong, normalized], lives, status: lives <= 0 ? 'lost' : 'playing' },
      result: { kind: 'wrong' },
    };
  }

  const answer = question.answers[index];
  if (state.found.includes(index)) return { state, result: { kind: 'duplicate', answer } };

  const found = [...state.found, index];
  const status: GameStatus = found.length === question.answers.length ? 'won' : 'playing';
  return { state: { ...state, found, status }, result: { kind: 'correct', answer, index } };
}

export function giveUp(state: GameState): GameState {
  return state.status === 'playing' ? { ...state, status: 'gave_up' } : state;
}

export function isOver(state: GameState): boolean {
  return state.status !== 'playing';
}

export function score(state: GameState, question: Question): number {
  return state.found.reduce((sum, i) => sum + RARITY_POINTS[question.answers[i].rarity], 0);
}

export function maxScore(question: Question): number {
  return question.answers.reduce((sum, a) => sum + RARITY_POINTS[a.rarity], 0);
}

export function rarestFound(state: GameState, question: Question): Rarity | null {
  let best: Rarity | null = null;
  for (const i of state.found) {
    const r = question.answers[i].rarity;
    if (!best || compareRarity(r, best) > 0) best = r;
  }
  return best;
}

/** Posición en la cancha para la animación de avance. */
export function fieldProgress(foundCount: number, stepsPerScore: number) {
  return {
    /** Paso actual dentro de la jugada (0 = salida). */
    step: foundCount % stepsPerScore,
    /** Anotaciones completadas (goles, carreras, canastas). */
    scores: Math.floor(foundCount / stepsPerScore),
    /** True justo cuando la última respuesta completó una anotación. */
    justScored: foundCount > 0 && foundCount % stepsPerScore === 0,
  };
}

/** Texto para compartir: solo emojis de rareza, sin revelar respuestas. */
export function shareText(state: GameState, question: Question, dayKey: string | null): string {
  const sport = SPORTS[question.sport];
  const header = `Sportydle ${sport.emoji} ${sport.name}${dayKey ? ` · ${dayKey}` : ' · práctica'}`;
  const squares = state.found.map((i) => RARITY_EMOJI[question.answers[i].rarity]).join('') || '—';
  const hearts = '❤️'.repeat(Math.max(state.lives, 0)) + '🖤'.repeat(MAX_LIVES - Math.max(state.lives, 0));
  const pts = `${score(state, question)} pts · ${state.found.length}/${question.answers.length}`;
  return [header, squares, `${hearts} ${pts}`].join('\n');
}
