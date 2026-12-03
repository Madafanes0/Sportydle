import { rarityLabel } from '@/game/rarity';
import type { Rarity, SportId } from '@/game/types';

export const RARITY_COLOR: Record<Rarity, string> = {
  comun: 'var(--color-comun)',
  raro: 'var(--color-raro)',
  super_raro: 'var(--color-super-raro)',
  especial: 'var(--color-especial)',
  legendaria: 'var(--legend)',
};

const DARK_TEXT: Record<Rarity, boolean> = { comun: true, raro: false, super_raro: false, especial: true, legendaria: true };

export function RarityBadge({ rarity, sport, size = 'sm' }: { rarity: Rarity; sport: SportId; size?: 'sm' | 'md' | 'lg' }) {
  const c = RARITY_COLOR[rarity];
  const pad = size === 'lg' ? 'px-3 py-1 text-lg' : size === 'md' ? 'px-2 py-0.5 text-sm' : 'px-1.5 py-px text-xs';
  const fancy = rarity === 'especial' || rarity === 'legendaria';
  return (
    <span
      className={`inline-block whitespace-nowrap font-bold uppercase tracking-wide ${pad} ${fancy ? 'shine' : ''}`}
      style={{
        color: DARK_TEXT[rarity] ? '#140f22' : '#fff',
        background: `linear-gradient(180deg, color-mix(in srgb, ${c} 65%, white), ${c} 55%, color-mix(in srgb, ${c} 70%, black))`,
        boxShadow: '0 -2px 0 0 #0b0814, 0 2px 0 0 #0b0814, -2px 0 0 0 #0b0814, 2px 0 0 0 #0b0814',
        textShadow: DARK_TEXT[rarity] ? '0 1px 0 rgba(255,255,255,0.4)' : '0 1px 0 rgba(0,0,0,0.4)',
      }}
    >
      {rarityLabel(rarity, sport)}
    </span>
  );
}
