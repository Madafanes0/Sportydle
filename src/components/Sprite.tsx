import { memo } from 'react';

export type Palette = Record<string, string>;

/**
 * Dibuja un sprite a partir de filas de texto: cada carácter es un píxel y
 * '.' es transparente. Los colores salen de `palette`.
 */
export const Sprite = memo(function Sprite({
  rows,
  palette,
  x = 0,
  y = 0,
  className,
}: {
  rows: string[];
  palette: Palette;
  x?: number;
  y?: number;
  className?: string;
}) {
  const rects: React.ReactNode[] = [];
  rows.forEach((row, ry) => {
    // Junta píxeles contiguos del mismo color en un solo rect.
    let start = 0;
    for (let rx = 1; rx <= row.length; rx++) {
      if (rx === row.length || row[rx] !== row[start]) {
        const ch = row[start];
        if (ch !== '.' && palette[ch]) {
          rects.push(<rect key={`${ry}-${start}`} x={x + start} y={y + ry} width={rx - start} height={1} fill={palette[ch]} />);
        }
        start = rx;
      }
    }
  });
  return <g className={className}>{rects}</g>;
});

// ---------- Sprites (8 x 12) ----------

const HEAD = ['..hhhh..', '.hhhhhh.', '.hssss..', '.ssesse.', '..ssss..'];

export const RUNNER_A = [
  ...HEAD,
  '.jjjjjj.',
  'sjjjjjjs',
  '..jjjj..',
  '..pppp..',
  '.pp..pp.',
  '.k....k.',
  'kk.....k',
];

export const RUNNER_B = [...HEAD, '.jjjjjj.', '.sjjjjs.', '..jjjj..', '..pppp..', '...pp...', '...kk...', '..kkk...'];

export const SOCCER_BALL = ['.ww.', 'wbbw', 'wbbw', '.ww.'];
export const BASEBALL = ['.ww.', 'wrww', 'wwrw', '.ww.'];
export const BASKETBALL = ['.oo.', 'obbo', 'oboo', '.oo.'];

export const HEART = ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];

export const BALL_PALETTE: Palette = { w: '#ffffff', b: '#111111', r: '#e23b3b', o: '#f08a24' };

export function runnerPalette(jersey: string, shorts = '#f4f1de'): Palette {
  return { h: '#3b2416', s: '#e0a878', e: '#111111', j: jersey, p: shorts, k: '#111111' };
}
