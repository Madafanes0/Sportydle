'use client';

import type { ThreeElements } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { SportId } from '@/game/types';
import { BASES } from './scenes/beisbol';
import { GOAL_X } from './scenes/futbol';
import { RIM } from './scenes/basketball';
import { canvasTexture, OUTLINE, rng, toon } from './toon';

/* ---------- Piezas compartidas ---------- */

function crowdTexture(seed: number, base: string) {
  return canvasTexture(
    256,
    64,
    (ctx) => {
      const r = rng(seed);
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, 256, 64);
      const colors = ['#e8394a', '#f6f1e7', '#3d7bf0', '#f5b82e', '#2a2238', '#6d4bd8', '#e07b39', '#1aa36b'];
      for (let y = 2; y < 64; y += 6) {
        for (let x = 1; x < 256; x += 4) {
          if (r() < 0.82) {
            ctx.fillStyle = colors[Math.floor(r() * colors.length)];
            ctx.fillRect(x, y + (r() < 0.5 ? 0 : 1), 3, 4);
          }
        }
      }
    },
    [6, 1],
  );
}

function Stand({ position, size, rotation = 0, seed }: { position: [number, number, number]; size: [number, number, number]; rotation?: number; seed: number }) {
  const tex = useMemo(() => crowdTexture(seed, '#251c35'), [seed]);
  const mat = useMemo(() => new THREE.MeshToonMaterial({ map: tex, gradientMap: toon('#fff').gradientMap }), [tex]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Gradas inclinadas */}
      <mesh rotation={[-0.55, 0, 0]} material={mat} receiveShadow>
        <boxGeometry args={size} />
      </mesh>
      {/* Techo */}
      <mesh position={[0, size[1] * 0.9 + 2, size[2] * 0.2]} material={toon('#3a3150')}>
        <boxGeometry args={[size[0], 0.6, size[2] * 0.7]} />
      </mesh>
    </group>
  );
}

function Sky({ top, bottom }: { top: string; bottom: string }) {
  const tex = useMemo(
    () =>
      canvasTexture(4, 128, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, 128);
        g.addColorStop(0, top);
        g.addColorStop(1, bottom);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 4, 128);
      }),
    [top, bottom],
  );
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[400, 16, 12]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} />
    </mesh>
  );
}

function Outlined({ geometry, color, ...props }: { geometry: THREE.BufferGeometry; color: string } & ThreeElements['group']) {
  return (
    <group {...props}>
      <mesh geometry={geometry} material={toon(color)} castShadow />
      <mesh geometry={geometry} material={OUTLINE} scale={1.08} />
    </group>
  );
}

/* ---------- Fútbol ---------- */

function pitchTexture() {
  const W = 1050;
  const H = 680;
  return canvasTexture(W / 2, H / 2, (ctx) => {
    ctx.scale(0.5, 0.5);
    const r = rng(7);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? '#3fa34d' : '#48b157';
      ctx.fillRect((i * W) / 14, 0, W / 14 + 1, H);
    }
    // Ruido de pasto
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(20,70,30,0.18)' : 'rgba(170,230,140,0.12)';
      ctx.fillRect(r() * W, r() * H, 4, 4);
    }
    ctx.strokeStyle = '#f4f7ef';
    ctx.lineWidth = 6;
    const m = 10;
    ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
    ctx.beginPath();
    ctx.moveTo(W / 2, m);
    ctx.lineTo(W / 2, H - m);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 91.5, 0, Math.PI * 2);
    ctx.stroke();
    for (const side of [0, 1]) {
      const x = side ? W - m - 165 : m;
      ctx.strokeRect(x, H / 2 - 201.5, 165, 403);
      const x6 = side ? W - m - 55 : m;
      ctx.strokeRect(x6, H / 2 - 91.5, 55, 183);
      ctx.beginPath();
      ctx.arc(side ? W - m - 110 : m + 110, H / 2, 91.5, side ? Math.PI * 0.7 : -Math.PI * 0.3, side ? Math.PI * 1.3 : Math.PI * 0.3);
      ctx.stroke();
    }
  });
}

