import { MAX_LIVES } from '@/game/engine';
import { HEART, Sprite } from './Sprite';

export function Hearts({ lives }: { lives: number }) {
  return (
    <div className="flex gap-1" aria-label={`${lives} de ${MAX_LIVES} vidas`} role="img">
      {Array.from({ length: MAX_LIVES }, (_, i) => (
        <svg key={i} viewBox="0 0 7 6" className="pixelated h-6 w-7">
          <Sprite rows={HEART} palette={{ r: i < lives ? '#ff4d6d' : '#3a3555' }} />
        </svg>
      ))}
    </div>
  );
}
