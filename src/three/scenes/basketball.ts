import { SPORTS } from '@/game/sports';
import { idlePose, keyframes, pose, runPose, type Pose } from '../pose';
import { type Clip, type Frame, type SportDirector, type V3, arc, lerp, smooth } from './common';

/*
 * Duela de 28 x 15 m a lo largo de x, aro en +x.
 * Progreso 0..100 → x de -11 a 6 (100 = posición de tiro).
 */

export const RIM: V3 = [12.43, 3.05, 0];
const BALL_R = 0.12;
const FACING = Math.PI / 2;

const xOf = (p: number) => -11 + p * 0.17;
const zOf = (x: number) => 1.4 * Math.sin(x * 0.35);
const posOf = (x: number): V3 => [x, 0, zOf(x)];

function cam(p: V3, mode: 'side' | 'close' | 'hoop' = 'side'): Frame['cam'] {
  if (mode === 'close') return { pos: [p[0] - 1.5, 2.4, p[2] + 5.5], look: [p[0] + 1.5, 1.6, p[2]] };
  if (mode === 'hoop') return { pos: [p[0] - 2, 3.6, p[2] + 8], look: [RIM[0] - 1.5, 2.4, 0] };
  return { pos: [p[0] - 2.5, 4.2, p[2] + 10.5], look: [p[0] + 2.5, 1.4, p[2] * 0.5] };
}

/**
 * Bote con la mano derecha (que en la escena queda hacia +z). El balón baja al piso
 * y regresa; la mano lo acompaña: lo empuja hacia abajo, espera abajo a que suba y
 * vuelve a subir con él. Devuelve la posición del balón y la pose del brazo derecho.
 */
const HAND_LOW = 0.86;
const HAND_HIGH = 1.02;
const ARM_HIGH = { rArm: 0.3, rFore: 0.75, rArmZ: 0.38 };
const ARM_LOW = { rArm: 0.12, rFore: 0.12, rArmZ: 0.32 };

function dribble(p: V3, t: number, period = 0.42): { ball: V3; arm: Partial<Pose> } {
  const ph = (t / period) % 1;
  const top = HAND_HIGH - BALL_R - 0.02;
  const ballY = BALL_R + (top - BALL_R) * Math.abs(Math.cos(ph * Math.PI));
  const handY = Math.min(HAND_HIGH, Math.max(HAND_LOW, ballY + BALL_R + 0.02));
  const m = (handY - HAND_LOW) / (HAND_HIGH - HAND_LOW);
  return {
    ball: [p[0] + 0.3, ballY, p[2] + 0.42],
    arm: {
      rArm: lerp(ARM_LOW.rArm, ARM_HIGH.rArm, m),
      rFore: lerp(ARM_LOW.rFore, ARM_HIGH.rFore, m),
      rArmZ: lerp(ARM_LOW.rArmZ, ARM_HIGH.rArmZ, m),
    },
  };
}

function dribbleRun(x0: number, x1: number, spin: boolean): Clip {
  const dist = Math.max(0.01, x1 - x0);
  const duration = 0.6 + dist / 5.5 + (spin ? 0.5 : 0);
  return {
    duration,
    banner: spin ? { text: SPORTS.basketball.specialMoves.especial!, tone: 'trick' } : undefined,
    sample: (t) => {
      const u = t / duration;
      const x = lerp(x0, x1, smooth(u) * 0.7 + u * 0.3);
      const p = posOf(x);
      const spinning = spin && u > 0.35 && u < 0.65;
      const su = spinning ? (u - 0.35) / 0.3 : 0;
      const d = dribble(p, t);
      if (spinning) {
        return {
          pos: p,
          facing: FACING - smooth(su) * Math.PI * 2,
          pose: pose({ hipsY: 0.85, lean: 0.35, lThigh: 0.5, lShin: 0.8, rThigh: -0.3, rShin: 0.6, rArm: 0.9, lArm: 0.9, rFore: 1.4, lFore: 1.4, lArmZ: 0.4, rArmZ: 0.4 }),
          ball: [p[0], 1.05, p[2]],
          cam: cam(p, 'close'),
          camSpeed: 3,
        };
      }
      return {
        pos: p,
        facing: FACING,
        pose: runPose((x - x0) * 2.8, 0.85, { ...d.arm, lArm: 0.5, lFore: 1.2 }),
        ball: d.ball,
        cam: cam(p),
      };
    },
  };
}

