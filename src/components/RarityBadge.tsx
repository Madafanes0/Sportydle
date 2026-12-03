import { rarityLabel } from '@/game/rarity';
import type { Rarity, SportId } from '@/game/types';

export const RARITY_COLOR: Record<Rarity, string> = {
  comun: 'var(--color-comun)',
  raro: 'var(--color-raro)',
  super_raro: 'var(--color-super-raro)',
  especial: 'var(--color-especial)',
  legendaria: 'var(--legend)',
};

export function RarityBadge({ rarity, sport, size = 'sm' }: { rarity: Rarity; sport: SportId; size?: 'sm' | 'md' }) {
  const dark = rarity === 'especial' || rarity === 'legendaria' || rarity === 'comun';
  return (
    <span
      className={`inline-block whitespace-nowrap border-2 border-black font-pixel uppercase ${
        size === 'md' ? 'px-2 py-1 text-[10px]' : 'px-1.5 py-0.5 text-[8px]'
      }`}
      style={{ background: RARITY_COLOR[rarity], color: dark ? '#111' : '#fff' }}
    >
      {rarityLabel(rarity, sport)}
    </span>
  );
}
