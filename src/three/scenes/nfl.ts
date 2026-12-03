import { SPORTS } from '@/game/sports';
import { idlePose, keyframes, pose, runPose, type Pose } from '../pose';
import { type Clip, type Frame, type SportDirector, type V3, ahead, arc, clamp, lerp, smooth } from './common';

/*
 * Campo de 120 x 53.3 yardas (en metros) a lo largo del eje x. El jugador ataca hacia +x.
 * Progreso = yardas desde su propia línea de gol: 0 → x = -GOAL_LINE, 100 → x = +GOAL_LINE.
 */

export const YARD = 0.9144;
export const GOAL_LINE = 50 * YARD;
export const END_LINE = 60 * YARD;
export const FIELD_WIDTH = 53.33 * YARD;

const xOf = (p: number) => -GOAL_LINE + p * YARD;
const zOf = (x: number) => 2.4 * Math.sin(x * 0.07);
const posOf = (x: number): V3 => [x, 0, zOf(x)];
const facingAt = (x: number) => Math.atan2(1, 2.4 * 0.07 * Math.cos(x * 0.07));

/** El balón va metido bajo el brazo derecho. */
const TUCK: Partial<Pose> = { rArm: 0.45, rFore: 1.95, rArmZ: 0.12 };

function carried(p: V3, f: number, lift = 0): V3 {
  return ahead([p[0], 1.02 + lift, p[2]], f, 0.2, -0.2);
}

function followCam(p: V3, mode: 'follow' | 'close' | 'endzone' = 'follow'): Frame['cam'] {
  if (mode === 'close') return { pos: [p[0] - 4, 2.2, p[2] + 4.2], look: [p[0] + 1.5, 1.1, p[2]] };
  if (mode === 'endzone') return { pos: [p[0] - 7, 3.6, p[2] + 6], look: [END_LINE - 3, 1.2, p[2] * 0.5] };
  return { pos: [p[0] - 6, 3.2, p[2] + 5.2], look: [p[0] + 4, 1, p[2]] };
}

/** Carrera de x0 a x1 con el balón bajo el brazo. */
function runClip(x0: number, x1: number): Clip {
  const dist = Math.max(0.01, x1 - x0);
  const duration = 0.7 + dist / 11;
  return {
    duration,
    sample: (t) => {
      const u = t / duration;
      const s = smooth(u) * 0.6 + u * 0.4;
      const x = lerp(x0, x1, s);
      const p = posOf(x);
      const f = facingAt(x);
      const speed = clamp(Math.min(u * 4, (1 - u) * 4), 0.35, 1);
      return { pos: p, facing: f, pose: runPose(((x - x0) * Math.PI * 2) / 2.2, speed, TUCK), ball: carried(p, f), cam: followCam(p) };
    },
  };
}