function jumpShot(x0: number): Clip {
  const duration = 2.7;
  const release = 0.75;
  const flight = 0.9;
  return {
    duration,
    sample: (t) => {
      const p = posOf(x0);
      const jump = Math.max(0, Math.sin(clamp01((t - 0.35) / 0.8) * Math.PI)) * 0.7;
      const pz = keyframes(
        [
          [0, idlePose(0)],
          [0.35, pose({ hipsY: 0.75, lean: 0.25, lThigh: 0.7, lShin: 1.2, rThigh: 0.7, rShin: 1.2, rArm: 1.3, lArm: 1.3, rFore: 1.6, lFore: 1.6 })],
          [release, pose({ hipsY: 0.95, lean: -0.05, rArm: 2.8, lArm: 2.6, rFore: 0.35, lFore: 0.8, lArmZ: 0, rArmZ: 0, head: -0.25 })],
          [1.3, pose({ hipsY: 0.93, rArm: 2.7, lArm: 0.4, rFore: 0.9, head: -0.2 })],
          [2.7, idlePose(0)],
        ],
        t,
      );
      const hand: V3 = [p[0] + 0.25, 2.25 + jump, p[2]];
      let ball: V3;
      if (t < 0.35) ball = [p[0] + 0.3, 1.0, p[2]];
      else if (t < release) ball = lerp3v([p[0] + 0.3, 1.0, p[2]], hand, (t - 0.35) / (release - 0.35));
      else {
        const u = (t - release) / flight;
        if (u < 1) ball = arc(hand, [RIM[0], RIM[1] + 0.05, RIM[2]], 1.5, u);
        else {
          const d = Math.min(1, (u - 1) * 1.6);
          ball = [RIM[0] - 0.2 * d, lerp(RIM[1], BALL_R, d * d), 0.1 * d];
        }
      }
      return { pos: p, facing: FACING, lift: jump, pose: pz, ball, cam: cam(p, t > release ? 'hoop' : 'side'), camSpeed: 2 };
    },
  };
}

function dunk(x0: number): Clip {
  const duration = 3.1;
  const take = 0.9;
  const air = 0.55;
  const hang = 0.7;
  const start = posOf(x0);
  const launch: V3 = [9.6, 0, 0];
  const atRim: V3 = [RIM[0] - 0.55, 0, 0];
  return {
    duration,
    banner: { text: SPORTS.basketball.specialMoves.legendaria!, tone: 'trick' },
    sample: (t) => {
      if (t < take) {
        const u = t / take;
        const p: V3 = [lerp(start[0], launch[0], u), 0, lerp(start[2], 0, u)];
        const d = dribble(p, t, 0.3);
        return { pos: p, facing: FACING, pose: runPose(u * 14, 1, d.arm), ball: d.ball, cam: cam(p, 'hoop'), camSpeed: 3 };
      }
      if (t < take + air + hang) {
        const u = Math.min(1, (t - take) / air);
        const p: V3 = [lerp(launch[0], atRim[0], u), 0, 0];
        const lift = Math.sin(u * Math.PI * 0.5) * 1.55;
        const hanging = t > take + air;
        const ball: V3 = hanging
          ? [RIM[0], lerp(RIM[1], 1.2, Math.min(1, (t - take - air) / 0.35)), 0]
          : [p[0] + 0.3, 1.0 + lift + 1.6 * u, 0.15];
        return {
          pos: p,
          facing: FACING,
          lift,
          pose: pose({ hipsY: 0.95, lean: hanging ? -0.1 : 0.1, head: -0.35, rArm: 3.0, lArm: hanging ? 3.0 : 1.4, rFore: 0.1, lFore: 0.3, lThigh: 0.9, lShin: 1.4, rThigh: 0.2, rShin: 0.6 }),
          ball,
          cam: { pos: [RIM[0] - 4, 3.6, 5.5], look: [RIM[0] - 0.6, 2.7, 0] },
          camSpeed: 3.5,
        };
      }
      // Baja del aro.
      const u = (t - take - air - hang) / (duration - take - air - hang);
      const lift = Math.max(0, 1.55 * (1 - u * 2.5));
      return {
        pos: atRim,
        facing: FACING,
        lift,
        pose: keyframes([[0, pose({ rArm: 3, lArm: 3, lThigh: 0.6, lShin: 1, head: -0.3 })], [0.5, pose({ lArm: 2.8, rArm: 0.3, lArmZ: 0.3, head: -0.2 })], [1, idlePose(0)]], u),
        ball: [RIM[0] - 0.3, Math.max(BALL_R, 1.2 * (1 - u * 2)), 0.2],
        cam: { pos: [RIM[0] - 4.5, 3, 6], look: [RIM[0] - 0.8, 1.8, 0] },
        camSpeed: 2,
      };
    },
  };
}

