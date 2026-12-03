/*
 * Poses del muñeco. Ángulos en radianes con convención "hacia adelante = positivo"
 * (el muñeco mira hacia +z local). `applyPose` traduce a rotaciones de three.js.
 */

export interface Pose {
  /** Altura de la cadera (m). */
  hipsY: number;
  /** Inclinación del torso hacia adelante. */
  lean: number;
  /** Giro del torso (y) y de la cadera. */
  twist: number;
  hipsTwist: number;
  /** Ladeo del cuerpo (z). */
  tilt: number;
  head: number;
  lThigh: number;
  lShin: number;
  rThigh: number;
  rShin: number;
  /** Apertura lateral de cada pierna (z): positivo = cruza hacia la otra pierna. */
  lThighZ: number;
  rThighZ: number;
  lArm: number;
  lFore: number;
  rArm: number;
  rFore: number;
  /** Apertura lateral de brazos (z): positivo = hacia afuera. */
  lArmZ: number;
  rArmZ: number;
}

export const NEUTRAL: Pose = {
  hipsY: 0.95,
  lean: 0.05,
  twist: 0,
  hipsTwist: 0,
  tilt: 0,
  head: 0,
  lThigh: 0,
  lShin: 0.05,
  rThigh: 0,
  rShin: 0.05,
  lThighZ: 0,
  rThighZ: 0,
  lArm: 0,
  lFore: 0.25,
  rArm: 0,
  rFore: 0.25,
  lArmZ: 0.12,
  rArmZ: 0.12,
};

export function pose(p: Partial<Pose>): Pose {
  return { ...NEUTRAL, ...p };
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const out = { ...a };
  for (const k of Object.keys(a) as (keyof Pose)[]) out[k] = a[k] + (b[k] - a[k]) * t;
  return out;
}

/** Interpola entre una lista de poses clave [t, pose] (t de 0 a 1). */
export function keyframes(frames: [number, Pose][], t: number): Pose {
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, p1] = frames[i];
    const [t0, p0] = frames[i - 1];
    if (t <= t1) return lerpPose(p0, p1, ease((t - t0) / (t1 - t0 || 1)));
  }
  return frames[frames.length - 1][1];
}

export function ease(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

export function clamp01(t: number) {
  return Math.max(0, Math.min(1, t));
}

/** Ciclo de carrera. `phase` en radianes; `intensity` 0..1 (trote → sprint). */
export function runPose(phase: number, intensity = 1, overrides: Partial<Pose> = {}): Pose {
  const s = Math.sin(phase);
  const k = intensity;
  return {
    ...NEUTRAL,
    hipsY: 0.93 + 0.05 * Math.abs(Math.cos(phase)) * k,
    lean: 0.12 + 0.18 * k,
    twist: 0.12 * s * k,
    hipsTwist: -0.08 * s * k,
    head: -0.1 * k,
    rThigh: 0.85 * s * k,
    lThigh: -0.85 * s * k,
    rShin: 0.25 + 1.1 * k * Math.max(0, -Math.sin(phase - 0.6)),
    lShin: 0.25 + 1.1 * k * Math.max(0, Math.sin(phase - 0.6)),
    rArm: -0.75 * s * k,
    lArm: 0.75 * s * k,
    rFore: 1.2,
    lFore: 1.2,
    lArmZ: 0.15,
    rArmZ: 0.15,
    ...overrides,
  };
}

export function idlePose(time: number): Pose {
  const b = Math.sin(time * 2.2);
  return pose({ hipsY: 0.94 + 0.008 * b, lean: 0.06 + 0.01 * b, lArm: 0.05, rArm: 0.05, lFore: 0.35, rFore: 0.35, head: -0.03 });
}
