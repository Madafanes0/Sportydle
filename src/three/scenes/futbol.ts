import { SPORTS } from '@/game/sports';
import { idlePose, keyframes, pose, runPose } from '../pose';
import { type Clip, type Frame, type SportDirector, type V3, ahead, arc, clamp, lerp, smooth } from './common';

/*
 * Cancha de 105 x 68 m a lo largo del eje x. El jugador ataca hacia +x.
 * Progreso 0..100 → x de -40 a 40 (100 = zona de tiro, a ~12 m de la portería).
 */

export const GOAL_X = 52.5;
const BALL_R = 0.11;

const xOf = (p: number) => -40 + p * 0.8;
const zOf = (x: number) => 3.2 * Math.sin(x * 0.09);
const posOf = (x: number): V3 => [x, 0, zOf(x)];
const facingAt = (x: number) => Math.atan2(1, 3.2 * 0.09 * Math.cos(x * 0.09));

function followCam(p: V3, mode: 'follow' | 'close' | 'goal' = 'follow'): Frame['cam'] {
  if (mode === 'close') return { pos: [p[0] - 3.6, 1.9, p[2] + 3.4], look: [p[0] + 1.2, 1.1, p[2]] };
  if (mode === 'goal') return { pos: [p[0] - 6, 3.4, p[2] + 5.5], look: [GOAL_X, 1.3, 0] };
  return { pos: [p[0] - 5.2, 2.9, p[2] + 4.6], look: [p[0] + 3, 0.95, p[2]] };
}

function ballAtFeet(p: V3, facing: number, dist = 0.5): V3 {
  return ahead([p[0], BALL_R, p[2]], facing, dist);
}

/** Carrera conduciendo el balón de x0 a x1. */
function runClip(x0: number, x1: number, opts: { cam?: 'follow' | 'close' } = {}): Clip {
  const dist = Math.max(0.01, x1 - x0);
  const duration = 0.7 + dist / 12;
  return {
    duration,
    sample: (t) => {
      const u = t / duration;
      // Acelera al principio y frena al final.
      const s = smooth(u) * 0.6 + u * 0.4;
      const x = lerp(x0, x1, s);
      const p = posOf(x);
      const f = facingAt(x);
      const traveled = (x - x0) * 1.0;
      const speedFactor = clamp(Math.min(u * 4, (1 - u) * 4), 0.35, 1);
      const touch = Math.sin(Math.PI * ((traveled / 3.6) % 1));
      return {
        pos: p,
        facing: f,
        pose: runPose(traveled * (Math.PI * 2) / 2.1, speedFactor),
        ball: ballAtFeet(p, f, 0.45 + 0.85 * touch * speedFactor),
        cam: followCam(p, opts.cam),
      };
    },
  };
}