/** Stiff arm: un defensa llega de frente y lo aparta con el brazo extendido. */
function stiffArmClip(x0: number): Clip {
  const duration = 2.1;
  const contact = 0.85;
  const advanceBy = 7;
  const xAt = (t: number) => x0 + advanceBy * (t / duration) * (0.85 + 0.15 * (t / duration));
  const meet = posOf(xAt(contact));
  const defStart: V3 = [meet[0] + 4.5, 0, meet[2] + 2.6];
  const defHit: V3 = [meet[0] + 0.75, 0, meet[2] + 0.55];
  const defFall: V3 = [meet[0] + 0.2, 0, meet[2] + 2.3];
  return {
    duration,
    banner: { text: SPORTS.nfl.specialMoves.especial!, tone: 'trick' },
    sample: (t) => {
      const x = xAt(t);
      const p = posOf(x);
      const f = facingAt(x);
      const arm = curve(
        [
          [0, 0],
          [contact - 0.3, 0.2],
          [contact, 1],
          [contact + 0.45, 1],
          [contact + 0.8, 0],
        ],
        t,
      );
      const runner = runPose(t * 9, 0.85, {
        ...TUCK,
        lArm: lerp(0.2, 1.55, arm),
        lFore: lerp(0.5, 0, arm),
        lArmZ: lerp(0.1, 0.35, arm),
        twist: lerp(0, -0.35, arm),
      });
      // Defensa: corre hacia el corredor, recibe el empujón y cae de espaldas.
      let rival: Frame['rival'];
      if (t < contact) {
        const u = t / contact;
        const dp: V3 = [lerp(defStart[0], defHit[0], u), 0, lerp(defStart[2], defHit[2], u)];
        rival = {
          pos: dp,
          facing: Math.atan2(p[0] - dp[0], p[2] - dp[2]),
          pose: runPose(t * 10, 0.9, { lean: 0.5, lArm: 1.2, rArm: 1.2, lFore: 0.4, rFore: 0.4 }),
        };
      } else {
        const u = clamp((t - contact) / 0.6, 0, 1);
        const dp: V3 = [lerp(defHit[0], defFall[0], smooth(u)), 0, lerp(defHit[2], defFall[2], smooth(u))];
        rival = {
          pos: dp,
          facing: Math.atan2(meet[0] - defHit[0], meet[2] - defHit[2]),
          bodyPitch: -1.45 * smooth(u),
          lift: 0.12 * smooth(u),
          pose: pose({ lean: -0.2, lArm: 2.2, rArm: 2.0, lArmZ: 0.6, rArmZ: 0.6, lThigh: 0.6, rThigh: 0.2, lShin: 0.8, rShin: 0.4, head: 0.4 }),
        };
      }
      return { pos: p, facing: f, pose: runner, ball: carried(p, f), rival, cam: followCam(p, 'close'), camSpeed: 3 };
    },
  };
}

/** Hurdle: un defensa se lanza a sus piernas y el corredor salta por encima. */
function hurdleClip(x0: number): Clip {
  const duration = 2.3;
  const jumpStart = 0.75;
  const jumpEnd = 1.35;
  const advanceBy = 8;
  const xAt = (t: number) => x0 + advanceBy * (t / duration);
  const dive = posOf(xAt((jumpStart + jumpEnd) / 2));
  const defStart: V3 = [dive[0] + 3.2, 0, dive[2]];
  return {
    duration,
    banner: { text: SPORTS.nfl.specialMoves.legendaria!, tone: 'trick' },
    sample: (t) => {
      const x = xAt(t);
      const p = posOf(x);
      const f = facingAt(x);
      const airU = clamp((t - jumpStart) / (jumpEnd - jumpStart), 0, 1);
      const inAir = t > jumpStart && t < jumpEnd;
      const lift = inAir ? Math.sin(airU * Math.PI) * 1.05 : 0;
      const runner = inAir
        ? pose({
            hipsY: 0.95,
            lean: 0.35,
            head: 0.2,
            ...TUCK,
            rThigh: 1.45,
            rShin: 0.25,
            lThigh: -0.7,
            lShin: 1.5,
            lArm: 1.1,
            lArmZ: 0.9,
          })
        : runPose(t * 9, 0.9, TUCK);
      // Defensa: se lanza de cabeza hacia las piernas y queda tendido.
      const du = clamp((t - (jumpStart - 0.35)) / 0.55, 0, 1);
      const dp: V3 = [lerp(defStart[0], dive[0] + 0.2, smooth(du)), 0, lerp(defStart[2], dive[2], smooth(du))];
      const rival: Frame['rival'] = {
        pos: dp,
        facing: -Math.PI / 2,
        bodyPitch: 1.45 * smooth(du),
        lift: 0.18 * smooth(du),
        pose:
          du === 0
            ? pose({ hipsY: 0.78, lean: 0.55, lThigh: 0.6, rThigh: 0.6, lShin: 0.9, rShin: 0.9, lArm: 0.4, rArm: 0.4 })
            : pose({ lean: 0.2, lArm: 2.8, rArm: 2.8, lArmZ: 0.25, rArmZ: 0.25, lThigh: -0.2, rThigh: -0.1, lShin: 0.3, rShin: 0.2, head: -0.4 }),
      };
      return {
        pos: p,
        facing: f,
        lift,
        pose: runner,
        ball: carried(p, f, lift),
        rival,
        cam: followCam(p, inAir ? 'close' : 'follow'),
        camSpeed: 3,
      };
    },
  };
}

