'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findQuestion } from '@/data';
import { rarityLabel } from '@/game/rarity';
import {
  MAX_LIVES,
  QUESTION_SECONDS,
  answer,
  currentQuestionId,
  endRun,
  rarestAnswers,
  secondsLeft,
  startClock,
  timeout,
  type AnswerEvent,
  type RunState,
} from '@/game/run';
import { SPORTS } from '@/game/sports';
import type { Question } from '@/game/types';
import { playCorrect, playScore, playSoft, playWrong } from '@/lib/sound';
import type { Banner } from '@/three/SportScene';
import type { SceneEvent } from '@/three/scenes/common';
import { Hearts, SportIcon } from './icons';
import { RARITY_COLOR, RarityBadge } from './RarityBadge';

const SportScene = dynamic(() => import('@/three/SportScene').then((m) => m.SportScene), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-muted anim-blink">Cargando estadio…</div>,
});

interface Reveal {
  question: Question;
  event: AnswerEvent;
}

export function RunScreen({
  initial,
  onChange,
  onNeedMoreQuestions,
  onFinished,
}: {
  initial: RunState;
  onChange: (run: RunState) => void;
  onNeedMoreQuestions: (run: RunState) => RunState;
  onFinished: (run: RunState) => void;
}) {
  const sport = initial.sport;
  const cfg = SPORTS[sport];
  const [run, setRun] = useState(initial);
  const [text, setText] = useState('');
  const [sceneEvent, setSceneEvent] = useState<SceneEvent | null>(null);
  const [animating, setAnimating] = useState(false);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [banner, setBanner] = useState<(Banner & { key: number }) | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [miss, setMiss] = useState<{ text: string; repeated: boolean; key: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [sceneReady, setSceneReady] = useState(false);
  const onReady = useCallback(() => setSceneReady(true), []);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const eventId = useRef(0);
  const finishedRef = useRef(initial.status === 'over');

  const qid = currentQuestionId(run);
  const question = qid ? findQuestion(qid) : undefined;

  useEffect(() => onChange(run), [run, onChange]);

  // Si el run ya venía terminado (reto diario de hoy), muestra el resultado directo.
  useEffect(() => {
    if (initial.status === 'over') onFinished(initial);
  }, [initial, onFinished]);

  const shake = () => {
    const el = formRef.current;
    if (!el) return;
    el.classList.remove('anim-shake');
    void el.offsetWidth;
    el.classList.add('anim-shake');
  };

  /** Aplica un turno terminado (acierto o tiempo agotado): animación y siguiente pregunta. */
  const commit = (q: Question, next: RunState, event: AnswerEvent) => {
    const id = ++eventId.current;
    if (event.kind === 'correct') {
      playCorrect(event.rarity);
      setSceneEvent({ id, kind: 'correct', from: event.from, to: event.to, scored: event.scored, after: event.after, rarity: event.rarity });
    } else {
      playWrong();
      setSceneEvent({ id, kind: 'wrong', at: run.progress });
    }
    setReveal({ question: q, event });
    setMiss(null);
    setText('');
    setAnimating(true);
    setRun(next.status === 'playing' && next.mode === 'practice' ? onNeedMoreQuestions(next) : next);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!question || animating || run.status !== 'playing') return;
    const { run: next, event } = answer(run, question, text);
    if (event.kind === 'empty' || event.kind === 'finished') {
      playSoft();
      return;
    }
    if (event.kind === 'wrong') {
      // No está en la lista: sigues en la misma pregunta mientras quede tiempo.
      playWrong();
      shake();
      setMiss({ text: event.input, repeated: event.repeated, key: Date.now() });
      setText('');
      setRun(next);
      return;
    }
    commit(question, next, event);
  };

  // Reloj de la pregunta: arranca cuando se muestra y al llegar a 0 cuenta como fallo.
  const clockActive = sceneReady && !!question && !animating && run.status === 'playing';
  useEffect(() => {
    if (clockActive && run.deadline === null) setRun((r) => startClock(r, Date.now()));
  }, [clockActive, run.deadline]);

  useEffect(() => {
    if (!clockActive) return;
    const t = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(t);
  }, [clockActive]);

  const left = secondsLeft(run, now);
  useEffect(() => {
    if (clockActive && question && run.deadline !== null && left <= 0) {
      const { run: next, event } = timeout(run, question);
      commit(question, next, event);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clockActive, left, run.deadline]);

  const onDone = useCallback(
    (id: number) => {
      if (id !== eventId.current) return;
      setAnimating(false);
      setRun((r) => {
        if (r.status === 'over' && !finishedRef.current) {
          finishedRef.current = true;
          window.setTimeout(() => onFinished(r), 400);
        }
        return r;
      });
    },
    [onFinished],
  );

  const onBanner = useCallback((b: Banner) => {
    setBanner({ ...b, key: Date.now() });
    if (b.tone === 'score') playScore();
  }, []);

  useEffect(() => {
    if (!animating) inputRef.current?.focus();
  }, [animating]);

  const finishNow = () => {
    if (!confirmEnd) {
      setConfirmEnd(true);
      window.setTimeout(() => setConfirmEnd(false), 3000);
      return;
    }
    const ended = endRun(run);
    setRun(ended);
    finishedRef.current = true;
    onFinished(ended);
  };

  // Durante la animación la barra muestra a dónde llega el jugador; al terminar, la posición real.
  const shown = animating && reveal?.event.kind === 'correct' ? reveal.event.to : run.progress;
  const pct = cfg.track === 'bases' ? (shown / cfg.length) * 100 : shown;
  const total = run.mode === 'daily' ? run.questionIds.length : null;
  const showQuestion = !animating && question;

  return (
    <div data-sport={sport} className="mx-auto w-full max-w-4xl px-4 pb-16">
      {/* HUD */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <SportIcon sport={sport} size={36} />
          <div>
            <div className="hd-title text-xl font-bold leading-none">{cfg.name}</div>
            <div className="text-sm text-muted">
              {run.mode === 'daily' ? 'Reto diario' : 'Práctica'} · Pregunta {Math.min(run.index + (animating ? 0 : 1), total ?? Infinity)}
              {total ? `/${total}` : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Stat label={run.scores === 1 ? cfg.scoreNoun.one : cfg.scoreNoun.many} value={run.scores} highlight />
          <Stat label="pts" value={run.points} />
          <Hearts lives={run.lives} max={MAX_LIVES} />
        </div>
      </div>

      {/* Escena 3D */}
      <div className="hd-panel scene-frame relative aspect-[4/3] overflow-hidden sm:aspect-[16/9]">
        <SportScene sport={sport} progress={run.progress} event={sceneEvent} onDone={onDone} onBanner={onBanner} onReady={onReady} />

        {/* Barra de avance */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center gap-2 sm:inset-x-5 sm:bottom-4">
          <div className="hd-inset relative h-3 flex-1 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 transition-[width] duration-700"
              style={{ width: `${Math.min(100, pct)}%`, background: 'linear-gradient(90deg, var(--sport-2), var(--sport), #fff)' }}
            />
            {cfg.track === 'bases' &&
              [1, 2, 3].map((b) => <div key={b} className="absolute inset-y-0 w-[3px] bg-black/60" style={{ left: `${(b / 4) * 100}%` }} />)}
          </div>
          <span className="hd-title text-sm">{cfg.track === 'bases' ? 'HOME' : sport === 'nfl' ? 'END ZONE' : 'META'}</span>
        </div>

        {banner && (
          <div
            key={banner.key}
            className="anim-banner pointer-events-none absolute left-1/2 top-[42%] whitespace-nowrap text-center"
            onAnimationEnd={() => setBanner(null)}
          >
            <div
              className={`hd-title text-4xl font-bold sm:text-6xl ${banner.tone === 'bad' ? '' : 'gradient-text'}`}
              style={
                banner.tone === 'bad'
                  ? { color: 'var(--color-bad)' }
                  : banner.tone === 'score'
                    ? { backgroundImage: 'linear-gradient(180deg,#fff,#b8ffd2 50%,#2fd27a)' }
                    : undefined
              }
            >
              {banner.text}
            </div>
          </div>
        )}

        {reveal && reveal.event.kind === 'correct' && animating && (
          <div className="anim-pop pointer-events-none absolute left-1/2 top-4 text-center" key={eventId.current}>
            <RarityBadge rarity={reveal.event.rarity} sport={sport} size="lg" />
            <div className="hd-title mt-2 text-lg">
              +{cfg.unit(reveal.event.gain)}
            </div>
          </div>
        )}
      </div>

      {/* Pregunta / respuesta */}
      <div className="hd-panel mt-6 p-5">
        {showQuestion ? (
          <div className="anim-in" key={question.id}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm uppercase tracking-widest text-muted">Pregunta {run.index + 1}</p>
              <Timer left={run.deadline === null ? QUESTION_SECONDS : left} />
            </div>
            <h2 className="hd-title mt-1 text-2xl leading-tight sm:text-3xl">{question.prompt}</h2>
            <form ref={formRef} onSubmit={submit} className="mt-4 flex gap-4">
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="hd-input"
                placeholder="Tu respuesta… (entre más rara, más avanzas)"
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Tu respuesta"
              />
              <button className="hd-btn shrink-0" type="submit" disabled={!text.trim()}>
                {cfg.track === 'bases' ? 'Batear' : sport === 'futbol' ? 'Patear' : sport === 'nfl' ? 'Correr' : 'Tirar'}
              </button>
            </form>
            {miss ? (
              <p key={miss.key} className="anim-in mt-3 font-semibold text-bad" role="status">
                {miss.repeated ? `Ya intentaste “${miss.text}”.` : `“${miss.text}” no está en la lista.`} Sigue intentando.
              </p>
            ) : null}
            {run.guesses.length > 0 && (
              <p className="mt-1 text-sm text-dim">Intentos: {run.guesses.join(' · ')}</p>
            )}
          </div>
        ) : reveal ? (
          <RevealCard reveal={reveal} sport={sport} />
        ) : (
          <p className="text-muted">Fin del run.</p>
        )}

        {showQuestion && reveal && <PrevLine reveal={reveal} sport={sport} />}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <TurnStrip run={run} />
          {run.status === 'playing' && (
            <button className="text-sm uppercase tracking-wider text-dim hover:text-bad" onClick={finishNow}>
              {confirmEnd ? '¿Seguro? Toca otra vez' : 'Terminar run'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Timer({ left }: { left: number }) {
  const pct = (left / QUESTION_SECONDS) * 100;
  const urgent = left <= 5;
  return (
    <div className="flex items-center gap-2" aria-label={`${Math.ceil(left)} segundos`}>
      <div className="hd-inset relative h-2.5 w-28 overflow-hidden sm:w-40">
        <div
          className="absolute inset-y-0 left-0 transition-[width] duration-100 ease-linear"
          style={{ width: `${pct}%`, background: urgent ? 'var(--color-bad)' : 'linear-gradient(90deg, var(--sport-2), var(--sport))' }}
        />
      </div>
      <span className={`w-8 text-right font-bold tabular-nums ${urgent ? 'text-bad anim-blink' : 'text-ink'}`}>{Math.ceil(left)}s</span>
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="text-center leading-none">
      <div className={`hd-title text-2xl font-bold ${highlight ? 'gradient-text' : ''}`}>{value}</div>
      <div className="text-xs uppercase text-muted">{label}</div>
    </div>
  );
}

/** Lo que pasó con la respuesta (mientras corre la animación). */
function RevealCard({ reveal, sport }: { reveal: Reveal; sport: Question['sport'] }) {
  const { event, question } = reveal;
  const best = rarestAnswers(question);
  return (
    <div className="anim-in">
      <p className="text-sm uppercase tracking-widest text-muted">{question.prompt}</p>
      {event.kind === 'correct' ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="hd-title text-3xl" style={{ color: RARITY_COLOR[event.rarity] }}>
            {event.answer.name}
          </span>
          <RarityBadge rarity={event.rarity} sport={sport} size="md" />
        </div>
      ) : (
        <div className="hd-title mt-2 text-3xl text-bad">⌛ Se acabó el tiempo</div>
      )}
      <p className="mt-3 text-muted">
        {best.length === 1 ? 'La más rara' : 'Las más raras'} ({rarityLabel(best[0].rarity, sport)})
        {best.length > 4 ? ', por ejemplo' : ''}:{' '}
        <span style={{ color: RARITY_COLOR[best[0].rarity] }}>
          {best
            .slice(0, 4)
            .map((a) => a.name)
            .join(', ')}
        </span>
        {best.length > 4 && <> y {best.length - 4} más</>}
      </p>
    </div>
  );
}

function PrevLine({ reveal, sport }: { reveal: Reveal; sport: Question['sport'] }) {
  const best = rarestAnswers(reveal.question)[0];
  const e = reveal.event;
  return (
    <p className="mt-3 text-sm text-dim">
      Anterior: {e.kind === 'correct' ? <span style={{ color: RARITY_COLOR[e.rarity] }}>{e.answer.name}</span> : <span className="text-bad">se acabó el tiempo</span>}
      {' · '}
      {e.kind === 'correct' && e.rarity === best.rarity ? (
        <>¡era de las más raras! ({rarityLabel(best.rarity, sport)})</>
      ) : (
        <>
          la más rara era <span style={{ color: RARITY_COLOR[best.rarity] }}>{best.name}</span> ({rarityLabel(best.rarity, sport)})
        </>
      )}
    </p>
  );
}

function TurnStrip({ run }: { run: RunState }) {
  const total = run.mode === 'daily' ? run.questionIds.length : Math.max(run.turns.length + 1, 8);
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Historial del run">
      {Array.from({ length: total }, (_, i) => {
        const t = run.turns[i];
        const color = t ? (t.rarity ? RARITY_COLOR[t.rarity] : 'var(--color-bad)') : 'transparent';
        return (
          <span
            key={i}
            className="grid h-5 w-5 place-items-center text-[11px] font-bold"
            style={{
              background: t ? color : 'rgba(255,255,255,0.06)',
              boxShadow: '0 -2px 0 0 #0b0814, 0 2px 0 0 #0b0814, -2px 0 0 0 #0b0814, 2px 0 0 0 #0b0814',
              color: '#140f22',
            }}
            title={t ? (t.rarity ?? 'tiempo agotado') : 'pendiente'}
          >
            {t?.scored ? '★' : t && !t.rarity ? '⌛' : ''}
          </span>
        );
      })}
    </div>
  );
}
