'use client';

import { useCallback, useMemo, useState } from 'react';
import { QUESTIONS } from '@/data';
import { dailyQuestionIds, dateKey, practiceQuestionIds } from '@/game/dailySeed';
import { DAILY_LENGTH, extendQuestions, migrateRun, newRun, type RunMode, type RunState } from '@/game/run';
import { SPORT_IDS } from '@/game/sports';
import type { SportId } from '@/game/types';
import { isMuted, setMuted } from '@/lib/sound';
import { getStats, recordBest, recordDaily, type SportStats } from '@/lib/stats';
import { keys, load, save } from '@/lib/storage';
import { ResultScreen } from './ResultScreen';
import { RunScreen } from './RunScreen';
import { SportSelect } from './SportSelect';

type Screen = { kind: 'select' } | { kind: 'run'; run: RunState; nonce: number };

/** El reto de hoy: lo guardado si coincide con las preguntas de hoy, o uno nuevo. */
function loadDaily(sport: SportId, today: string): RunState {
  const ids = dailyQuestionIds(QUESTIONS[sport], sport, today, DAILY_LENGTH);
  const saved = load<RunState | null>(keys.daily(sport, today), null);
  if (saved && saved.mode === 'daily' && saved.questionIds?.join() === ids.join()) return migrateRun(saved);
  return newRun(sport, 'daily', ids);
}

export default function App() {
  const today = useMemo(() => dateKey(), []);
  const [screen, setScreen] = useState<Screen>({ kind: 'select' });
  const [finished, setFinished] = useState<RunState | null>(null);
  const [muted, setMutedState] = useState(isMuted());
  const [stats, setStats] = useState(() => Object.fromEntries(SPORT_IDS.map((s) => [s, getStats(s)])) as Record<SportId, SportStats>);

  const dailyDone = useMemo(
    () => Object.fromEntries(SPORT_IDS.map((s) => [s, loadDaily(s, today).status === 'over'])) as Record<SportId, boolean>,
    // Se recalcula al volver al menú.
    [today, screen.kind],
  );

  const start = (sport: SportId, mode: RunMode) => {
    const run = mode === 'daily' ? loadDaily(sport, today) : newRun(sport, 'practice', practiceQuestionIds(QUESTIONS[sport]));
    setFinished(null);
    setScreen({ kind: 'run', run, nonce: Date.now() });
  };

  const current = screen.kind === 'run' ? screen.run : null;

  const onChange = useCallback(
    (run: RunState) => {
      if (run.mode === 'daily') save(keys.daily(run.sport, today), run);
    },
    [today],
  );

  const onNeedMoreQuestions = useCallback((run: RunState) => {
    if (run.questionIds.length - run.index > 2) return run;
    const last = run.questionIds[run.questionIds.length - 1];
    return extendQuestions(run, practiceQuestionIds(QUESTIONS[run.sport], last));
  }, []);

  const onFinished = useCallback(
    (run: RunState) => {
      const legends = run.turns.filter((t) => t.rarity === 'legendaria').length;
      let next = recordBest(run.sport, run.scores, run.points, legends);
      if (run.mode === 'daily') next = recordDaily(run.sport, today);
      setStats((s) => ({ ...s, [run.sport]: next }));
      setFinished(run);
    },
    [today],
  );

  const toggleMute = () => {
    setMuted(!muted);
    setMutedState(!muted);
  };

  const home = () => {
    setFinished(null);
    setScreen({ kind: 'select' });
  };

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-4">
        <button onClick={home} className="hd-title text-2xl font-bold" aria-label="Sportydle, volver al menú">
          {screen.kind === 'run' ? (
            <>
              <span className="gradient-text">SPORTY</span>DLE
            </>
          ) : (
            <span className="text-base text-muted">⚽ ⚾ 🏀 🏈</span>
          )}
        </button>
        <div className="flex items-center gap-4">
          {screen.kind === 'run' && (
            <button className="hd-btn ghost small" onClick={home}>
              ← Menú
            </button>
          )}
          <button className="hd-btn ghost small" onClick={toggleMute} aria-pressed={!muted} aria-label={muted ? 'Activar sonido' : 'Silenciar'}>
            {muted ? '♪ Off' : '♪ On'}
          </button>
        </div>
      </header>

      {screen.kind === 'select' && <SportSelect stats={stats} today={today} dailyDone={dailyDone} onPick={start} />}

      {screen.kind === 'run' && (
        <RunScreen
          key={screen.nonce}
          initial={screen.run}
          onChange={onChange}
          onNeedMoreQuestions={onNeedMoreQuestions}
          onFinished={onFinished}
        />
      )}

      {current && finished && (
        <ResultScreen
          run={finished}
          day={finished.mode === 'daily' ? today : null}
          stats={stats[finished.sport]}
          onAgain={() => start(finished.sport, 'practice')}
          onHome={home}
        />
      )}
    </div>
  );
}
