'use client';

import { RARITY_POINTS, rarityLabel } from '@/game/rarity';
import type { Rarity, SportId } from '@/game/types';
import { RARITY_COLOR } from './RarityBadge';

const PARTICLES: Record<Rarity, number> = { comun: 0, raro: 6, super_raro: 10, especial: 16, legendaria: 24 };

/** Texto "+N RAREZA" que salta sobre la cancha, con partículas según la rareza. */
export function RarityPop({ rarity, sport, name }: { rarity: Rarity; sport: SportId; name: string }) {
  const color = RARITY_COLOR[rarity];
  const count = PARTICLES[rarity];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2;
        const dist = 50 + (i % 3) * 25;
        return (
          <span
            key={i}
            className="particle"
            style={
              {
                left: '50%',
                top: '45%',
                background: i % 2 ? color : '#fff',
                '--dx': `${Math.round(Math.cos(angle) * dist)}px`,
                '--dy': `${Math.round(Math.sin(angle) * dist)}px`,
              } as React.CSSProperties
            }
          />
        );
      })}
      <div className="anim-pop absolute left-1/2 top-[22%] text-center">
        <div
          className="font-pixel text-sm sm:text-base"
          style={{ color, textShadow: '2px 2px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000' }}
        >
          +{RARITY_POINTS[rarity]} {rarityLabel(rarity, sport)}
        </div>
        <div className="mt-1 whitespace-nowrap text-2xl" style={{ textShadow: '2px 2px 0 #000' }}>
          {name}
        </div>
      </div>
    </div>
  );
}
