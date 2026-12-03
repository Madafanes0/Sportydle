'use client';

import { useState } from 'react';
import { maxScore, score, shareText, type GameState } from '@/game/engine';
import { RARITY_EMOJI, RARITY_ORDER, rarityLabel } from '@/game/rarity';
import type { Question } from '@/game/types';
import type { SportStats } from '@/lib/stats';
import { RARITY_COLOR, RarityBadge } from './RarityBadge';

const TITLES = { won: '¡PERFECTO!', lost: 'SIN VIDAS', gave_up: 'FIN DEL JUEGO', playing: '' };

export function ResultScreen({
  state,
  question,
  day,
  stats,
  onPractice,
  onHome,
  onClose,
}: {
  state: GameState;
  question: Question;
  day: string | null;
  stats: SportStats | null;
  onPractice: () => void;
  onHome: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const found = new Set(state.found);
  const pts = score(state, question);

  const share = async () => {
    const text = shareText(state, question, day);
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // El usuario canceló o el navegador no permite copiar.
    }
  };

  const byRarity = [...RARITY_ORDER].reverse().map((r) => ({
    rarity: r,
    answers: question.answers.map((a, i) => ({ a, i })).filter(({ a }) => a.rarity === r),
  }));

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-black/75 px-4 py-6" role="dialog" aria-modal aria-labelledby="result-title">
      <div className="px-box mx-auto max-w-xl p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="result-title" className="font-pixel text-lg" style={{ color: state.status === 'won' ? 'var(--color-especial)' : undefined }}>
            {TITLES[state.status]}
          </h2>
          <button className="font-pixel text-xs text-muted hover:text-ink" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3 text-center">
          <Stat label="Puntos" value={`${pts}`} sub={`de ${maxScore(question)}`} />
          <Stat label="Respuestas" value={`${state.found.length}`} sub={`de ${question.answers.length}`} />
          <Stat label="Racha" value={stats ? `${stats.currentStreak}` : '—'} sub={stats ? `máx ${stats.maxStreak}` : 'práctica'} />
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-1 text-2xl" aria-label="Tus respuestas por rareza">
          {state.found.map((i) => (
            <span key={i}>{RARITY_EMOJI[question.answers[i].rarity]}</span>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button className="px-btn flex-1" onClick={share}>
            {copied ? '¡Copiado!' : 'Compartir'}
          </button>
          <button className="px-btn secondary flex-1" onClick={onPractice}>
            Práctica
          </button>
          <button className="px-btn secondary flex-1" onClick={onHome}>
            Deportes
          </button>
        </div>

        <h3 className="mt-6 font-pixel text-[10px] text-muted">Todas las respuestas</h3>
        <div className="mt-3 space-y-4">
          {byRarity.map(({ rarity, answers }) =>
            answers.length ? (
              <div key={rarity}>
                <div className="mb-1 flex items-center gap-2">
                  <RarityBadge rarity={rarity} sport={question.sport} />
                  <span className="text-lg text-muted">
                    {answers.filter(({ i }) => found.has(i)).length}/{answers.length}
                  </span>
                </div>
                <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xl">
                  {answers.map(({ a, i }) => (
                    <li
                      key={a.name}
                      style={found.has(i) ? { color: RARITY_COLOR[rarity] } : undefined}
                      className={found.has(i) ? '' : 'text-[#5d5880] line-through decoration-1'}
                      title={found.has(i) ? `Encontrada · ${rarityLabel(rarity, question.sport)}` : 'No encontrada'}
                    >
                      {a.name}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="border-4 border-black bg-panel-2 p-2">
      <div className="font-pixel text-lg">{value}</div>
      <div className="text-lg text-muted">{sub}</div>
      <div className="font-pixel text-[8px] uppercase text-muted">{label}</div>
    </div>
  );
}
