'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { giveUp, guess, isOver, score, type GameState } from '@/game/engine';
import { RARITY_ORDER } from '@/game/rarity';
import { SPORTS } from '@/game/sports';
import type { Question, Rarity } from '@/game/types';
import { playCorrect, playGameOver, playSoft, playWrong } from '@/lib/sound';
import { FieldScene } from './FieldScene';
import { Hearts } from './Hearts';
import { LegendaryOverlay } from './LegendaryOverlay';
import { RARITY_COLOR, RarityBadge } from './RarityBadge';
import { RarityPop } from './RarityPop';

interface Pop {
  id: number;
  rarity: Rarity;
  name: string;
}

/** Reinicia una animación CSS aunque la clase ya esté puesta. */
function restartAnim(el: HTMLElement | null, cls: string) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

type Message = { tone: 'bad' | 'info'; text: string } | null;

export function GameScreen({
  question,
  mode,
  initialState,
  onChange,
  onFinished,
  onShowResults,
}: {
  question: Question;
  mode: 'daily' | 'practice';
  initialState: GameState;
  onChange: (state: GameState) => void;
  onFinished: (state: GameState) => void;
  onShowResults: () => void;
}) {
  const sport = question.sport;
  const [state, setState] = useState(initialState);
  const [text, setText] = useState('');
  const [pop, setPop] = useState<Pop | null>(null);
  const [legend, setLegend] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const popId = useRef(0);
  const wasOver = useRef(isOver(initialState));

  useEffect(() => {
    onChange(state);
    if (isOver(state) && !wasOver.current) {
      wasOver.current = true;
      onFinished(state);
      playGameOver(state.status === 'won');
    }
  }, [state, onChange, onFinished]);

  // Muestra los resultados al terminar, dejando que acabe la animación en curso.
  useEffect(() => {
    if (!isOver(state) || legend) return;
    const t = window.setTimeout(onShowResults, isOver(initialState) ? 0 : 1600);
    return () => clearTimeout(t);
  }, [state, legend, onShowResults, initialState]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const { state: next, result } = guess(state, question, text);
    switch (result.kind) {
      case 'correct': {
        const { rarity, name } = result.answer;
        setState(next);
        setPop({ id: ++popId.current, rarity, name });
        setMessage(null);
        setText('');
        playCorrect(rarity);
        if (rarity === 'legendaria') setLegend(name);
        if (rarity === 'especial' || rarity === 'legendaria') restartAnim(screenRef.current, 'anim-shake');
        break;
      }
      case 'duplicate':
        setMessage({ tone: 'info', text: `Ya tienes a ${result.answer.name}` });
        setText('');
        playSoft();
        break;
      case 'repeated_wrong':
        setMessage({ tone: 'info', text: 'Ya intentaste eso' });
        setText('');
        playSoft();
        break;
      case 'wrong':
        setState(next);
        setMessage({ tone: 'bad', text: `✗ "${text.trim()}" no está en la lista` });
        setText('');
        restartAnim(inputRef.current, 'anim-shake');
        playWrong();
        break;
      default:
        break;
    }
    inputRef.current?.focus();
  };

  const onGiveUp = () => {
    if (!confirmGiveUp) {
      setConfirmGiveUp(true);
      window.setTimeout(() => setConfirmGiveUp(false), 3000);
      return;
    }
    setState((s) => giveUp(s));
  };

  const closeLegend = useCallback(() => setLegend(null), []);
  const over = isOver(state);
  const found = [...state.found].reverse();

  const remaining = RARITY_ORDER.map((r) => {
    const total = question.answers.filter((a) => a.rarity === r).length;
    const got = state.found.filter((i) => question.answers[i].rarity === r).length;
    return { r, total, got };
  }).filter((x) => x.total > 0);

  return (
    <div ref={screenRef} className="mx-auto w-full max-w-3xl px-4 pb-12">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="font-pixel text-[10px] uppercase text-muted">
          {SPORTS[sport].emoji} {SPORTS[sport].name} · {mode === 'daily' ? 'Reto diario' : 'Práctica'}
        </span>
        <Hearts lives={state.lives} />
      </div>

      <div className="px-box mb-4 p-4">
        <h1 className="text-3xl leading-tight sm:text-4xl">{question.prompt}</h1>
      </div>

      <div className="px-box relative mb-4 overflow-hidden p-1">
        <FieldScene sport={sport} foundCount={state.found.length} />
        {pop && <RarityPop key={pop.id} rarity={pop.rarity} sport={sport} name={pop.name} />}
      </div>

      {!over ? (
        <form onSubmit={submit} className="flex gap-3">
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="px-input"
            placeholder="Escribe una respuesta..."
            autoFocus
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Tu respuesta"
          />
          <button className="px-btn shrink-0" type="submit" disabled={!text.trim()}>
            OK
          </button>
        </form>
      ) : (
        <button className="px-btn w-full" onClick={onShowResults}>
          Ver resultados
        </button>
      )}

      <p
        className="mt-2 min-h-7 text-xl"
        style={{ color: message?.tone === 'bad' ? 'var(--color-bad)' : 'var(--color-muted)' }}
        role="status"
        aria-live="polite"
      >
        {message?.text ?? ''}
      </p>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="font-pixel text-xs">
          {state.found.length}/{question.answers.length} · {score(state, question)} PTS
        </div>
        {!over && (
          <button className="font-pixel text-[10px] uppercase text-muted underline-offset-4 hover:text-bad hover:underline" onClick={onGiveUp}>
            {confirmGiveUp ? '¿Seguro? Toca otra vez' : 'Rendirse'}
          </button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" aria-label="Encontradas por rareza">
        {remaining.map(({ r, total, got }) => (
          <span
            key={r}
            className="border-2 border-black bg-panel px-2 text-lg"
            style={{ color: RARITY_COLOR[r] }}
            title={`${got} de ${total}`}
          >
            ■ {got}/{total}
          </span>
        ))}
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {found.map((i) => {
          const a = question.answers[i];
          return (
            <li
              key={a.name}
              className="flex items-center justify-between gap-2 border-4 border-black bg-panel px-3 py-1"
              style={{ borderLeftColor: RARITY_COLOR[a.rarity], borderLeftWidth: 10 }}
            >
              <span className="truncate text-2xl">{a.name}</span>
              <RarityBadge rarity={a.rarity} sport={sport} />
            </li>
          );
        })}
      </ul>

      {legend && <LegendaryOverlay sport={sport} name={legend} onDone={closeLegend} />}
    </div>
  );
}
