import * as THREE from 'three';
import { OUTLINE, toon } from './toon';
import type { Pose } from './pose';

export interface Kit {
  jersey: string;
  jerseyDark: string;
  shorts: string;
  socks: string;
  boots: string;
  skin: string;
  hair: string;
  cap?: string;
  /** Casco de fútbol americano (color del casco y de la máscara). */
  helmet?: { shell: string; mask: string };
  /** Hombreras bajo el jersey (fútbol americano). */
  pads?: boolean;
}

export interface Player {
  /** Mueve/gira este grupo para colocar al muñeco en la escena. */
  root: THREE.Group;
  /** Gira este grupo para volteretas y barridas (no afecta la posición del root). */
  body: THREE.Group;
  rightHand: THREE.Object3D;
  leftHand: THREE.Object3D;
  rightFoot: THREE.Object3D;
  apply: (p: Pose) => void;
}

const OUTLINE_SCALE = 1.1;

function part(geo: THREE.BufferGeometry, color: string, parent: THREE.Object3D, pos: [number, number, number] = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...pos);
  const mesh = new THREE.Mesh(geo, toon(color));
  mesh.castShadow = true;
  const outline = new THREE.Mesh(geo, OUTLINE);
  outline.scale.setScalar(OUTLINE_SCALE);
  g.add(mesh, outline);
  parent.add(g);
  return g;
}

function capsule(r: number, len: number) {
  return new THREE.CapsuleGeometry(r, len, 4, 10);
}

export function createPlayer(kit: Kit): Player {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const hips = new THREE.Group();
  body.add(hips);

  // Cadera / short
  const pelvis = part(capsule(0.15, 0.1), kit.shorts, hips, [0, -0.02, 0]);
  pelvis.rotation.z = Math.PI / 2;

  // Torso
  const torso = new THREE.Group();
  hips.add(torso);
  part(capsule(0.19, 0.28), kit.jersey, torso, [0, 0.32, 0]);
  // Franja del uniforme
  const stripe = part(new THREE.BoxGeometry(0.39, 0.08, 0.35), kit.jerseyDark, torso, [0, 0.22, 0]);
  stripe.scale.set(1, 1, 1);
  part(capsule(0.055, 0.06), kit.skin, torso, [0, 0.6, 0]); // cuello
  if (kit.pads) {
    // Hombreras: un bloque ancho y redondeado sobre los hombros.
    const pads = part(capsule(0.13, 0.36), kit.jersey, torso, [0, 0.5, 0]);
    pads.rotation.z = Math.PI / 2;
    pads.scale.set(1, 1, 1.35);
    part(new THREE.BoxGeometry(0.5, 0.06, 0.36), kit.jerseyDark, torso, [0, 0.46, 0]);
  }

  // Cabeza
  const head = new THREE.Group();
  head.position.set(0, 0.66, 0);
  torso.add(head);
  part(new THREE.SphereGeometry(0.135, 14, 12), kit.skin, head, [0, 0.11, 0]);
  const hairGeo = new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  if (kit.helmet) {
    // Casco: casi una esfera completa, con franja central y máscara de barras.
    const shellGeo = new THREE.SphereGeometry(0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.78);
    const shell = part(shellGeo, kit.helmet.shell, head, [0, 0.12, -0.01]);
    shell.rotation.x = -0.35;
    part(new THREE.BoxGeometry(0.035, 0.03, 0.34), kit.jerseyDark, head, [0, 0.29, -0.01]);
    for (const y of [0.06, 0.12]) part(new THREE.BoxGeometry(0.22, 0.018, 0.018), kit.helmet.mask, head, [0, y, 0.17]);
    for (const x of [-0.06, 0.06]) part(new THREE.BoxGeometry(0.018, 0.1, 0.018), kit.helmet.mask, head, [x, 0.09, 0.172]);
  }
  const hair = part(hairGeo, kit.cap ?? kit.hair, head, [0, 0.13, -0.01]);
  hair.rotation.x = -0.25;
  hair.visible = !kit.helmet;
  if (kit.cap) {
    // visera
    part(new THREE.BoxGeometry(0.2, 0.025, 0.14), kit.cap, head, [0, 0.17, 0.15]);
  }
  for (const x of [-0.05, 0.05]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.02), toon('#1a1424'));
    eye.position.set(x, 0.12, 0.128);
    head.add(eye);
  }

  // Brazos
  const arm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.25 * side, 0.52, 0);
    torso.add(shoulder);
    part(capsule(0.058, 0.18), kit.jersey, shoulder, [0, -0.13, 0]);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);
    part(capsule(0.05, 0.17), kit.skin, elbow, [0, -0.12, 0]);
    const hand = part(new THREE.SphereGeometry(0.058, 10, 8), kit.skin, elbow, [0, -0.27, 0.01]);
    return { shoulder, elbow, hand };
  };
  // El muñeco mira a +z: su derecha queda en -x.
  const R = arm(-1);
  const L = arm(1);

  // Piernas
  const leg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(0.1 * side, -0.04, 0);
    hips.add(hip);
    part(capsule(0.078, 0.28), kit.skin, hip, [0, -0.22, 0]);
    part(capsule(0.085, 0.08), kit.shorts, hip, [0, -0.08, 0]);
    const knee = new THREE.Group();
    knee.position.set(0, -0.44, 0);
    hip.add(knee);
    part(capsule(0.064, 0.27), kit.socks, knee, [0, -0.2, 0]);
    const foot = part(new THREE.BoxGeometry(0.11, 0.08, 0.25), kit.boots, knee, [0, -0.43, 0.05]);
    return { hip, knee, foot };
  };
  const RL = leg(-1);
  const LL = leg(1);

  const apply = (p: Pose) => {
    hips.position.y = p.hipsY;
    hips.rotation.y = p.hipsTwist;
    torso.rotation.set(p.lean, p.twist, p.tilt);
    head.rotation.x = p.head;

    RL.hip.rotation.set(-p.rThigh, 0, p.rThighZ);
    LL.hip.rotation.set(-p.lThigh, 0, -p.lThighZ);
    RL.knee.rotation.x = p.rShin;
    LL.knee.rotation.x = p.lShin;

    R.shoulder.rotation.set(-p.rArm, 0, -p.rArmZ);
    L.shoulder.rotation.set(-p.lArm, 0, p.lArmZ);
    R.elbow.rotation.x = -p.rFore;
    L.elbow.rotation.x = -p.lFore;
  };

  return { root, body, rightHand: R.hand, leftHand: L.hand, rightFoot: RL.foot, apply };
}

