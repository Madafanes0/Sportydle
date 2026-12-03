import { findAnswer, normalize } from './matching';
import { RARITY_EMOJI, RARITY_ORDER, RARITY_POINTS, compareRarity } from './rarity';
import { SPORTS } from './sports';
import type { Answer, Question, Rarity, SportId } from './types';

/*
 * Un "run" es una secuencia de preguntas DISTINTAS del mismo deporte.
 * En cada pregunta das UNA respuesta: entre más rara, más avanza tu jugador.
 * Al llegar al final de la cancha anotas (gol, carrera, canasta) y vuelves a salir.
 * Una respuesta que no está no castiga: puedes seguir intentando hasta que se acabe
 * el tiempo de la pregunta (QUESTION_SECONDS). Si se acaba, pierdes una vida y pasas
 * a la siguiente. El run termina sin vidas o, en el reto diario, al acabar las preguntas.
 */

export const MAX_LIVES = 3;
export const DAILY_LENGTH = 8;
export const QUESTION_SECONDS = 20;

export type RunMode = 'daily' | 'practice';
export type RunStatus = 'playing' | 'over';

export interface Turn {
  questionId: string;
  input: string;
  /** Índice de la respuesta en la pregunta, o null si se acabó el tiempo. */
  answerIndex: number | null;
  /** Intentos que no estaban en la lista. */
  misses: string[];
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
  /** Intentos fallidos en la pregunta actual. */
  guesses: string[];
  /** Hora límite (ms epoch) de la pregunta actual; null si el reloj no ha empezado. */
  deadline: number | null;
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
  /** No está en la lista: sigues en la misma pregunta. */
  | { kind: 'wrong'; input: string; repeated: boolean }
  /** Se acabó el tiempo: pierdes una vida y pasas a la siguiente pregunta. */
  | { kind: 'timeout'; at: number }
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
    guesses: [],
    deadline: null,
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
    const key = normalize(input);
    const repeated = run.guesses.some((g) => normalize(g) === key);
    return {
      run: repeated ? run : { ...run, guesses: [...run.guesses, input.trim()] },
      event: { kind: 'wrong', input: input.trim(), repeated },
    };
  }

  const a = question.answers[idx];
  const step = advance(run.sport, from, a.rarity);
  const turn: Turn = {
    questionId: question.id,
    input,
    answerIndex: idx,
    rarity: a.rarity,
    misses: run.guesses,
    from,
    to: step.to,
    scored: step.scored,
  };
  return {
    run: {
      ...run,
      guesses: [],
      deadline: null,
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

/** Arranca el reloj de la pregunta actual (si no estaba corriendo). */
export function startClock(run: RunState, now: number): RunState {
  if (run.status !== 'playing' || run.deadline !== null) return run;
  return { ...run, deadline: now + QUESTION_SECONDS * 1000 };
}

/** Segundos que le quedan a la pregunta actual. */
export function secondsLeft(run: RunState, now: number): number {
  if (run.deadline === null) return QUESTION_SECONDS;
  return Math.max(0, (run.deadline - now) / 1000);
}

/** Se acabó el tiempo de la pregunta: quita una vida y pasa a la siguiente. */
export function timeout(run: RunState, question: Question): { run: RunState; event: AnswerEvent } {
  if (run.status !== 'playing') return { run, event: { kind: 'finished' } };
  if (question.id !== currentQuestionId(run)) throw new Error(`La pregunta ${question.id} no es la actual`);
  const lives = run.lives - 1;
  const outOfQuestions = run.index + 1 >= run.questionIds.length;
  const turn: Turn = {
    questionId: question.id,
    input: '',
    answerIndex: null,
    rarity: null,
    misses: run.guesses,
    from: run.progress,
    to: run.progress,
    scored: false,
  };
  return {
    run: {
      ...run,
      lives,
      index: run.index + 1,
      turns: [...run.turns, turn],
      guesses: [],
      deadline: null,
      status: lives <= 0 || (run.mode === 'daily' && outOfQuestions) ? 'over' : 'playing',
    },
    event: { kind: 'timeout', at: run.progress },
  };
}

/** Completa campos que no existían en runs guardados con versiones anteriores. */
export function migrateRun(run: RunState): RunState {
  return {
    ...run,
    guesses: run.guesses ?? [],
    deadline: run.deadline ?? null,
    turns: run.turns.map((t) => ({ ...t, misses: t.misses ?? [] })),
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
  const line = run.turns.map((t) => (t.rarity ? RARITY_EMOJI[t.rarity] : '⌛') + (t.scored ? sport.emoji : '')).join('');
  const noun = run.scores === 1 ? sport.scoreNoun.one : sport.scoreNoun.many;
  return [header, line || '—', `${run.scores} ${noun} · ${run.points} pts`].join('\n');
}