function netTexture() {
  return canvasTexture(
    32,
    32,
    (ctx) => {
      ctx.clearRect(0, 0, 32, 32);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 32; i += 8) {
        ctx.fillRect(i, 0, 2, 32);
        ctx.fillRect(0, i, 32, 2);
      }
    },
    [10, 4],
  );
}

function Goal({ x, dir }: { x: number; dir: 1 | -1 }) {
  const post = useMemo(() => new THREE.CylinderGeometry(0.07, 0.07, 2.44, 10), []);
  const bar = useMemo(() => new THREE.CylinderGeometry(0.07, 0.07, 7.32, 10), []);
  const net = useMemo(() => netTexture(), []);
  const netMat = useMemo(() => new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false }), [net]);
  const depth = 2;
  return (
    <group position={[x, 0, 0]}>
      <Outlined geometry={post} color="#ffffff" position={[0, 1.22, -3.66]} />
      <Outlined geometry={post} color="#ffffff" position={[0, 1.22, 3.66]} />
      <Outlined geometry={bar} color="#ffffff" position={[0, 2.44, 0]} rotation={[Math.PI / 2, 0, 0]} />
      {/* Red */}
      <mesh position={[(depth / 2) * dir, 1.22, 0]} rotation={[0, Math.PI / 2, 0]} material={netMat}>
        <planeGeometry args={[7.32, 2.44]} />
      </mesh>
      <mesh position={[depth * dir, 1.22, 0]} rotation={[0, Math.PI / 2, 0]} material={netMat}>
        <planeGeometry args={[7.32, 2.44]} />
      </mesh>
      <mesh position={[(depth / 2) * dir, 2.44, 0]} rotation={[Math.PI / 2, 0, 0]} material={netMat}>
        <planeGeometry args={[depth, 7.32]} />
      </mesh>
      {[-3.66, 3.66].map((z) => (
        <mesh key={z} position={[(depth / 2) * dir, 1.22, z]} material={netMat}>
          <planeGeometry args={[depth, 2.44]} />
        </mesh>
      ))}
    </group>
  );
}