export const KITS: Record<'futbol' | 'beisbol' | 'basketball' | 'nfl' | 'nflDefense', Kit> = {
  futbol: {
    jersey: '#e8394a',
    jerseyDark: '#a81d33',
    shorts: '#f6f1e7',
    socks: '#e8394a',
    boots: '#1b1b24',
    skin: '#d99a6c',
    hair: '#2b1a12',
  },
  beisbol: {
    jersey: '#f2efe6',
    jerseyDark: '#1f3a6b',
    shorts: '#f2efe6',
    socks: '#1f3a6b',
    boots: '#1b1b24',
    skin: '#c98b62',
    hair: '#2b1a12',
    cap: '#1f3a6b',
  },
  basketball: {
    jersey: '#6d4bd8',
    jerseyDark: '#f5b82e',
    shorts: '#6d4bd8',
    socks: '#f6f1e7',
    boots: '#f6f1e7',
    skin: '#8d5a3b',
    hair: '#141018',
  },
  nfl: {
    jersey: '#1f3a8b',
    jerseyDark: '#f5b82e',
    shorts: '#f2efe6',
    socks: '#1f3a8b',
    boots: '#1b1b24',
    skin: '#7a4a2e',
    hair: '#141018',
    helmet: { shell: '#1f3a8b', mask: '#d9d6e6' },
    pads: true,
  },
  nflDefense: {
    jersey: '#c8283a',
    jerseyDark: '#f6f1e7',
    shorts: '#f6f1e7',
    socks: '#c8283a',
    boots: '#1b1b24',
    skin: '#d99a6c',
    hair: '#2b1a12',
    helmet: { shell: '#c8283a', mask: '#2a2238' },
    pads: true,
  },
};
