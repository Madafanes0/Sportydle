'use client';

import { RARITY_ORDER, RARITY_POINTS, rarityLabel } from '@/game/rarity';
import { DAILY_LENGTH } from '@/game/run';
import { SPORTS, SPORT_IDS } from '@/game/sports';
import type { SportId } from '@/game/types';
import { liveStreak, type SportStats } from '@/lib/stats';
import { SportIcon } from './icons';
import { RARITY_COLOR } from './RarityBadge';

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
    <div className="mx-auto w-full max-w-7xl px-4 pb-16">
      <section className="mb-10 text-center">
        <h1 className="hd-title text-5xl font-bold sm:text-7xl">
          <span className="gradient-text">SPORTY</span>DLE
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-muted sm:text-xl">
          Responde preguntas distintas en cada run. Entre más rara tu respuesta, más avanza tu jugador hasta anotar.
        </p>
      </section>

      <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-4">
        {SPORT_IDS.map((id) => {
          const s = SPORTS[id];
          const st = stats[id];
          return (
            <article key={id} data-sport={id} className="hd-panel flex flex-col overflow-hidden">
              <div
                className="relative flex flex-col items-center gap-2 px-4 pb-5 pt-6"
                style={{
                  background:
                    'radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--sport) 70%, white) 0%, var(--sport) 40%, var(--sport-2) 100%)',
                  boxShadow: 'inset 0 -3px 0 rgba(0,0,0,0.35)',
                }}
              >
                <div className="anim-glow">
                  <SportIcon sport={id} size={72} />
                </div>
                <h2 className="hd-title text-center text-3xl font-bold">{s.name}</h2>
              </div>

              <div className="flex flex-1 flex-col gap-4 p-5">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Mini label="racha" value={liveStreak(st, today)} />
                  <Mini label={`récord ${s.scoreNoun.many}`} value={st.bestScores} />
                  <Mini label="récord pts" value={st.bestPoints} />
                </div>

                <ul className="space-y-1 text-sm">
                  {[...RARITY_ORDER].reverse().map((r) => (
                    <li key={r} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span className="inline-block h-3 w-3" style={{ background: RARITY_COLOR[r], boxShadow: '0 0 0 2px #0b0814' }} />
                        <span style={{ color: RARITY_COLOR[r] }}>{rarityLabel(r, id)}</span>
                      </span>
                      <span className="text-dim">
                        +{s.unit(s.gains[r])} · {RARITY_POINTS[r]} pts
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex flex-col gap-4 pt-2">
                  <button className="hd-btn" onClick={() => onPick(id, 'daily')}>
                    {dailyDone[id] ? 'Ver resultado de hoy' : `Reto diario · ${DAILY_LENGTH} preguntas`}
                  </button>
                  <button className="hd-btn ghost" onClick={() => onPick(id, 'practice')}>
                    Práctica sin fin
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <section className="hd-panel mx-auto mt-12 max-w-3xl p-5 text-muted">
        <h3 className="hd-title mb-2 text-xl text-ink">Cómo se juega</h3>
        <ul className="list-inside list-disc space-y-1">
          <li>Cada pregunta es distinta. Das una sola respuesta.</li>
          <li>Entre más rara la respuesta, más avanza tu jugador. Al llegar a la meta anotas.</li>
          <li>Las rarezas altas activan jugadas especiales: rabona, flick up de tacón, home run, clavada, hurdle…</li>
          <li>Si tu respuesta no está en la lista, sigue intentando: tienes 20 segundos por pregunta.</li>
          <li>Tienes 3 vidas: se pierde una cada vez que se acaba el tiempo.</li>
        </ul>
      </section>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="hd-inset px-1 py-2">
      <div className="hd-title text-xl font-bold">{value}</div>
      <div className="text-[10px] uppercase leading-tight text-muted">{label}</div>
    </div>
  );
}
