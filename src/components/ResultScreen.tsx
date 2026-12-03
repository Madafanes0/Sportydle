'use client';

import { useState } from 'react';
import { findQuestion } from '@/data';
import { RARITY_ORDER, rarityLabel } from '@/game/rarity';
import { shareText, type RunState } from '@/game/run';
import type { Question, SportId } from '@/game/types';
import { SPORTS } from '@/game/sports';
import type { SportStats } from '@/lib/stats';
import { SportIcon } from './icons';
import { RARITY_COLOR, RarityBadge } from './RarityBadge';

export function ResultScreen({
  run,
  day,
  stats,
  onAgain,
  onHome,
}: {
  run: RunState;
  day: string | null;
  stats: SportStats;
  onAgain: () => void;
  onHome: () => void;
}) {
  const cfg = SPORTS[run.sport];
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const text = shareText(run, day);
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Cancelado o sin permiso para copiar.
    }
  };

  const noun = run.scores === 1 ? cfg.scoreNoun.one : cfg.scoreNoun.many;

  return (
    <div data-sport={run.sport} className="fixed inset-0 z-40 overflow-y-auto bg-[#0b0814]/80 px-4 py-8 backdrop-blur-sm" role="dialog" aria-modal aria-labelledby="res-title">
      <div className="hd-panel anim-in mx-auto max-w-2xl p-6">
        <div className="flex items-center gap-4">
          <SportIcon sport={run.sport} size={48} />
          <div>
            <p className="text-sm uppercase tracking-widest text-muted">{day ? `Reto diario · ${day}` : 'Práctica'}</p>
            <h2 id="res-title" className="hd-title text-3xl">
              {run.lives <= 0 ? 'Sin vidas' : 'Fin del run'}
            </h2>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 text-center">
          <Big value={run.scores} label={noun} gold />
          <Big value={run.points} label="puntos" />
          <Big value={day ? stats.currentStreak : stats.bestScores} label={day ? 'racha' : `récord ${cfg.scoreNoun.many}`} />
        </div>

        <div className="mt-6 flex flex-wrap gap-4">
          <button className="hd-btn flex-1" onClick={share}>
            {copied ? '¡Copiado!' : 'Compartir'}
          </button>
          <button className="hd-btn ghost flex-1" onClick={onAgain}>
            {day ? 'Práctica' : 'Otra vez'}
          </button>
          <button className="hd-btn ghost flex-1" onClick={onHome}>
            Deportes
          </button>
        </div>

        <h3 className="mt-8 text-sm uppercase tracking-widest text-muted">Tus respuestas y todas las posibles</h3>
        <ol className="mt-3 space-y-3">
          {run.turns.map((t, i) => {
            const q = findQuestion(t.questionId);
            if (!q) return null;
            const given = t.answerIndex !== null ? q.answers[t.answerIndex] : null;
            return (
              <li key={i} className="hd-inset p-3">
                <p className="text-sm text-muted">
                  {i + 1}. {q.prompt}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {given ? (
                    <>
                      <span className="text-xl font-semibold" style={{ color: RARITY_COLOR[given.rarity] }}>
                        {given.name}
                      </span>
                      <RarityBadge rarity={given.rarity} sport={run.sport} />
                      {t.scored && <span className="gradient-text font-bold">★ {cfg.scoreLabel}</span>}
                    </>
                  ) : (
                    <span className="text-xl font-semibold text-bad">⌛ Se acabó el tiempo</span>
                  )}
                </div>
                {t.misses.length > 0 && <p className="mt-1 text-sm text-dim">Intentos que no estaban: {t.misses.join(' · ')}</p>}
                <AllAnswers question={q} sport={run.sport} given={t.answerIndex} />
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Big({ value, label, gold }: { value: number; label: string; gold?: boolean }) {
  return (
    <div className="hd-inset px-2 py-3">
      <div className={`hd-title text-4xl font-bold ${gold ? 'gradient-text' : ''}`}>{value}</div>
      <div className="text-xs uppercase tracking-wider text-muted">{label}</div>
    </div>
  );
}

/** Todas las respuestas válidas de la pregunta, de la más rara a la más común. */
function AllAnswers({ question, sport, given }: { question: Question; sport: SportId; given: number | null }) {
  const groups = [...RARITY_ORDER]
    .reverse()
    .map((rarity) => ({ rarity, answers: question.answers.map((a, i) => ({ a, i })).filter(({ a }) => a.rarity === rarity) }))
    .filter((g) => g.answers.length);
  return (
    <details className="group mt-2" open>
      <summary className="cursor-pointer select-none text-sm font-semibold text-muted hover:text-ink">
        Todas las respuestas ({question.answers.length})
      </summary>
      <div className="mt-2 space-y-2">
        {groups.map(({ rarity, answers }) => (
          <div key={rarity} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="w-28 shrink-0 text-xs font-bold uppercase tracking-wide" style={{ color: RARITY_COLOR[rarity] }}>
              {rarityLabel(rarity, sport)}
            </span>
            <span className="flex flex-1 flex-wrap gap-1.5">
              {answers.map(({ a, i }) => (
                <span
                  key={a.name}
                  className="rounded-sm px-1.5 py-0.5 text-sm"
                  style={
                    i === given
                      ? { background: RARITY_COLOR[rarity], color: '#140f22', fontWeight: 700 }
                      : { background: 'rgba(255,255,255,0.06)', color: 'var(--color-ink)' }
                  }
                >
                  {a.name}
                </span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}
