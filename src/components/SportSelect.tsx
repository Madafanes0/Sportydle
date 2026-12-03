'use client';

import { SPORTS, SPORT_IDS } from '@/game/sports';
import type { SportId } from '@/game/types';
import { liveStreak, type SportStats } from '@/lib/stats';
import { BALL_PALETTE, BASEBALL, BASKETBALL, SOCCER_BALL, Sprite } from './Sprite';

const BALL = { futbol: SOCCER_BALL, beisbol: BASEBALL, basketball: BASKETBALL };

export function SportSelect({
  stats,
  today,
  dailyDone,
  onPick,
}: {
  stats: Record<SportId, SportStats>;
  today: string;
  dailyDone: Record<SportId, boolean>;
  onPick: (sport: SportId, mode: 'daily' | 'practice') => void;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-12">
      <p className="mb-6 text-center text-2xl text-muted">
        Elige un deporte y nombra todas las respuestas que puedas. ¡Las más raras valen más!
      </p>

      <div className="grid gap-6 sm:grid-cols-3">
        {SPORT_IDS.map((id) => {
          const s = SPORTS[id];
          const st = stats[id];
          const streak = liveStreak(st, today);
          return (
            <div key={id} data-sport={id} className="px-box flex flex-col overflow-hidden">
              {/* "Cartucho" */}
              <div className="relative border-b-4 border-black p-3 text-center sm:p-4" style={{ background: 'var(--sport)' }}>
                <div className="absolute inset-x-6 top-0 h-2 bg-black/30" />
                <svg viewBox="0 0 4 4" className="pixelated mx-auto my-2 h-10 w-10 drop-shadow-[4px_4px_0_#000] sm:h-16 sm:w-16">
                  <Sprite rows={BALL[id]} palette={BALL_PALETTE} />
                </svg>
                <h2 className="font-pixel text-sm text-white" style={{ textShadow: '2px 2px 0 #000' }}>
                  {s.name}
                </h2>
              </div>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex justify-between text-xl text-muted">
                  <span>Racha: <b className="text-ink">{streak}</b></span>
                  <span>Mejor: <b className="text-ink">{st.bestScore}</b></span>
                </div>
                <div className="text-lg text-muted">
                  Rareza máx.: <span style={{ color: 'var(--legend)' }}>{s.legendaryLabel}</span>
                </div>
                <button className="px-btn mt-auto" onClick={() => onPick(id, 'daily')}>
                  {dailyDone[id] ? 'Ver resultado' : 'Reto diario'}
                </button>
                <button className="px-btn secondary" onClick={() => onPick(id, 'practice')}>
                  Práctica
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="px-box mt-10 p-4">
        <h3 className="mb-3 font-pixel text-xs">Rarezas</h3>
        <ul className="grid gap-2 text-xl sm:grid-cols-2">
          <li><span className="text-comun">■</span> Común · 1 pt</li>
          <li><span className="text-raro">■</span> Raro · 2 pts</li>
          <li><span className="text-super-raro">■</span> Super Raro · 4 pts</li>
          <li><span className="text-especial">■</span> Especial · 8 pts</li>
          <li className="sm:col-span-2">
            <span className="text-[#39ff14]">■</span> CHILENA / <span className="text-[#ff3b3b]">■</span> HOME RUN /{' '}
            <span className="text-[#ff8c1a]">■</span> GOL DE CAMPO · 16 pts
          </li>
        </ul>
        <p className="mt-3 text-lg text-muted">Tienes 3 vidas. Cada error quita una. Cada acierto hace avanzar a tu jugador.</p>
      </div>
    </div>
  );
}
