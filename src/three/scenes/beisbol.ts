import { SPORTS } from '@/game/sports';
import type { Rarity } from '@/game/types';
import { idlePose, keyframes, pose, runPose } from '../pose';
import { type Clip, type Frame, type SportDirector, type V3, arc, facingTo, lerp3, smooth } from './common';

/*
 * Diamante visto desde detrás de home, el jardín central hacia +z.
 * 1ª base a la derecha de la pantalla (x negativo), 3ª a la izquierda.
 */

const D = 19.4;
export const BASES: V3[] = [
  [0, 0, 0],
  [-D, 0, D],
  [0, 0, 2 * D],
  [D, 0, D],
];
const MOUND: V3 = [0, 0.25, 18.4];
const BATTER: V3 = [0.85, 0, -0.2];
const BALL_R = 0.08;

const baseAt = (i: number) => BASES[((i % 4) + 4) % 4];

function cam(look: V3, wide = false): Frame['cam'] {
  const center: V3 = [0, 0, 18];
  const l = lerp3(center, look, wide ? 0.45 : 0.65);
  return { pos: [l[0] * 0.55, wide ? 15 : 11, l[2] - (wide ? 22 : 17)], look: l };
}

/** Vista desde atrás de home: bateador en primer plano y el pitcher al fondo. */
const PLATE_CAM: Frame['cam'] = { pos: [-1.6, 2.5, -6.2], look: [0.4, 1.3, 5] };

function batterFrame(t: number, swing: number, ball: V3 | null, look: V3 = BATTER): Frame {
  // swing: 0 = postura, 1 = swing completo.
  const stance = pose({
    hipsY: 0.88,
    lean: 0.25,
    twist: -0.5,
    lThigh: 0.25,
    lShin: 0.35,
    rThigh: -0.15,
    rShin: 0.35,
    lThighZ: -0.15,
    rThighZ: -0.15,
    rArm: 1.3,
    lArm: 1.15,
    rFore: 1.6,
    lFore: 1.5,
    rArmZ: -0.15,
    lArmZ: 0.25,
    head: 0.1,
  });
  const follow = pose({
    hipsY: 0.9,
    lean: 0.15,
    twist: 1.3,
    hipsTwist: 0.7,
    lThigh: 0.2,
    lShin: 0.2,
    rThigh: -0.1,
    rShin: 0.8,
    rArm: 1.6,
    lArm: 1.3,
    rFore: 0.4,
    lFore: 0.6,
    rArmZ: -0.6,
    lArmZ: 0.6,
    head: -0.1,
  });
  const breath = Math.sin(t * 3) * 0.01;
  const p = keyframes([[0, stance], [1, follow]], swing);
  p.hipsY += breath;
  return { pos: BATTER, facing: -Math.PI / 2, pose: p, ball, bat: true, cam: look === BATTER ? PLATE_CAM : cam(look) };
}

/** Destino del batazo según la rareza. */
const HIT: Record<Rarity, { to: V3; apex: number; time: number }> = {
  comun: { to: [-9, BALL_R, 32], apex: 0.8, time: 0.9 },
  raro: { to: [16, BALL_R, 52], apex: 3, time: 1.1 },
  super_raro: { to: [-30, BALL_R, 68], apex: 9, time: 1.4 },
  especial: { to: [24, BALL_R, 86], apex: 14, time: 1.6 },
  legendaria: { to: [-12, 18, 135], apex: 26, time: 2.2 },
};

function swingClip(rarity: Rarity | null): Clip {
  const pitchStart = 0.3;
  const contact = pitchStart + 0.55;
  const hit = rarity ? HIT[rarity] : null;
  const duration = hit ? contact + Math.min(hit.time, 1.2) : contact + 1.1;
  const release: V3 = [MOUND[0], 1.9, MOUND[2] - 0.5];
  const zone: V3 = [0, 0.9, 0.3];
  return {
    duration,
    banner: rarity ? (rarity === 'legendaria' ? { text: SPORTS.beisbol.specialMoves.legendaria!, tone: 'trick' } : undefined) : { text: '¡STRIKE!', tone: 'bad' },
    sample: (t) => {
      const swing = smooth((t - (contact - 0.18)) / 0.3);
      let ball: V3 | null = null;
      if (t >= pitchStart && t < contact) ball = lerp3(release, zone, (t - pitchStart) / (contact - pitchStart));
      else if (t >= contact) {
        if (hit) ball = arc(zone, hit.to, hit.apex, (t - contact) / hit.time);
        else ball = lerp3(zone, [0, 0.6, -1.5], Math.min(1, (t - contact) / 0.25));
      }
      const look = hit && ball && t > contact ? ball : BATTER;
      const f = batterFrame(t, swing, ball, look);
      if (rarity === 'legendaria' && t > contact) {
        // Cámara que sigue la pelota hasta que sale del parque.
        f.cam = { pos: [ball![0] * 0.4, 6 + ball![1] * 0.6, ball![2] - 30], look: ball! };
      }
      return f;
    },
  };
}