function celebrate(after: number, scoredBy: 'shot' | 'dunk'): Clip {
  const duration = 1.4;
  const at = scoredBy === 'dunk' ? RIM[0] - 0.55 : xOf(100);
  return {
    duration,
    banner: { text: SPORTS.basketball.scoreLabel, tone: 'score' },
    sample: (t) => {
      const p = posOf(at);
      const j = Math.abs(Math.sin(t * Math.PI * 2)) * 0.25;
      return {
        pos: [p[0], 0, scoredBy === 'dunk' ? 0 : p[2]],
        facing: Math.PI,
        lift: j,
        pose: pose({ lArm: 0.4, rArm: 2.6, rFore: 0.2, lArmZ: 0.7, head: -0.1, lThigh: j, lShin: j * 1.5 }),
        ball: null,
        cam: cam(p, 'close'),
        camSpeed: 2,
      };
    },
  };
  void after;
}

function steal(progress: number): Clip {
  const p = posOf(xOf(progress));
  return {
    duration: 1.8,
    banner: { text: '¡TE ROBARON!', tone: 'bad' },
    sample: (t) => {
      const ballAway: V3 = [p[0] + 3, BALL_R, p[2] + 4];
      const ball: V3 =
        t < 0.9 ? arc([p[0] + 0.35, 0.9, p[2] + 0.38], ballAway, 0.4, t / 0.9) : arc(ballAway, [p[0] + 0.35, 1.0, p[2] + 0.38], 0.8, (t - 0.9) / 0.9);
      return {
        pos: p,
        facing: FACING,
        pose: keyframes(
          [
            [0, idlePose(0)],
            [0.4, pose({ lean: 0.7, hipsY: 0.75, lThigh: 0.5, lShin: 1.0, rArm: 1.5, lArm: 1.2, rArmZ: 0.5 })],
            [1.0, pose({ lean: 0.4, hipsY: 0.85, lArm: 0.5, rArm: 0.9 })],
            [1.8, idlePose(0)],
          ],
          t,
        ),
        ball,
        cam: cam(p, 'close'),
        camSpeed: 2,
      };
    },
  };
}

function idle(progress: number, time: number): Frame {
  const p = posOf(xOf(progress));
  const d = dribble(p, time, 0.55);
  return { pos: p, facing: FACING, pose: { ...idlePose(time), ...d.arm, lean: 0.15, hipsY: 0.9 }, ball: d.ball, cam: cam(p) };
}

function clamp01(t: number) {
  return Math.max(0, Math.min(1, t));
}
function lerp3v(a: V3, b: V3, t: number): V3 {
  const u = clamp01(t);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

export const basketballDirector: SportDirector = {
  idle,
  clips(event) {
    if (event.kind === 'wrong') return [steal(event.at)];
    const x0 = xOf(event.from);
    const x1 = xOf(event.to);
    const clips: Clip[] = [dribbleRun(x0, x1, event.rarity === 'especial')];
    if (event.scored) {
      if (event.rarity === 'legendaria') clips.push(dunk(x1), celebrate(event.after, 'dunk'));
      else clips.push(jumpShot(x1), celebrate(event.after, 'shot'));
    }
    return clips;
  },
};
