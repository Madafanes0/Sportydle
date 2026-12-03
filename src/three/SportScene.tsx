'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SportId } from '@/game/types';
import { FOG, World } from './environments';
import { KITS, createPlayer } from './rig';
import { basketballDirector } from './scenes/basketball';
import { beisbolDirector } from './scenes/beisbol';
import type { Clip, Frame, SceneEvent, SportDirector } from './scenes/common';
import { futbolDirector } from './scenes/futbol';
import { OUTLINE, canvasTexture, toon } from './toon';

/**
 * Resolución máxima del render (píxeles de render por píxel CSS). Con 1.5 y
 * antialias la imagen se ve limpia sin cargar de más las pantallas retina.
 * Bájalo (p. ej. 0.5) y usa `image-rendering: pixelated` para un look retro.
 */
export const PIXEL_RATIO = 1.5;

const DIRECTORS: Record<SportId, SportDirector> = {
  futbol: futbolDirector,
  beisbol: beisbolDirector,
  basketball: basketballDirector,
};

export type Banner = { text: string; tone: 'trick' | 'score' | 'bad' };

export function SportScene({
  sport,
  progress,
  event,
  onDone,
  onBanner,
  onReady,
}: {
  sport: SportId;
  /** Posición actual (se usa al montar y cuando no hay animación). */
  progress: number;
  event: SceneEvent | null;
  onDone: (eventId: number) => void;
  onBanner: (banner: Banner) => void;
  /** Se llama una vez, cuando la escena ya dibujó su primer cuadro. */
  onReady?: () => void;
}) {
  const fog = FOG[sport];
  return (
    <Canvas
      key={sport}
      dpr={[1, PIXEL_RATIO]}
      shadows
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 42, near: 0.1, far: 800, position: [0, 5, -10] }}
      style={{ width: '100%', height: '100%' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <color attach="background" args={[fog.color]} />
      <fog attach="fog" args={[fog.color, fog.near, fog.far]} />
      <hemisphereLight args={['#e6ecff', '#4a3a5a', sport === 'basketball' ? 1.1 : 0.9]} />
      <World sport={sport} />
      <Actor sport={sport} progress={progress} event={event} onDone={onDone} onBanner={onBanner} onReady={onReady} />
    </Canvas>
  );
}

function ballTexture(sport: SportId) {
  return canvasTexture(64, 32, (ctx) => {
    if (sport === 'futbol') {
      ctx.fillStyle = '#f6f4ee';
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = '#1b1724';
      for (const [x, y] of [
        [8, 8],
        [24, 20],
        [40, 8],
        [56, 20],
        [16, 28],
        [48, 28],
      ])
        ctx.fillRect(x - 4, y - 4, 8, 7);
    } else if (sport === 'beisbol') {
      ctx.fillStyle = '#f8f5ec';
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = '#d8323b';
      for (let x = 0; x < 64; x += 4) {
        ctx.fillRect(x, 10 + Math.sin(x / 10) * 5, 2, 2);
        ctx.fillRect(x, 20 - Math.sin(x / 10) * 5, 2, 2);
      }
    } else {
      ctx.fillStyle = '#e8702a';
      ctx.fillRect(0, 0, 64, 32);
      ctx.fillStyle = '#2a1408';
      ctx.fillRect(0, 15, 64, 2);
      ctx.fillRect(15, 0, 2, 32);
      ctx.fillRect(47, 0, 2, 32);
    }
  });
}

const BALL_RADIUS: Record<SportId, number> = { futbol: 0.11, beisbol: 0.075, basketball: 0.12 };