/** Corre de la base `from` a la base `to` (puede dar la vuelta completa). */
function runBasesClip(from: number, to: number, opts: { slide?: boolean; trot?: boolean; ballLanded?: V3 | null }): Clip {
  const legs = to - from;
  const speed = opts.trot ? 13 : 16;
  const segT = (D * Math.SQRT2) / speed;
  const duration = legs * segT + (opts.slide ? 0.6 : 0.15);
  return {
    duration,
    banner: opts.slide ? { text: SPORTS.beisbol.specialMoves.especial!, tone: 'trick' } : undefined,
    sample: (t) => {
      const raw = Math.min(t / segT, legs);
      const leg = Math.min(Math.floor(raw), legs - 1);
      const u = raw - leg;
      const a = baseAt(from + leg);
      const b = baseAt(from + leg + 1);
      const p = lerp3(a, b, u);
      const f = facingTo(a, b);
      const last = leg === legs - 1;
      const slideStart = 0.78;
      if (opts.slide && last && u > slideStart) {
        const su = (u - slideStart) / (1 - slideStart);
        return {
          pos: p,
          facing: f,
          bodyPitch: -1.1 * smooth(su * 2),
          lift: -0.15 * smooth(su * 2),
          pose: pose({ hipsY: 0.95, lean: 0.4, lThigh: 1.3, lShin: 0.1, rThigh: 1.1, rShin: 0.9, lArm: 2.6, rArm: 2.4, lFore: 0.1, rFore: 0.1, head: 0.4 }),
          ball: opts.ballLanded ?? null,
          cam: cam(p),
          camSpeed: 3,
        };
      }
      return {
        pos: p,
        facing: f,
        pose: runPose(t * 13, opts.trot ? 0.65 : 1, opts.trot ? { lArm: 0.2, rArm: 0.2 } : {}),
        ball: opts.ballLanded ?? null,
        cam: cam(p),
      };
    },
  };
}

function celebrateClip(after: number): Clip {
  const duration = 1.8;
  return {
    duration,
    banner: { text: SPORTS.beisbol.scoreLabel, tone: 'score' },
    sample: (t) => {
      const jump = Math.abs(Math.sin(t * Math.PI * 2.2)) * 0.4;
      const home = BASES[0];
      return {
        pos: [home[0], 0, home[2] + 0.4],
        facing: Math.PI,
        lift: jump,
        pose: pose({ lArm: 2.9, rArm: 2.9, lArmZ: 0.25, rArmZ: 0.25, lFore: 0.15, rFore: 0.15, head: -0.3, lThigh: jump, lShin: jump * 1.8, rThigh: jump, rShin: jump * 1.8 }),
        ball: null,
        cam: { pos: [3, 3, -6], look: [0, 1.2, 0.5] },
        camSpeed: 2.5,
      };
    },
  };
  void after;
}

function pickedOffClip(base: number): Clip {
  const p = baseAt(base);
  const f = facingTo(p, baseAt(base + 1));
  return {
    duration: 1.6,
    banner: { text: '¡FALLASTE!', tone: 'bad' },
    sample: (t) => ({
      pos: p,
      facing: f,
      pose: keyframes(
        [
          [0, idlePose(0)],
          [0.3, pose({ lean: 0.6, hipsY: 0.7, lThigh: 0.6, lShin: 1.2, rThigh: -0.4, rShin: 1, lArm: 1.2, rArm: 1.2 })],
          [1.0, pose({ lean: 0.9, hipsY: 0.55, lThigh: 1.0, lShin: 1.8, rThigh: 0.6, rShin: 1.9, lArm: 1.6, rArm: 1.6 })],
          [1.6, idlePose(0)],
        ],
        t,
      ),
      ball: null,
      cam: cam(p),
    }),
  };
}

function idle(progress: number, time: number): Frame {
  const base = Math.round(progress);
  if (base === 0) return batterFrame(time, 0, null);
  const p = baseAt(base);
  // Despegado de la base, listo para correr.
  const next = baseAt(base + 1);
  const lead = lerp3(p, next, 0.08);
  return {
    pos: lead,
    facing: facingTo(p, next) - 0.6,
    pose: pose({ hipsY: 0.82 + Math.sin(time * 2.4) * 0.01, lean: 0.4, lThigh: 0.4, lShin: 0.7, rThigh: 0.4, rShin: 0.7, lThighZ: -0.3, rThighZ: -0.3, lArm: 0.3, rArm: 0.3, lFore: 0.5, rFore: 0.5 }),
    ball: null,
    cam: cam(lead, true),
  };
}

export const beisbolDirector: SportDirector = {
  idle,
  clips(event) {
    const atHome = (b: number) => Math.round(b) === 0;
    if (event.kind === 'wrong') return atHome(event.at) ? [swingClip(null)] : [pickedOffClip(Math.round(event.at))];

    const clips: Clip[] = [];
    let landed: V3 | null = null;
    if (atHome(event.from)) {
      clips.push(swingClip(event.rarity));
      landed = HIT[event.rarity].to;
    }
    const isHR = event.rarity === 'legendaria';
    clips.push(
      runBasesClip(Math.round(event.from), Math.round(event.to), {
        slide: event.rarity === 'especial',
        trot: isHR,
        ballLanded: isHR ? null : landed && [landed[0], BALL_R, landed[2]],
      }),
    );
    if (event.scored) clips.push(celebrateClip(event.after));
    return clips;
  },
};

