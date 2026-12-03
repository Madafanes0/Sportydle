import type { Rarity } from '@/game/types';
import type { Pose } from '../pose';

export type V3 = [number, number, number];

/** Lo que se dibuja en un instante: muñeco, balón y cámara. */
export interface Frame {
  pos: V3;
  /** Rotación y del muñeco (0 = mira hacia +z). */
  facing: number;
  /** Rotación x del cuerpo completo (barridas, volteretas). */
  bodyPitch?: number;
  /** Elevación extra del cuerpo (saltos). */
  lift?: number;
  pose: Pose;
  ball: V3 | null;
  bat?: boolean;
  /** Otro jugador en escena (el defensa en fútbol americano). */
  rival?: { pos: V3; facing: number; pose: Pose; bodyPitch?: number; lift?: number };
  cam: { pos: V3; look: V3 };
  /** Velocidad de la cámara (más alto = la sigue más pegada). */
  camSpeed?: number;
}

export interface Clip {
  duration: number;
  /** Texto grande que aparece al empezar el clip (¡RABONA!, ¡GOOOL!…). */
  banner?: { text: string; tone: 'trick' | 'score' | 'bad' };
  sample: (t: number) => Frame;
}

export type SceneEvent =
  | { id: number; kind: 'correct'; from: number; to: number; scored: boolean; after: number; rarity: Rarity }
  | { id: number; kind: 'wrong'; at: number };

export interface SportDirector {
  idle: (progress: number, time: number) => Frame;
  clips: (event: SceneEvent) => Clip[];
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add3 = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const smooth = (t: number) => {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
};

/** Punto a distancia `d` hacia donde mira `facing`, con desplazamiento lateral `side` (+ = izquierda del muñeco). */
export function ahead(pos: V3, facing: number, d: number, side = 0, y = pos[1]): V3 {
  return [pos[0] + Math.sin(facing) * d + Math.cos(facing) * side, y, pos[2] + Math.cos(facing) * d - Math.sin(facing) * side];
}

/** Trayectoria parabólica entre dos puntos con altura máxima `apex` sobre el más alto. */
export function arc(from: V3, to: V3, apex: number, u: number): V3 {
  const t = clamp(u, 0, 1);
  const base = lerp3(from, to, t);
  base[1] += 4 * apex * t * (1 - t);
  return base;
}

export function facingTo(from: V3, to: V3) {
  return Math.atan2(to[0] - from[0], to[2] - from[2]);
}

/** Une varios clips en uno solo, por si hace falta tratarlos como una unidad. */
export function holdClip(frame: Frame, duration: number, banner?: Clip['banner']): Clip {
  return { duration, banner, sample: () => frame };
}