function Actor({
  sport,
  progress,
  event,
  onDone,
  onBanner,
  onReady,
}: {
  sport: SportId;
  progress: number;
  event: SceneEvent | null;
  onDone: (id: number) => void;
  onBanner: (b: Banner) => void;
  onReady?: () => void;
}) {
  const director = DIRECTORS[sport];
  const player = useMemo(() => createPlayer(KITS[sport]), [sport]);
  const { camera } = useThree();

  const ball = useMemo(() => {
    const r = BALL_RADIUS[sport];
    const geo = new THREE.SphereGeometry(r, 16, 12);
    const g = new THREE.Group();
    const mesh = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: ballTexture(sport), gradientMap: toon('#fff').gradientMap }));
    mesh.castShadow = true;
    const outline = new THREE.Mesh(geo, OUTLINE);
    outline.scale.setScalar(1.15);
    g.add(mesh, outline);
    return g;
  }, [sport]);

  // Bate (solo béisbol), en la mano derecha.
  const bat = useMemo(() => {
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.04, 0.019, 0.86, 12);
    // El mango queda en la mano y el barril sale hacia +y.
    geo.translate(0, 0.36, 0);
    const mesh = new THREE.Mesh(geo, toon('#c8915a'));
    mesh.castShadow = true;
    const outline = new THREE.Mesh(geo, OUTLINE);
    outline.scale.set(1.25, 1.02, 1.25);
    g.add(mesh, outline);
    // En la mano, el antebrazo apunta a -y local: el bate sigue esa dirección,
    // inclinado hacia atrás (sobre el hombro) en la postura de bateo.
    g.rotation.set(Math.PI - 0.55, 0, 0);
    g.visible = false;
    return g;
  }, []);

  useEffect(() => {
    player.rightHand.add(bat);
    return () => {
      player.rightHand.remove(bat);
    };
  }, [player, bat]);

  const light = useRef<THREE.DirectionalLight>(null);
  const state = useRef({
    queue: [] as Clip[],
    clip: null as Clip | null,
    clipStart: 0,
    progress,
    pendingId: null as number | null,
    lastEventId: null as number | null,
    camPos: new THREE.Vector3(),
    camLook: new THREE.Vector3(),
    camReady: false,
    lastBall: new THREE.Vector3(),
  });
  const callbacks = useRef({ onDone, onBanner, onReady });
  callbacks.current = { onDone, onBanner, onReady };
  const ready = useRef(false);

  // Mientras no hay animación, la posición sigue a la del juego (p. ej. al cargar un run guardado).
  useEffect(() => {
    const s = state.current;
    if (!s.clip && !s.queue.length && s.pendingId === null) s.progress = progress;
  }, [progress]);

  useEffect(() => {
    if (!event || event.id === state.current.lastEventId) return;
    const s = state.current;
    s.lastEventId = event.id;
    s.queue.push(...director.clips(event));
    s.pendingId = event.id;
    s.progress = event.kind === 'correct' ? event.after : event.at;
  }, [event, director]);

  useFrame((three, dt) => {
    const s = state.current;
    const now = three.clock.elapsedTime;
    if (!ready.current) {
      ready.current = true;
      callbacks.current.onReady?.();
    }

    // Avanza la cola de clips.
    if (s.clip && now - s.clipStart >= s.clip.duration) s.clip = null;
    if (!s.clip && s.queue.length) {
      s.clip = s.queue.shift()!;
      s.clipStart = now;
      if (s.clip.banner) callbacks.current.onBanner(s.clip.banner);
    }
    if (!s.clip && !s.queue.length && s.pendingId !== null) {
      const id = s.pendingId;
      s.pendingId = null;
      callbacks.current.onDone(id);
    }

    const frame: Frame = s.clip ? s.clip.sample(Math.min(now - s.clipStart, s.clip.duration)) : director.idle(s.progress, now);

    // Muñeco
    player.root.position.set(frame.pos[0], frame.pos[1] + (frame.lift ?? 0), frame.pos[2]);
    player.root.rotation.y = frame.facing;
    player.body.rotation.x = frame.bodyPitch ?? 0;
    player.apply(frame.pose);
    bat.visible = !!frame.bat;

    // Balón (rueda según lo que se mueve)
    if (frame.ball) {
      ball.visible = true;
      const r = BALL_RADIUS[sport];
      const next = new THREE.Vector3(...frame.ball);
      const d = next.distanceTo(s.lastBall);
      if (d < 3) {
        ball.rotation.x += (d / r) * 0.6;
        ball.rotation.z -= (d / r) * 0.3;
      }
      ball.position.copy(next);
      s.lastBall.copy(next);
    } else ball.visible = false;

    // Cámara suavizada
    const target = new THREE.Vector3(...frame.cam.pos);
    const look = new THREE.Vector3(...frame.cam.look);
    if (!s.camReady) {
      s.camPos.copy(target);
      s.camLook.copy(look);
      s.camReady = true;
    } else {
      const k = 1 - Math.exp(-(frame.camSpeed ?? 4) * dt);
      s.camPos.lerp(target, k);
      s.camLook.lerp(look, k);
    }
    camera.position.copy(s.camPos);
    camera.lookAt(s.camLook);

    // La luz con sombra sigue al jugador para que la sombra se vea nítida.
    if (light.current) {
      light.current.position.set(frame.pos[0] - 10, 22, frame.pos[2] - 6);
      light.current.target.position.set(frame.pos[0], 0, frame.pos[2]);
      light.current.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <directionalLight
        ref={light}
        intensity={2.2}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-bias={-0.0008}
      />
      <primitive object={player.root} />
      <primitive object={ball} />
    </>
  );
}