function FutbolWorld() {
  const tex = useMemo(() => pitchTexture(), []);
  return (
    <group>
      <Sky top="#4a74d6" bottom="#c9b6ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[105, 68]} />
        <meshToonMaterial map={tex} gradientMap={toon('#fff').gradientMap} />
      </mesh>
      {/* Borde de pasto fuera de la cancha */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[140, 110]} />
        <meshToonMaterial color="#2f8a3f" gradientMap={toon('#fff').gradientMap} />
      </mesh>
      <Goal x={GOAL_X} dir={1} />
      <Goal x={-GOAL_X} dir={-1} />
      <Stand position={[0, 5, -46]} size={[120, 12, 14]} seed={1} />
      <Stand position={[0, 5, 46]} size={[120, 12, 14]} rotation={Math.PI} seed={2} />
      <Stand position={[68, 5, 0]} size={[80, 12, 14]} rotation={-Math.PI / 2} seed={3} />
      <Stand position={[-68, 5, 0]} size={[80, 12, 14]} rotation={Math.PI / 2} seed={4} />
      {/* Banderines */}
      {[
        [52.5, 34],
        [52.5, -34],
        [-52.5, 34],
        [-52.5, -34],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.75, 0]} material={toon('#f6f1e7')}>
            <cylinderGeometry args={[0.03, 0.03, 1.5, 6]} />
          </mesh>
          <mesh position={[0.2, 1.35, 0]} material={toon('#f5b82e')}>
            <boxGeometry args={[0.4, 0.28, 0.02]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ---------- Béisbol ---------- */

function diamondTexture() {
  const S = 512;
  const scale = S / 140; // 140 m de lado, centrado en (0, 0, 55)
  return canvasTexture(S, S, (ctx) => {
    const r = rng(11);
    const toPx = (x: number, z: number) => [S / 2 - x * scale, S - (z + 15) * scale] as const;
    ctx.fillStyle = '#3d9d4a';
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, (i * S) / 16, S, S / 16);
    }
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = r() < 0.5 ? 'rgba(20,70,30,0.16)' : 'rgba(170,230,140,0.1)';
      ctx.fillRect(r() * S, r() * S, 2, 2);
    }
    // Pista de advertencia
    const [hx, hy] = toPx(0, 0);
    ctx.strokeStyle = '#b98a5e';
    ctx.lineWidth = 4.5 * scale;
    ctx.beginPath();
    ctx.arc(hx, hy, 104 * scale, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
    // Tierra del cuadro
    ctx.fillStyle = '#c69769';
    ctx.beginPath();
    ctx.arc(hx, hy, 29 * scale, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.lineTo(hx, hy);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(hx, hy, 4 * scale, 0, Math.PI * 2);
    ctx.fill();
    // Pasto del cuadro
    ctx.fillStyle = '#48ad55';
    ctx.beginPath();
    const inner = BASES.map(([x, , z]) => {
      const cx = 0;
      const cz = BASES[2][2] / 2;
      return toPx(cx + (x - cx) * 0.78, cz + (z - cz) * 0.78);
    });
    inner.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
    // Líneas de foul
    ctx.strokeStyle = '#f4f7ef';
    ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      const [ex, ey] = toPx(s * 75, 75);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  });
}

function BeisbolWorld() {
  const tex = useMemo(() => diamondTexture(), []);
  const wallGeo = useMemo(() => new THREE.CylinderGeometry(108, 108, 3.2, 64, 1, true, -Math.PI / 4, Math.PI / 2), []);
  return (
    <group>
      <Sky top="#2c5bc9" bottom="#ffb98a" />
      <mesh rotation={[-Math.PI / 2, 0, Math.PI]} position={[0, 0, 55]} receiveShadow>
        <planeGeometry args={[140, 140]} />
        <meshToonMaterial map={tex} gradientMap={toon('#fff').gradientMap} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 50]}>
        <planeGeometry args={[400, 400]} />
        <meshToonMaterial color="#2f7d3c" gradientMap={toon('#fff').gradientMap} />
      </mesh>
      {/* Bases y home */}
      {BASES.slice(1).map((b, i) => (
        <mesh key={i} position={[b[0], 0.05, b[2]]} rotation={[0, Math.PI / 4, 0]} material={toon('#ffffff')} castShadow>
          <boxGeometry args={[0.8, 0.12, 0.8]} />
        </mesh>
      ))}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={toon('#ffffff')}>
        <circleGeometry args={[0.5, 5]} />
      </mesh>
      {/* Montículo */}
      <mesh position={[0, 0, 18.4]} material={toon('#c69769')} receiveShadow>
        <cylinderGeometry args={[2.4, 2.8, 0.25, 20]} />
      </mesh>
      {/* Barda del jardín */}
      <mesh geometry={wallGeo} position={[0, 1.6, 0]}>
        <meshToonMaterial color="#1f3a6b" gradientMap={toon('#fff').gradientMap} side={THREE.DoubleSide} />
      </mesh>
      <Stand position={[0, 9, 128]} size={[170, 16, 18]} rotation={Math.PI} seed={5} />
      <Stand position={[-88, 9, 70]} size={[110, 16, 18]} rotation={Math.PI * 0.75} seed={6} />
      <Stand position={[88, 9, 70]} size={[110, 16, 18]} rotation={-Math.PI * 0.75} seed={8} />
      <Stand position={[0, 8, -48]} size={[90, 14, 14]} seed={9} />
    </group>
  );
}

/* ---------- Basketball ---------- */