/** Rabona: la pierna derecha cruza por detrás de la izquierda y se pasa el balón hacia adelante. */
function rabonaClip(x0: number): Clip {
  const duration = 1.9;
  const kick = 0.62;
  const landX = x0 + 6.4;
  const stand = pose({ lean: 0.2, lThigh: 0.15, lShin: 0.35, rThigh: -0.2, rShin: 0.4, lArmZ: 0.6, rArmZ: 0.5 });
  const wind = pose({
    lean: 0.15,
    twist: -0.35,
    hipsTwist: -0.2,
    lThigh: 0.25,
    lShin: 0.35,
    rThigh: -0.75,
    rShin: 1.2,
    rThighZ: 0.15,
    lArmZ: 1.0,
    rArmZ: 0.7,
    lArm: 0.3,
    tilt: -0.08,
  });
  const strike = pose({
    lean: 0.05,
    twist: 0.4,
    hipsTwist: 0.35,
    tilt: 0.12,
    lThigh: 0.2,
    lShin: 0.3,
    rThigh: 0.35,
    rShin: 0.55,
    rThighZ: 0.7,
    lArmZ: 1.2,
    rArmZ: 0.9,
    lArm: 0.4,
    head: 0.15,
  });
  return {
    duration,
    banner: { text: SPORTS.futbol.specialMoves.especial!, tone: 'trick' },
    sample: (t) => {
      if (t < kick + 0.25) {
        const x = x0 + Math.min(t, kick) * 1.6;
        const p = posOf(x);
        const f = facingAt(x);
        const pz = keyframes(
          [
            [0, runPose(0, 0.4)],
            [0.28, stand],
            [0.48, wind],
            [kick, strike],
            [kick + 0.25, pose({ lean: 0.25, lThigh: 0.1, rThigh: 0.4, rShin: 0.4, lArmZ: 0.6, rArmZ: 0.5 })],
          ],
          t,
        );
        // Antes del golpe el balón está junto al pie izquierdo; después vuela.
        const ballStart = ahead([p[0], BALL_R, p[2]], f, 0.35, 0.18);
        const ball = t < kick ? ballStart : arc(ballStart, posOf(landX).map((v, i) => (i === 1 ? BALL_R : v)) as V3, 1.5, (t - kick) / 0.7);
        return { pos: p, facing: f, pose: pz, ball, cam: followCam(p, 'close'), camSpeed: 3 };
      }
      // Corre a buscar el balón.
      const u = (t - kick - 0.25) / (duration - kick - 0.25);
      const xs = x0 + kick * 1.6;
      const x = lerp(xs, landX - 0.5, smooth(u));
      const p = posOf(x);
      const f = facingAt(x);
      const flight = (t - kick) / 0.7;
      const kickPos = ahead([posOf(xs)[0], BALL_R, posOf(xs)[2]], f, 0.35, 0.18);
      const land: V3 = [landX, BALL_R, zOf(landX)];
      const ball = flight < 1 ? arc(kickPos, land, 1.5, flight) : ballAtFeet(p, f, Math.max(0.45, landX - x));
      return { pos: p, facing: f, pose: runPose((x - xs) * 3, 0.8), ball, cam: followCam(p), camSpeed: 2.5 };
    },
  };
}

/** Back heel flick up: se lleva el balón atrás y con el tacón lo levanta por encima de la cabeza. */
function flickClip(x0: number): Clip {
  const duration = 2.6;
  const flickT = 0.75;
  const flight = 1.05;
  const landX = x0 + 5.2;
  const frames: [number, ReturnType<typeof pose>][] = [
    [0, runPose(0, 0.4)],
    [0.25, pose({ lean: 0.1, rThigh: 0.55, rShin: 0.15, lThigh: -0.05, lShin: 0.2, lArmZ: 0.4, rArmZ: 0.3 })],
    [0.5, pose({ lean: 0.18, rThigh: -0.1, rShin: 0.3, lThigh: 0.1, lShin: 0.3, lArmZ: 0.6, rArmZ: 0.5 })],
    [
      flickT,
      pose({ lean: 0.45, head: 0.25, lThigh: 0.25, lShin: 0.4, rThigh: -0.85, rShin: 2.1, lArmZ: 1.1, rArmZ: 1.1, lArm: 0.5, rArm: 0.5 }),
    ],
    [flickT + 0.3, pose({ lean: 0.0, head: -0.6, lThigh: 0.2, rThigh: -0.1, rShin: 0.6, lArmZ: 0.7, rArmZ: 0.7, lArm: 0.3, rArm: 0.3 })],
  ];
  return {
    duration,
    banner: { text: SPORTS.futbol.specialMoves.legendaria!, tone: 'trick' },
    sample: (t) => {
      const xStop = x0 + 0.6;
      if (t <= flickT + 0.3) {
        const x = lerp(x0, xStop, smooth(t / 0.5));
        const p = posOf(x);
        const f = facingAt(x);
        // El balón se arrastra hacia atrás con la suela y queda entre los pies.
        let ball: V3;
        if (t < 0.5) ball = ballAtFeet(p, f, lerp(0.5, -0.12, smooth((t - 0.1) / 0.4)));
        else if (t < flickT) ball = ballAtFeet(p, f, -0.18);
        else ball = flickBall(p, f, (t - flickT) / flight, landX);
        return { pos: p, facing: f, pose: keyframes(frames, t), ball, cam: followCam(p, 'close'), camSpeed: 3 };
      }
      // Corre debajo del balón mirando hacia arriba y lo controla.
      const u = (t - flickT - 0.3) / (duration - flickT - 0.3);
      const x = lerp(xStop, landX - 0.45, smooth(u));
      const p = posOf(x);
      const f = facingAt(x);
      const fu = (t - flickT) / flight;
      const ball = fu < 1 ? flickBall(posOf(xStop), facingAt(xStop), fu, landX) : ballAtFeet(p, f, Math.max(0.45, landX - x));
      return {
        pos: p,
        facing: f,
        pose: runPose((x - xStop) * 3, 0.7, { head: fu < 1 ? -0.5 : -0.1 }),
        ball,
        cam: followCam(p, fu < 1 ? 'close' : 'follow'),
        camSpeed: 2.5,
      };
    },
  };
}

