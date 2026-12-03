'use client';

import { useEffect, useRef, useState } from 'react';
import { fieldProgress } from '@/game/engine';
import { SPORTS } from '@/game/sports';
import type { SportId } from '@/game/types';
import { playScore, playStep } from '@/lib/sound';
import {
  BALL_PALETTE,
  BASEBALL,
  BASKETBALL,
  RUNNER_A,
  RUNNER_B,
  SOCCER_BALL,
  Sprite,
  runnerPalette,
} from './Sprite';

const W = 160;
const H = 64;
const MOVE_MS = 650;
const SCORE_MS = 1400;

/** Letra del marcador: Goles, Carreras, Canastas. */
const SCORE_LETTER: Record<SportId, string> = { futbol: 'G', beisbol: 'C', basketball: 'K' };

interface Point {
  x: number;
  y: number;
}

/** Posiciones del corredor (esquina sup. izq. del sprite) para cada paso, incluida la anotación. */
function waypoints(sport: SportId): Point[] {
  const steps = SPORTS[sport].stepsPerScore;
  if (sport === 'beisbol') {
    // home → 1ª → 2ª → 3ª → home (vista desde arriba)
    return [
      { x: 76, y: 46 },
      { x: 112, y: 24 },
      { x: 76, y: 2 },
      { x: 40, y: 24 },
      { x: 76, y: 46 },
    ];
  }
  const startX = 6;
  const endX = sport === 'futbol' ? 124 : 122;
  const y = 44;
  return Array.from({ length: steps + 1 }, (_, i) => ({ x: Math.round(startX + ((endX - startX) * i) / steps), y }));
}

export function FieldScene({ sport, foundCount }: { sport: SportId; foundCount: number }) {
  const cfg = SPORTS[sport];
  const points = waypoints(sport);
  const initial = fieldProgress(foundCount, cfg.stepsPerScore);

  const [pos, setPos] = useState(initial.step);
  const [instant, setInstant] = useState(true);
  const [moving, setMoving] = useState(false);
  const [scoring, setScoring] = useState(false);
  const [scores, setScores] = useState(initial.scores);
  const prevCount = useRef(foundCount);
  const timers = useRef<number[]>([]);
  const posRef = useRef(pos);
  posRef.current = pos;

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

    if (foundCount === prevCount.current) return;
    const grew = foundCount > prevCount.current;
    prevCount.current = foundCount;
    const p = fieldProgress(foundCount, cfg.stepsPerScore);

    clear();
    if (!grew) {
      // Nueva partida: volver a la salida sin animación.
      setInstant(true);
      setPos(p.step);
      setScores(p.scores);
      setScoring(false);
      setMoving(false);
      return;
    }

    // Cada respuesta correcta, sin importar la rareza, avanza al jugador.
    const target = p.justScored ? cfg.stepsPerScore : p.step;
    const run = () => {
      setInstant(false);
      setMoving(true);
      setPos(target);
      playStep();
      later(() => setMoving(false), MOVE_MS);
      if (!p.justScored) return;
      later(() => {
        setScoring(true);
        setScores(p.scores);
        playScore();
      }, MOVE_MS);
      later(() => {
        setScoring(false);
        setInstant(true);
        setPos(0);
      }, MOVE_MS + SCORE_MS);
    };

    setScores(p.scores - (p.justScored ? 1 : 0));
    if (posRef.current === cfg.stepsPerScore) {
      // Llegó otro acierto en plena anotación: corta la celebración, vuelve a la
      // salida sin animación y desde ahí avanza (en vez de correr hacia atrás).
      setScoring(false);
      setInstant(true);
      setPos(0);
      later(run, 40);
    } else {
      run();
    }
    return undefined;
  }, [foundCount, cfg.stepsPerScore]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const at = points[pos];
  const runnerStyle: React.CSSProperties = {
    transform: `translate(${at.x}px, ${at.y}px)`,
    transition: instant ? 'none' : `transform ${MOVE_MS}ms steps(10)`,
  };
  const jersey = sport === 'futbol' ? '#e63946' : sport === 'beisbol' ? '#1d3557' : '#6a4c93';

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="pixelated block h-auto w-full"
        role="img"
        aria-label={`Avance: paso ${pos} de ${cfg.stepsPerScore}. Anotaciones: ${scores}`}
      >
        {sport === 'futbol' && <SoccerField />}
        {sport === 'beisbol' && <BaseballDiamond />}
        {sport === 'basketball' && <BasketballCourt />}

        {/* Corredor */}
        <g style={runnerStyle} className={moving ? 'running' : undefined}>
          <Sprite rows={RUNNER_A} palette={runnerPalette(jersey)} className="frame-a" />
          <Sprite rows={RUNNER_B} palette={runnerPalette(jersey)} className="frame-b" />
          {sport === 'futbol' && !scoring && <Sprite rows={SOCCER_BALL} palette={BALL_PALETTE} x={8} y={8} />}
          {sport === 'basketball' && !scoring && (
            <Sprite rows={BASKETBALL} palette={BALL_PALETTE} x={8} y={6} className="dribble" />
          )}
        </g>

        {/* Animaciones de anotación */}
        {scoring && sport === 'futbol' && (
          <g className="anim-soccer-shot">
            <Sprite rows={SOCCER_BALL} palette={BALL_PALETTE} />
          </g>
        )}
        {scoring && sport === 'basketball' && (
          <g className="anim-hoop-shot">
            <Sprite rows={BASKETBALL} palette={BALL_PALETTE} />
          </g>
        )}
        {scoring && sport === 'beisbol' && (
          <g>
            <rect x={70} y={56} width={20} height={2} fill="#c9a37a" className="anim-flash" />
          </g>
        )}

        {scoring && (
          <text
            x={W / 2}
            y={sport === 'beisbol' ? 36 : 22}
            textAnchor="middle"
            className="anim-score"
            style={{ font: '10px var(--font-press)', fill: '#fff', stroke: '#000', strokeWidth: 2, paintOrder: 'stroke' }}
          >
            {cfg.scoreLabel}
          </text>
        )}

        {/* Marcador de anotaciones */}
        <g>
          <rect x={2} y={2} width={34} height={10} fill="#000" opacity={0.6} />
          <text x={5} y={10} style={{ font: '7px var(--font-press)', fill: '#fff' }}>
            {SCORE_LETTER[sport]}:{scores}
          </text>
        </g>
      </svg>
      {scoring && <div className="pointer-events-none absolute inset-0 bg-white anim-flash" />}
    </div>
  );
}