/** Entra a la zona de anotación, clava el balón (spike) y festeja. */
function touchdownClips(x0: number, after: number): Clip[] {
  const runIn = 1.1;
  const spike = 0.7;
  const party = 1.9;
  const xEnd = GOAL_LINE + 4.5;
  const enter: Clip = {
    duration: runIn,
    sample: (t) => {
      const x = lerp(x0, xEnd, smooth(t / runIn) * 0.7 + (t / runIn) * 0.3);
      const p = posOf(x);
      const f = facingAt(x);
      return { pos: p, facing: f, pose: runPose(t * 10, 0.9, TUCK), ball: carried(p, f), cam: followCam(p, 'endzone'), camSpeed: 2.5 };
    },
  };
  const p = posOf(xEnd);
  const f = facingAt(xEnd);
  const ground: V3 = ahead([p[0], 0.09, p[2]], f, 0.5, -0.25);
  const celebrate: Clip = {
    duration: spike + party,
    banner: { text: SPORTS.nfl.scoreLabel, tone: 'score' },
    sample: (t) => {
      const cam: Frame['cam'] = { pos: [p[0] + 2.5, 2.3, p[2] + 6.5], look: [p[0], 1.2, p[2]] };
      if (t < spike) {
        const pz = keyframes(
          [
            [0, runPose(0, 0.5, TUCK)],
            [0.3, pose({ lean: -0.15, rArm: 2.9, rFore: 0.2, rArmZ: 0.2, lArmZ: 0.4, head: -0.2 })],
            [spike, pose({ lean: 0.45, rArm: 0.6, rFore: 0.1, rArmZ: 0.1, lArmZ: 0.4, lThigh: 0.2, lShin: 0.3 })],
          ],
          t,
        );
        // El balón sube con la mano y baja con fuerza al pasto.
        const hand: V3 = t < 0.3 ? lerp3v(carried(p, f), ahead([p[0], 2.3, p[2]], f, 0.05, -0.25), t / 0.3) : lerp3v(ahead([p[0], 2.3, p[2]], f, 0.05, -0.25), ground, (t - 0.3) / (spike - 0.3));
        return { pos: p, facing: f, pose: pz, ball: hand, cam, camSpeed: 3 };
      }
      // Rebota y él salta con los brazos arriba.
      const u = (t - spike) / party;
      const bounce = arc(ground, ahead(ground, f, 1.6), 0.9, clamp(u * 2.2, 0, 1));
      const jump = Math.abs(Math.sin(u * Math.PI * 3)) * 0.45;
      return {
        pos: p,
        facing: f,
        lift: jump,
        pose: pose({ hipsY: 0.95, lean: -0.1, head: -0.3, lArm: 2.9, rArm: 2.9, lArmZ: 0.35, rArmZ: 0.35, lFore: 0.2, rFore: 0.2, lThigh: 0.5 * jump, lShin: 0.9 * jump, rThigh: 0.5 * jump, rShin: 0.9 * jump }),
        ball: bounce,
        cam,
        camSpeed: 2,
      };
    },
  };
  return [enter, celebrate, { duration: 0.01, sample: (t) => idle(after, t) }];
}

/** Curva escalar por puntos [t, valor] con easing entre ellos. */
function curve(points: [number, number][], t: number): number {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [t1, v1] = points[i];
    const [t0, v0] = points[i - 1];
    if (t <= t1) return lerp(v0, v1, smooth((t - t0) / (t1 - t0 || 1)));
  }
  return points[points.length - 1][1];
}

