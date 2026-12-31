import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Maximize2, Minimize2, Move3d, Pause, Play, RotateCcw } from 'lucide-react';
import { AutoLevelModel } from './AutoLevelModel';
import { TotalStationModel } from './TotalStationModel';
import { GnssModel } from './GnssModel';
import { WebGLErrorBoundary } from './WebGLErrorBoundary';
import { useApp } from '../../contexts/AppContext';

export type Equipment3DId = 'sokkia' | 'leica' | 'trimble';

interface LazyProceduralEquipmentViewerProps {
  instrumentId: Equipment3DId;
  title: string;
  fallbackPhotoUrl?: string;
  onReturnToPhotos: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function StudioEnvironmentAndCleanup({ isSoftwareGl }: { isSoftwareGl: boolean }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.08;

    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    return () => {
      try {
        scene.environment = null;
        envTarget.dispose();
        if (!isSoftwareGl) {
          gl.dispose();
        }
      } catch {
        // ignore WebGL teardown noise
      }
    };
  }, [gl, scene, isSoftwareGl]);

  return null;
}

function ContactShadowDisc({
  y,
  radius,
  isLight,
}: {
  y: number;
  radius: number;
  isLight: boolean;
}) {
  const texture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(
        size / 2,
        size / 2,
        size * 0.1,
        size / 2,
        size / 2,
        size * 0.5
      );
      if (isLight) {
        grad.addColorStop(0, 'rgba(24, 20, 17, 0.28)');
        grad.addColorStop(0.6, 'rgba(24, 20, 17, 0.09)');
        grad.addColorStop(1, 'rgba(24, 20, 17, 0)');
      } else {
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
        grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.18)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [isLight]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={false}>
      <circleGeometry args={[radius, 48]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} opacity={0.95} />
    </mesh>
  );
}

function InstrumentRig({
  instrumentId,
  rotating,
  isLight,
}: {
  instrumentId: Equipment3DId;
  rotating: boolean;
  isLight: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (!rotating || !groupRef.current) return;
    groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.34;
  });

  if (instrumentId === 'sokkia') {
    return (
      <group>
        <group ref={groupRef} position={[0, 0.02, 0]}>
          <AutoLevelModel
            position={[0, 0, 0]}
            withTripod={true}
            withDiorama={true}
            scale={0.95}
          />
        </group>
        <ContactShadowDisc y={-1.01} radius={1.45} isLight={isLight} />
      </group>
    );
  }

  if (instrumentId === 'leica') {
    return (
      <group>
        <group ref={groupRef} position={[0, 0.02, 0]}>
          <TotalStationModel
            headY={0.34}
            position={[0, 0, 0]}
            withTripod={true}
            withDiorama={true}
            scale={0.96}
          />
        </group>
        <ContactShadowDisc y={-1.01} radius={1.42} isLight={isLight} />
      </group>
    );
  }

  return (
    <group>
      <group ref={groupRef} position={[0, 0.02, 0]}>
        <GnssModel
          position={[0, 0, 0]}
          scale={0.94}
          withController={false}
          withDiorama={true}
          statusColor="#22C55E"
        />
      </group>
      <ContactShadowDisc y={-1.01} radius={1.45} isLight={isLight} />
    </group>
  );
}

