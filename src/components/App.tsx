'use client';

import { useCallback, useMemo, useState } from 'react';
import { QUESTIONS } from '@/data';
import { dailyQuestion, dateKey, randomQuestion } from '@/game/dailySeed';
import { isOver, newGame, score, type GameState } from '@/game/engine';
import { SPORT_IDS } from '@/game/sports';
import type { Question, SportId } from '@/game/types';
import { isMuted, setMuted } from '@/lib/sound';
import { getStats, recordDaily, type SportStats } from '@/lib/stats';
import { keys, load, save } from '@/lib/storage';
import { GameScreen } from './GameScreen';
import { ResultScreen } from './ResultScreen';
import { SportSelect } from './SportSelect';

type Screen =
  | { kind: 'select' }
  | { kind: 'game'; mode: 'daily' | 'practice'; question: Question; initial: GameState; nonce: number };

function loadDaily(question: Question, today: string): GameState {
  const saved = load<GameState | null>(keys.daily(question.sport, today), null);
  return saved && saved.questionId === question.id ? saved : newGame(question);
}

export default function App() {
  const today = useMemo(() => dateKey(), []);
  const [screen, setScreen] = useState<Screen>({ kind: 'select' });
  const [current, setCurrent] = useState<GameState | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [muted, setMutedState] = useState(isMuted());
  const [stats, setStats] = useState(() =>
    Object.fromEntries(SPORT_IDS.map((s) => [s, getStats(s)])) as Record<SportId, SportStats>,
  );

  const dailyDone = useMemo(
    () =>
      Object.fromEntries(
        SPORT_IDS.map((s) => [s, isOver(loadDaily(dailyQuestion(QUESTIONS[s], s, today), today))]),
      ) as Record<SportId, boolean>,
    // Se recalcula al volver al menú.
    [today, screen.kind],
  );

  const start = (sport: SportId, mode: 'daily' | 'practice', excludeId?: string) => {
    const question = mode === 'daily' ? dailyQuestion(QUESTIONS[sport], sport, today) : randomQuestion(QUESTIONS[sport], excludeId);
    const initial = mode === 'daily' ? loadDaily(question, today) : newGame(question);
    setCurrent(initial);
    setShowResults(false);
    setScreen({ kind: 'game', mode, question, initial, nonce: Date.now() });
  };

  const game = screen.kind === 'game' ? screen : null;

  const onChange = useCallback(
    (state: GameState) => {
      setCurrent(state);
      if (game?.mode === 'daily') save(keys.daily(game.question.sport, today), state);
    },
    [game, today],
  );

  const onFinished = useCallback(
    (state: GameState) => {
      if (!game || game.mode !== 'daily') return;
      const q = game.question;
      const legends = state.found.filter((i) => q.answers[i].rarity === 'legendaria').length;
      const next = recordDaily(q.sport, today, score(state, q), legends);
      setStats((s) => ({ ...s, [q.sport]: next }));
    },
    [game, today],
  );

  const openResults = useCallback(() => setShowResults(true), []);

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  return (
    <div data-sport={game?.question.sport} className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-5">
        <button
          onClick={() => setScreen({ kind: 'select' })}
          className="font-pixel text-lg tracking-tight sm:text-2xl"
          style={{ textShadow: '3px 3px 0 #000' }}
          aria-label="Sportydle, volver al menú"
        >
          <span style={{ color: 'var(--color-especial)' }}>SPORTY</span>
          <span style={{ color: 'var(--legend)' }}>DLE</span>
        </button>
        <div className="flex items-center gap-3">
          {game && (
            <button className="px-btn secondary whitespace-nowrap !px-3 !py-2 !text-[10px]" onClick={() => setScreen({ kind: 'select' })}>
              ← Menú
            </button>
          )}
          <button
            className="px-btn secondary whitespace-nowrap !px-3 !py-2 !text-[10px]"
            onClick={toggleMute}
            aria-pressed={!muted}
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? '♪ OFF' : '♪ ON'}
          </button>
        </div>
      </header>

      {screen.kind === 'select' && (
        <SportSelect stats={stats} today={today} dailyDone={dailyDone} onPick={(s, m) => start(s, m)} />
      )}

      {game && (
        <GameScreen
          key={`${game.question.id}-${game.nonce}`}
          question={game.question}
          mode={game.mode}
          initialState={game.initial}
          onChange={onChange}
          onFinished={onFinished}
          onShowResults={openResults}
        />
      )}

      {game && current && showResults && (
        <ResultScreen
          state={current}
          question={game.question}
          day={game.mode === 'daily' ? today : null}
          stats={game.mode === 'daily' ? stats[game.question.sport] : null}
          onPractice={() => start(game.question.sport, 'practice', game.question.id)}
          onHome={() => {
            setShowResults(false);
            setScreen({ kind: 'select' });
          }}
          onClose={() => setShowResults(false)}
        />
      )}
    </div>
  );
}