function flickBall(p: V3, f: number, u: number, landX: number): V3 {
  const start = ahead([p[0], 0.25, p[2]], f, -0.3);
  return arc(start, [landX, BALL_R, zOf(landX)], 2.6, u);
}

/** Tiro a portería y festejo. */
function shootClip(x0: number, after: number): Clip[] {
  const duration = 3.4;
  const contact = 0.55;
  const target: V3 = [GOAL_X + 0.9, 1.35, (Math.random() - 0.5) * 4.5];
  const shot: Clip = {
    duration,
    banner: undefined,
    sample: (t) => {
      const x = x0 + Math.min(t, contact) * 1.8;
      const p = posOf(x);
      const f = Math.atan2(GOAL_X - x, -p[2]);
      const shootPose = keyframes(
        [
          [0, runPose(0, 0.6)],
          [0.3, pose({ lean: 0.1, lThigh: 0.3, lShin: 0.4, rThigh: -0.8, rShin: 1.6, lArmZ: 0.9, rArmZ: 0.7, twist: -0.3 })],
          [contact, pose({ lean: -0.15, lThigh: 0.1, lShin: 0.2, rThigh: 1.45, rShin: 0.1, lArmZ: 1.1, rArmZ: 0.8, twist: 0.3 })],
          [contact + 0.4, pose({ lean: 0.05, rThigh: 0.3, rShin: 0.3, lArmZ: 0.5, rArmZ: 0.5 })],
        ],
        t,
      );
      const kickFrom = ballAtFeet(p, f, 0.4);
      let ball: V3;
      if (t < contact) ball = ballAtFeet(p, f, 0.4);
      else {
        const u = (t - contact) / 0.45;
        if (u < 1) ball = arc(kickFrom, target, 0.4, u);
        else {
          // Cae dentro de la red.
          const d = Math.min(1, (u - 1) * 1.5);
          ball = [target[0] + 0.3 * d, lerp(target[1], BALL_R, d * d), target[2]];
        }
      }
      if (t < contact + 0.5) return { pos: p, facing: f, pose: shootPose, ball, cam: followCam(p, 'goal'), camSpeed: 2 };

      // Festejo: corre hacia el banderín y salta con los puños arriba.
      const cu = (t - contact - 0.5) / (duration - contact - 0.5);
      const runTo: V3 = [x + 5, 0, p[2] + 6];
      const rp: V3 = [lerp(p[0], runTo[0], smooth(cu * 1.6)), 0, lerp(p[2], runTo[2], smooth(cu * 1.6))];
      const jumping = cu > 0.55;
      const jump = jumping ? Math.abs(Math.sin((cu - 0.55) * Math.PI * 4.5)) * 0.45 : 0;
      return {
        pos: rp,
        facing: jumping ? -Math.PI / 2 : Math.atan2(runTo[0] - p[0], runTo[2] - p[2]),
        lift: jump,
        pose: jumping
          ? pose({ hipsY: 0.95, lean: -0.1, head: -0.3, lArm: 2.9, rArm: 2.9, lArmZ: 0.3, rArmZ: 0.3, lFore: 0.2, rFore: 0.2, lThigh: 0.4 * jump, lShin: 0.8 * jump, rThigh: 0.4 * jump, rShin: 0.8 * jump })
          : runPose(cu * 30, 0.8, { lArmZ: 1.3, rArmZ: 1.3, lArm: 0.2, rArm: 0.2, lFore: 0.1, rFore: 0.1 }),
        ball: [target[0] + 0.3, BALL_R, target[2]],
        cam: { pos: [rp[0] - 5, 2.6, rp[2] - 4.5], look: [rp[0], 1.3, rp[2]] },
        camSpeed: 2,
      };
    },
  };
  // Fija el banner al momento del gol.
  const goal: Clip = { ...shot, duration: contact + 0.45, banner: undefined };
  const rest: Clip = {
    duration: duration - goal.duration,
    banner: { text: SPORTS.futbol.scoreLabel, tone: 'score' },
    sample: (t) => shot.sample(t + goal.duration),
  };
  return [goal, rest, resetClip(after)];
}

