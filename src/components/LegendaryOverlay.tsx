'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { SPORTS } from '@/game/sports';
import type { SportId } from '@/game/types';
import { BALL_PALETTE, BASEBALL, BASKETBALL, RUNNER_A, SOCCER_BALL, Sprite, runnerPalette } from './Sprite';

const BALL = { futbol: SOCCER_BALL, beisbol: BASEBALL, basketball: BASKETBALL };
const DURATION = 2800;

/** Animación a pantalla completa cuando sale la respuesta más rara (CHILENA, HOME RUN, GOL DE CAMPO). */
export function LegendaryOverlay({ sport, name, onDone }: { sport: SportId; name: string; onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, DURATION);
    return () => clearTimeout(t);
  }, [onDone]);

  const label = SPORTS[sport].legendaryLabel;

  // Portal a <body>: si un ancestro tiene transform (p. ej. el temblor), "fixed" dejaría de cubrir la pantalla.
  return createPortal(
    <div
      data-sport={sport}
      className="anim-legend fixed inset-0 z-50 grid cursor-pointer place-items-center bg-black/85"
      onClick={onDone}
      role="alert"
      aria-label={`¡${label}! ${name}`}
    >
      <svg viewBox="0 0 100 100" className="pixelated absolute inset-0 m-auto h-[140vmin] w-[140vmin] opacity-25" aria-hidden>
        <g className="anim-rays">
          {Array.from({ length: 12 }, (_, i) => (
            <polygon key={i} points="50,50 46,-20 54,-20" fill="var(--legend)" transform={`rotate(${i * 30} 50 50)`} />
          ))}
        </g>
      </svg>

      <div className="relative flex w-full max-w-md flex-col items-center px-4 text-center">
        <svg viewBox="0 0 120 60" className="pixelated w-full max-w-sm" aria-hidden>
          {sport === 'futbol' && (
            <>
              <g className="anim-bicycle">
                <Sprite rows={RUNNER_A} palette={runnerPalette('#e63946')} />
              </g>
              <g className="anim-legend-ball">
                <Sprite rows={SOCCER_BALL} palette={BALL_PALETTE} />
              </g>
            </>
          )}
          {sport !== 'futbol' && (
            <>
              <g transform="translate(10 40)">
                <Sprite rows={RUNNER_A} palette={runnerPalette(sport === 'beisbol' ? '#1d3557' : '#6a4c93')} />
              </g>
              <g className="anim-legend-ball">
                <Sprite rows={BALL[sport]} palette={BALL_PALETTE} />
              </g>
            </>
          )}
        </svg>

        <h2
          className="anim-legend-title mt-4 font-pixel text-3xl sm:text-4xl"
          style={{ color: 'var(--legend)', textShadow: '4px 4px 0 #000' }}
        >
          ¡{label}!
        </h2>
        <p className="mt-4 text-4xl" style={{ textShadow: '3px 3px 0 #000' }}>
          {name}
        </p>
        <p className="mt-2 font-pixel text-[10px] text-muted">+16 PTS · RAREZA MÁXIMA</p>
      </div>
    </div>,
    document.body,
  );
}
