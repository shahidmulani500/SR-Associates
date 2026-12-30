import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { Move3d, Pause, Play, RotateCcw } from 'lucide-react';
import { TotalStationModel } from './TotalStationModel';
import { GnssModel } from './GnssModel';
import { WebGLErrorBoundary } from './WebGLErrorBoundary';
import { useApp } from '../../contexts/AppContext';

interface LazyProceduralEquipmentViewerProps {
  instrumentId: 'leica' | 'trimble';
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
        size * 0.08,
        size / 2,
        size / 2,
        size * 0.5
      );
      if (isLight) {
        grad.addColorStop(0, 'rgba(24, 20, 17, 0.34)');
        grad.addColorStop(0.55, 'rgba(24, 20, 17, 0.12)');
        grad.addColorStop(1, 'rgba(24, 20, 17, 0)');
      } else {
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
        grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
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
  instrumentId: 'leica' | 'trimble';
  rotating: boolean;
  isLight: boolean;
}) {
  const groupRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    if (!rotating || !groupRef.current) return;
    groupRef.current.rotation.y += Math.min(delta, 0.05) * 0.38;
  });

  if (instrumentId === 'leica') {
    return (
      <group>
        <group ref={groupRef} position={[0, -0.02, 0]}>
          <TotalStationModel headY={0.34} position={[0, 0, 0]} withTripod={true} scale={1.08} />
        </group>
        <ContactShadowDisc y={-0.91} radius={1.05} isLight={isLight} />
        <gridHelper
          args={[7, 14, isLight ? '#C9A263' : '#168BFF', isLight ? '#E7D5BE' : '#23232A']}
          position={[0, -0.92, 0]}
        />
      </group>
    );
  }

  return (
    <group>
      <group ref={groupRef} position={[0, -0.1, 0]}>
        <GnssModel position={[0, 0, 0]} scale={0.98} withController={true} statusColor="#22C55E" />
      </group>
      <ContactShadowDisc y={-0.94} radius={0.85} isLight={isLight} />
      <gridHelper
        args={[7, 14, isLight ? '#C9A263' : '#00C8FF', isLight ? '#E7D5BE' : '#23232A']}
        position={[0, -0.95, 0]}
      />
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
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [autoRotate, setAutoRotate] = useState(!isSoftwareGl);

  const cameraPos: [number, number, number] =
    instrumentId === 'leica' ? [2.35, 1.15, 2.85] : [1.95, 0.95, 2.75];
  const targetY = instrumentId === 'leica' ? 0.25 : 0.18;

  const handleReset = () => {
    if (controlsRef.current) {
      controlsRef.current.object.position.set(cameraPos[0], cameraPos[1], cameraPos[2]);
      controlsRef.current.target.set(0, targetY, 0);
      controlsRef.current.update();
    }
  };

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl transition-colors duration-300 ${
        isLight
          ? 'bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#FDF1E6_68%,#EED8BE_100%)]'
          : 'bg-[radial-gradient(circle_at_50%_38%,#181920_0%,#09090D_66%,#000000_100%)]'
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
              3D graphics are unavailable on this browser. Returning to real photographs.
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
          camera={{ position: cameraPos, fov: 38, near: 0.1, far: 40 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          className="h-full w-full touch-none"
        >
          <fog attach="fog" args={[isLight ? '#F4E3CE' : '#060608', 6.5, 16]} />
          <hemisphereLight
            args={[isLight ? '#FFF8EE' : '#B8DCFF', isLight ? '#C9B193' : '#18181B', isLight ? 0.9 : 0.72]}
          />
          <directionalLight
            position={[5, 7, 5]}
            intensity={isLight ? 1.55 : 1.45}
            color={isLight ? '#FFF6E6' : '#FFFFFF'}
            castShadow={!isSoftwareGl}
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0005}
            shadow-normalBias={0.02}
          />
          <directionalLight
            position={[-5, 3, -4]}
            intensity={isLight ? 0.75 : 0.8}
            color={isLight ? '#E7D5C0' : '#7BC4FF'}
          />
          <directionalLight position={[0, -3, 3]} intensity={0.32} />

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
            minDistance={1.55}
            maxDistance={6.2}
            maxPolarAngle={Math.PI * 0.56}
            target={[0, targetY, 0]}
          />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Top-Left Static Instrument Label (No pulsating dots, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[10px] font-bold ${
            isLight
              ? 'border-[#EAD8C5] bg-white/95 text-[#181411]'
              : 'border-white/15 bg-[#0A0A0A]/95 text-white'
          }`}
        >
          <Move3d className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          Interactive 3D · Drag &amp; Zoom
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
      </div>
    </div>
  );
};

export default LazyProceduralEquipmentViewer;