export const LazyProceduralEquipmentViewer: React.FC<LazyProceduralEquipmentViewerProps> = ({
  instrumentId,
  title,
  fallbackPhotoUrl,
  onReturnToPhotos,
}) => {
  const { theme } = useApp();
  const isLight = theme === 'light';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [autoRotate, setAutoRotate] = useState(!isSoftwareGl);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const cameraPos: [number, number, number] =
    instrumentId === 'leica'
      ? [2.35, 1.05, 3.25]
      : instrumentId === 'sokkia'
      ? [2.2, 1.05, 3.45]
      : [2.15, 0.98, 3.4];
  const targetY = 0.08;

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  const handleReset = () => {
    if (controlsRef.current) {
      controlsRef.current.object.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden rounded-2xl transition-colors duration-300 ${
        isLight
          ? 'bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#F6EEE4_65%,#E8D8C6_100%)]'
          : 'bg-[radial-gradient(circle_at_50%_38%,#1D2029_0%,#0B0C10_66%,#000000_100%)]'
      }`}
    >
      <WebGLErrorBoundary
        fallback={
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-5 text-center">
            {fallbackPhotoUrl && (
              <img
                src={fallbackPhotoUrl}
                alt={title}
                className="max-h-[62%] w-auto object-contain rounded-xl"
              />
            )}
            <p className="text-xs font-medium text-[#6E5A49] dark:text-[#A1A1AA]">
              Interactive 3D is unavailable on this browser. Showing studio reference view.
            </p>
            <button
              type="button"
              onClick={onReturnToPhotos}
              className="rounded-xl bg-[#181411] dark:bg-[#168BFF] px-4 py-2 text-xs font-bold text-white"
            >
              Return to Photo View
            </button>
          </div>
        }
      >
        <Canvas
          dpr={isSoftwareGl ? 1 : [1, 2]}
          shadows={!isSoftwareGl}
          frameloop={autoRotate && !isSoftwareGl ? 'always' : 'demand'}
          camera={{ position: cameraPos, fov: 36, near: 0.1, far: 40 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          className="h-full w-full touch-none"
        >
          <fog attach="fog" args={[isLight ? '#EFE2D3' : '#08090C', 7.5, 18]} />
          <hemisphereLight
            args={[isLight ? '#FFF8EE' : '#B8DCFF', isLight ? '#C9B193' : '#18181B', isLight ? 0.95 : 0.78]}
          />
          <directionalLight
            position={[5, 7, 5]}
            intensity={isLight ? 1.6 : 1.5}
            color={isLight ? '#FFF8EC' : '#FFFFFF'}
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
          />
          <directionalLight
            position={[-5, 3, -4]}
            intensity={isLight ? 0.78 : 0.85}
            color={isLight ? '#E7D5C0' : '#7BC4FF'}
          />
          <directionalLight position={[0, -3, 3]} intensity={0.3} />

          <StudioEnvironmentAndCleanup isSoftwareGl={isSoftwareGl} />
          <InstrumentRig instrumentId={instrumentId} rotating={autoRotate} isLight={isLight} />

          <OrbitControls
            ref={controlsRef}
            makeDefault
            enableDamping={!isSoftwareGl}
            dampingFactor={0.075}
            enablePan={false}
            enableZoom
            enableRotate
            rotateSpeed={0.85}
            zoomSpeed={0.9}
            minDistance={1.9}
            maxDistance={6.6}
            maxPolarAngle={Math.PI * 0.56}
            target={[0, targetY, 0]}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Static Top-Left Honest Representation Badge */}
      <div className="pointer-events-none absolute top-3 left-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10px] font-bold ${
            isLight
              ? 'border-[#EAD8C5] bg-white/95 text-[#181411]'
              : 'border-white/15 bg-[#0A0A0A]/95 text-white'
          }`}
        >
          <Move3d className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          Illustrative 3D Model · Drag &amp; Zoom
        </span>
      </div>

      {/* Unified Bottom Control Dock (Solid/RGBA — no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setAutoRotate((prev) => !prev)}
          aria-label={autoRotate ? 'Pause 3D rotation' : 'Play 3D rotation'}
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold shadow-sm transition-colors ${
            isLight
              ? 'border-[#EAD8C5] bg-white/95 text-[#181411] hover:border-[#D49B2A]'
              : 'border-white/15 bg-[#0A0A0A]/95 text-white hover:border-[#168BFF]'
          }`}
        >
          {autoRotate ? (
            <>
              <Pause className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
              <span>Rotate</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset 3D camera view"
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold shadow-sm transition-colors ${
            isLight
              ? 'border-[#EAD8C5] bg-white/95 text-[#181411] hover:border-[#D49B2A]'
              : 'border-white/15 bg-[#0A0A0A]/95 text-white hover:border-[#168BFF]'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen 3D view' : 'Fullscreen 3D view'}
          className={`pointer-events-auto inline-flex items-center justify-center rounded-xl border p-1.5 shadow-sm transition-colors ${
            isLight
              ? 'border-[#EAD8C5] bg-white/95 text-[#181411] hover:border-[#D49B2A]'
              : 'border-white/15 bg-[#0A0A0A]/95 text-white hover:border-[#168BFF]'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          )}
        </button>
      </div>
    </div>
  );
};

export default LazyProceduralEquipmentViewer;