function resetClip(progress: number): Clip {
  return { duration: 0.01, sample: (t) => idle(progress, t) };
}

/** Pierde el balón: tropieza, el balón se va y lo recupera. */
function stumbleClip(progress: number): Clip {
  const x = xOf(progress);
  const p = posOf(x);
  const f = facingAt(x);
  const duration = 2;
  return {
    duration,
    banner: { text: '¡PERDISTE EL BALÓN!', tone: 'bad' },
    sample: (t) => {
      const fall = keyframes(
        [
          [0, runPose(0, 0.6)],
          [0.35, pose({ lean: 0.9, hipsY: 0.75, lThigh: 0.6, lShin: 1.0, rThigh: -0.6, rShin: 1.4, lArm: 1.4, rArm: 1.6, lArmZ: 0.4, rArmZ: 0.4 })],
          [0.8, pose({ lean: 1.25, hipsY: 0.45, lThigh: 1.3, lShin: 2.0, rThigh: 1.0, rShin: 2.1, lArm: 1.8, rArm: 1.8, lFore: 0.6, rFore: 0.6 })],
          [1.4, pose({ lean: 0.5, hipsY: 0.8, lThigh: 0.6, lShin: 0.9, rThigh: 0.1, rShin: 0.3 })],
          [2.0, idlePose(0)],
        ],
        t,
      );
      // El balón se escapa y regresa rodando.
      const away = ahead([p[0], BALL_R, p[2]], f, 4, -3);
      const ball: V3 = t < 1 ? arcRoll(ballAtFeet(p, f), away, t / 1) : arcRoll(away, ballAtFeet(p, f), (t - 1) / 1);
      return { pos: p, facing: f, pose: fall, ball, cam: followCam(p, 'close'), camSpeed: 2 };
    },
  };
}

function arcRoll(a: V3, b: V3, u: number): V3 {
  const s = smooth(u);
  return [lerp(a[0], b[0], s), BALL_R, lerp(a[2], b[2], s)];
}

function idle(progress: number, time: number): Frame {
  const x = xOf(progress);
  const p = posOf(x);
  const f = facingAt(x);
  return { pos: p, facing: f, pose: idlePose(time), ball: ballAtFeet(p, f, 0.42), cam: followCam(p) };
}

export const futbolDirector: SportDirector = {
  idle,
  clips(event) {
    if (event.kind === 'wrong') return [stumbleClip(event.at)];
    const x0 = xOf(event.from);
    const x1 = xOf(event.to);
    const clips: Clip[] = [];
    let start = x0;
    if (event.rarity === 'especial') {
      clips.push(rabonaClip(start));
      start += 5.9;
    } else if (event.rarity === 'legendaria') {
      clips.push(flickClip(start));
      start += 4.75;
    }
    if (x1 > start) clips.push(runClip(start, x1));
    if (event.scored) clips.push(...shootClip(Math.max(x1, start), event.after));
    return clips;
  },
};