function courtTexture() {
  const W = 560;
  const H = 300;
  return canvasTexture(W, H, (ctx) => {
    const r = rng(3);
    // Duela
    for (let y = 0; y < H; y += 10) {
      let x = -Math.floor(r() * 80);
      while (x < W) {
        const len = 60 + Math.floor(r() * 80);
        const t = r();
        ctx.fillStyle = t < 0.33 ? '#d9a066' : t < 0.66 ? '#cf955a' : '#e0ab73';
        ctx.fillRect(x, y, len - 1, 9);
        x += len;
      }
      ctx.fillStyle = '#a8703e';
      ctx.fillRect(0, y + 9, W, 1);
    }
    const s = W / 28;
    const cx = W / 2;
    const cy = H / 2;
    // Pintura
    ctx.fillStyle = 'rgba(109,75,216,0.75)';
    ctx.fillRect(W - 5.8 * s, cy - 2.45 * s, 5.8 * s, 4.9 * s);
    ctx.fillRect(0, cy - 2.45 * s, 5.8 * s, 4.9 * s);
    ctx.strokeStyle = '#fbf6ea';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, W - 4, H - 4);
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, H);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 1.8 * s, 0, Math.PI * 2);
    ctx.stroke();
    for (const side of [0, 1]) {
      const hx = side ? W - 1.575 * s : 1.575 * s;
      ctx.strokeRect(side ? W - 5.8 * s : 0, cy - 2.45 * s, 5.8 * s, 4.9 * s);
      ctx.beginPath();
      ctx.arc(hx, cy, 6.75 * s, side ? Math.PI * 0.6 : -Math.PI * 0.4, side ? Math.PI * 1.4 : Math.PI * 0.4);
      ctx.stroke();
    }
  });
}

function Hoop() {
  const rim = useMemo(() => new THREE.TorusGeometry(0.23, 0.025, 8, 24), []);
  const netGeo = useMemo(() => new THREE.CylinderGeometry(0.23, 0.15, 0.45, 12, 3, true), []);
  return (
    <group>
      <mesh position={[RIM[0] + 2, 1.7, 0]} material={toon('#3a3150')} castShadow>
        <boxGeometry args={[0.3, 3.4, 0.3]} />
      </mesh>
      <mesh position={[RIM[0] + 1.2, 3.4, 0]} material={toon('#3a3150')}>
        <boxGeometry args={[1.6, 0.15, 0.15]} />
      </mesh>
      <group position={[RIM[0] + 0.38, 3.45, 0]}>
        <mesh material={toon('#f6f1e7')}>
          <boxGeometry args={[0.05, 1.05, 1.8]} />
        </mesh>
        <mesh position={[-0.03, -0.12, 0]} material={toon('#e8394a')}>
          <boxGeometry args={[0.02, 0.45, 0.59]} />
        </mesh>
      </group>
      <Outlined geometry={rim} color="#ff6b2c" position={RIM} rotation={[Math.PI / 2, 0, 0]} />
      <mesh geometry={netGeo} position={[RIM[0], RIM[1] - 0.24, 0]}>
        <meshBasicMaterial color="#ffffff" wireframe />
      </mesh>
    </group>
  );
}

function BasketballWorld() {
  const tex = useMemo(() => courtTexture(), []);
  return (
    <group>
      <Sky top="#1a1430" bottom="#3a2a5c" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[28, 15]} />
        <meshToonMaterial map={tex} gradientMap={toon('#fff').gradientMap} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshToonMaterial color="#2a2238" gradientMap={toon('#fff').gradientMap} />
      </mesh>
      <Hoop />
      {/* Aro del otro lado (decorativo) */}
      <group rotation={[0, Math.PI, 0]}>
        <Hoop />
      </group>
      <Stand position={[0, 3.5, -13]} size={[44, 8, 8]} seed={12} />
      <Stand position={[0, 3.5, 13]} size={[44, 8, 8]} rotation={Math.PI} seed={13} />
      <Stand position={[21, 3.5, 0]} size={[30, 8, 8]} rotation={-Math.PI / 2} seed={14} />
      {/* Marcador colgante */}
      <mesh position={[0, 11, 0]} material={toon('#120d1c')}>
        <boxGeometry args={[3, 2, 3]} />
      </mesh>
    </group>
  );
}

export function World({ sport }: { sport: SportId }) {
  if (sport === 'beisbol') return <BeisbolWorld />;
  if (sport === 'basketball') return <BasketballWorld />;
  return <FutbolWorld />;
}

/** Color de niebla/fondo por deporte. */
export const FOG: Record<SportId, { color: string; near: number; far: number }> = {
  futbol: { color: '#b7a8f0', near: 60, far: 190 },
  beisbol: { color: '#f0b08c', near: 90, far: 260 },
  basketball: { color: '#2a2040', near: 25, far: 70 },
};