function SoccerField() {
  const stripes = Array.from({ length: 10 }, (_, i) => (
    <rect key={i} x={i * 16} y={0} width={16} height={H} fill={i % 2 ? '#2f9e44' : '#37b24d'} />
  ));
  return (
    <g>
      {stripes}
      {/* líneas */}
      <rect x={0} y={6} width={W} height={1} fill="#fff" />
      <rect x={0} y={H - 4} width={W} height={1} fill="#fff" />
      <rect x={40} y={6} width={1} height={H - 10} fill="#fff" />
      <rect x={128} y={18} width={1} height={34} fill="#fff" />
      <rect x={128} y={18} width={32} height={1} fill="#fff" />
      <rect x={128} y={51} width={32} height={1} fill="#fff" />
      {/* portería con red */}
      <rect x={150} y={24} width={10} height={30} fill="#d0d0d0" opacity={0.35} />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={`n${i}`} x={150} y={26 + i * 4} width={10} height={1} fill="#e9ecef" opacity={0.7} />
      ))}
      <rect x={150} y={24} width={2} height={30} fill="#fff" />
      <rect x={150} y={24} width={10} height={2} fill="#fff" />
    </g>
  );
}

function BaseballDiamond() {
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill="#2f9e44" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={0} y={i * 8} width={W} height={4} fill="#37b24d" />
      ))}
      {/* tierra del diamante */}
      <polygon points="80,4 120,32 80,60 40,32" fill="#c9a37a" />
      <polygon points="80,14 106,32 80,50 54,32" fill="#37b24d" />
      {/* líneas de base */}
      <polygon points="80,4 120,32 80,60 40,32" fill="none" stroke="#fff" strokeWidth={1} />
      {/* montículo */}
      <rect x={78} y={30} width={4} height={4} fill="#b08463" />
      {/* bases */}
      <rect x={116} y={29} width={6} height={6} fill="#fff" />
      <rect x={77} y={1} width={6} height={6} fill="#fff" />
      <rect x={37} y={29} width={6} height={6} fill="#fff" />
      <polygon points="77,56 83,56 83,59 80,62 77,59" fill="#fff" />
    </g>
  );
}

function BasketballCourt() {
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill="#c98a4b" />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x={0} y={i * 8 + 4} width={W} height={1} fill="#a86f38" />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={`v${i}`} x={(i * 29) % W} y={(i % 8) * 8 + 4} width={1} height={8} fill="#a86f38" />
      ))}
      <rect x={0} y={H - 4} width={W} height={1} fill="#fff" />
      <rect x={80} y={6} width={1} height={H - 10} fill="#fff" />
      {/* zona */}
      <rect x={118} y={30} width={42} height={30} fill="#b5492a" opacity={0.7} />
      <rect x={118} y={30} width={1} height={30} fill="#fff" />
      {/* tablero y aro */}
      <rect x={156} y={4} width={2} height={H - 8} fill="#555" />
      <rect x={152} y={8} width={4} height={18} fill="#f4f1de" />
      <rect x={152} y={8} width={4} height={18} fill="none" stroke="#111" strokeWidth={1} />
      <rect x={144} y={22} width={8} height={2} fill="#ff6b35" />
      {/* red */}
      <rect x={145} y={24} width={1} height={5} fill="#fff" />
      <rect x={148} y={24} width={1} height={6} fill="#fff" />
      <rect x={151} y={24} width={1} height={5} fill="#fff" />
    </g>
  );
}
