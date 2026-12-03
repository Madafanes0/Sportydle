import { findAnswer, normalize } from './matching';
import { RARITY_EMOJI, RARITY_ORDER, RARITY_POINTS, compareRarity } from './rarity';
import { SPORTS } from './sports';
import type { Answer, Question, Rarity, SportId } from './types';

/*
 * Un "run" es una secuencia de preguntas DISTINTAS del mismo deporte.
 * En cada pregunta das UNA respuesta: entre más rara, más avanza tu jugador.
 * Al llegar al final de la cancha anotas (gol, carrera, canasta) y vuelves a salir.
 * Una respuesta incorrecta quita una vida. El run termina sin vidas o, en el reto
 * diario, al acabar las preguntas.
 */

export const MAX_LIVES = 3;
export const DAILY_LENGTH = 8;

export type RunMode = 'daily' | 'practice';
export type RunStatus = 'playing' | 'over';

export interface Turn {
  questionId: string;
  input: string;
  /** Índice de la respuesta en la pregunta, o null si fue incorrecta. */
  answerIndex: number | null;
  rarity: Rarity | null;
  from: number;
  to: number;
  scored: boolean;
}

export interface RunState {
  sport: SportId;
  mode: RunMode;
  questionIds: string[];
  /** Pregunta actual (índice en questionIds). */
  index: number;
  lives: number;
  /** Posición en la cancha (metros) o base actual (béisbol). */
  progress: number;
  scores: number;
  points: number;
  turns: Turn[];
  status: RunStatus;
}

export type AnswerEvent =
  | {
      kind: 'correct';
      answer: Answer;
      rarity: Rarity;
      from: number;
      to: number;
      scored: boolean;
      /** Posición después de anotar (salida). Igual a `to` si no anotó. */
      after: number;
      gain: number;
    }
  | { kind: 'wrong'; input: string }
  | { kind: 'empty' }
  | { kind: 'finished' };

export function newRun(sport: SportId, mode: RunMode, questionIds: string[]): RunState {
  return {
    sport,
    mode,
    questionIds,
    index: 0,
    lives: MAX_LIVES,
    progress: SPORTS[sport].restart,
    scores: 0,
    points: 0,
    turns: [],
    status: questionIds.length ? 'playing' : 'over',
  };
}

export function currentQuestionId(run: RunState): string | null {
  return run.status === 'playing' ? (run.questionIds[run.index] ?? null) : null;
}

/** Cuánto avanza una rareza y si anota. */
export function advance(sport: SportId, from: number, rarity: Rarity) {
  const cfg = SPORTS[sport];
  const gain = cfg.gains[rarity];
  const target = from + gain;
  const scored = target >= cfg.length;
  return { gain, to: scored ? cfg.length : target, scored, after: scored ? cfg.restart : target };
}

/** Función pura: devuelve el run nuevo y qué pasó. */
export function answer(run: RunState, question: Question, input: string): { run: RunState; event: AnswerEvent } {
  if (run.status !== 'playing') return { run, event: { kind: 'finished' } };
  if (question.id !== currentQuestionId(run)) throw new Error(`La pregunta ${question.id} no es la actual`);
  if (!normalize(input)) return { run, event: { kind: 'empty' } };

  const idx = findAnswer(input, question.answers);
  const from = run.progress;
  const nextIndex = run.index + 1;
  const outOfQuestions = nextIndex >= run.questionIds.length;

  if (idx === -1) {
    const lives = run.lives - 1;
    const turn: Turn = { questionId: question.id, input, answerIndex: null, rarity: null, from, to: from, scored: false };
    return {
      run: {
        ...run,
        lives,
        index: nextIndex,
        turns: [...run.turns, turn],
        status: lives <= 0 || (run.mode === 'daily' && outOfQuestions) ? 'over' : 'playing',
      },
      event: { kind: 'wrong', input },
    };
  }

  const a = question.answers[idx];
  const step = advance(run.sport, from, a.rarity);
  const turn: Turn = {
    questionId: question.id,
    input,
    answerIndex: idx,
    rarity: a.rarity,
    from,
    to: step.to,
    scored: step.scored,
  };
  return {
    run: {
      ...run,
      index: nextIndex,
      progress: step.after,
      scores: run.scores + (step.scored ? 1 : 0),
      points: run.points + RARITY_POINTS[a.rarity],
      turns: [...run.turns, turn],
      status: run.mode === 'daily' && outOfQuestions ? 'over' : 'playing',
    },
    event: { kind: 'correct', answer: a, rarity: a.rarity, from, to: step.to, scored: step.scored, after: step.after, gain: step.gain },
  };
}

export function endRun(run: RunState): RunState {
  return { ...run, status: 'over' };
}

/** En práctica, agrega más preguntas cuando se van a acabar. */
export function extendQuestions(run: RunState, more: string[]): RunState {
  return { ...run, questionIds: [...run.questionIds, ...more] };
}

/** Las respuestas más raras de una pregunta (para mostrar qué se pudo haber dicho). */
export function rarestAnswers(question: Question): Answer[] {
  const best = question.answers.reduce<Rarity>(
    (r, a) => (compareRarity(a.rarity, r) > 0 ? a.rarity : r),
    RARITY_ORDER[0],
  );
  return question.answers.filter((a) => a.rarity === best);
}

/** Texto para compartir: un emoji por pregunta, sin revelar respuestas. */
export function shareText(run: RunState, dayKey: string | null): string {
  const sport = SPORTS[run.sport];
  const header = `Sportydle ${sport.emoji} ${sport.name}${dayKey ? ` · ${dayKey}` : ' · práctica'}`;
  const line = run.turns.map((t) => (t.rarity ? RARITY_EMOJI[t.rarity] : '❌') + (t.scored ? sport.emoji : '')).join('');
  const noun = run.scores === 1 ? sport.scoreNoun.one : sport.scoreNoun.many;
  return [header, line || '—', `${run.scores} ${noun} · ${run.points} pts`].join('\n');
}