function lerp3v(a: V3, b: V3, u: number): V3 {
  const s = clamp(u, 0, 1);
  return [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s)];
}

/** Se acabó el tiempo: un defensa lo taclea de lado y se levanta. */
function tackleClip(progress: number): Clip {
  const x = xOf(progress);
  const p = posOf(x);
  const f = facingAt(x);
  const duration = 2.4;
  const hit = 0.6;
  const defStart: V3 = [p[0] + 2, 0, p[2] + 4];
  const defHit: V3 = [p[0] + 0.25, 0, p[2] + 0.7];
  return {
    duration,
    banner: { text: '¡TACLEADO!', tone: 'bad' },
    sample: (t) => {
      const down = clamp((t - hit) / 0.35, 0, 1);
      const up = clamp((t - 1.7) / 0.6, 0, 1);
      const fall = smooth(down) * (1 - smooth(up));
      const runner = keyframes(
        [
          [0, idlePose(0)],
          [hit, pose({ lean: 0.2, ...TUCK, lArm: 0.6, lArmZ: 0.5 })],
          [hit + 0.35, pose({ lean: 0.2, ...TUCK, lArm: 2.4, lArmZ: 0.3, lThigh: 0.2, rThigh: -0.2, head: -0.4 })],
          [1.7, pose({ lean: 0.2, ...TUCK, lArm: 2.4, lArmZ: 0.3, lThigh: 0.2, rThigh: -0.2, head: -0.4 })],
          [duration, idlePose(0)],
        ],
        t,
      );
      // Cae de frente y luego se levanta.
      const runnerPos: V3 = p;
      const dp: V3 =
        t < hit
          ? lerp3v(defStart, defHit, t / hit)
          : [lerp(defHit[0], p[0] - 0.2, fall), 0, lerp(defHit[2], p[2] + 0.45, fall) + 1.2 * smooth(up)];
      const rival: Frame['rival'] = {
        pos: dp,
        facing: Math.atan2(p[0] - defStart[0], p[2] - defStart[2]),
        bodyPitch: t < hit ? 0.5 * (t / hit) : 1.35 * fall + 0.3 * (1 - up),
        lift: 0.15 * fall,
        pose:
          t < hit
            ? runPose(t * 11, 1, { lean: 0.55, lArm: 1.3, rArm: 1.3 })
            : pose({ lean: 0.3, lArm: 1.6, rArm: 1.6, lArmZ: 0.2, rArmZ: 0.2, lFore: 0.9, rFore: 0.9, lThigh: 0.3, rThigh: -0.2 }),
      };
      return {
        pos: runnerPos,
        facing: f,
        bodyPitch: 1.35 * fall,
        lift: 0.12 * fall,
        pose: runner,
        ball: fall > 0.5 ? ahead([p[0], 0.12, p[2]], f, 1.3, -0.3) : carried(runnerPos, f),
        rival,
        cam: followCam(p, 'close'),
        camSpeed: 2,
      };
    },
  };
}

function idle(progress: number, time: number): Frame {
  const x = xOf(progress);
  const p = posOf(x);
  const f = facingAt(x);
  return { pos: p, facing: f, pose: { ...idlePose(time), ...TUCK }, ball: carried(p, f), cam: followCam(p) };
}

export const nflDirector: SportDirector = {
  idle,
  clips(event) {
    if (event.kind === 'wrong') return [tackleClip(event.at)];
    const x0 = xOf(event.from);
    const x1 = xOf(event.to);
    const clips: Clip[] = [];
    let start = x0;
    if (event.rarity === 'especial') {
      clips.push(stiffArmClip(start));
      start += 7;
    } else if (event.rarity === 'legendaria') {
      clips.push(hurdleClip(start));
      start += 8;
    }
    if (x1 > start) clips.push(runClip(start, x1));
    if (event.scored) clips.push(...touchdownClips(Math.max(x1, start), event.after));
    return clips;
  },
};
