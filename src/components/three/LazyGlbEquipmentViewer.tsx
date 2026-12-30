import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Bounds, Center, OrbitControls, useGLTF } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RotateCcw, Move3d } from 'lucide-react';
import { WebGLErrorBoundary } from './WebGLErrorBoundary';
import { useApp } from '../../contexts/AppContext';

interface LazyGlbEquipmentViewerProps {
  url: string;
  title: string;
  fallbackPhotoUrl?: string;
  onReturnToPhotos: () => void;
}

function GlbScene({ url }: { url: string }) {
  const gltf = useGLTF(url);

  useEffect(() => {
    return () => {
      try {
        gltf.scene.traverse((obj) => {
          const mesh = obj as {
            geometry?: { dispose?: () => void };
            material?:
              | { dispose?: () => void; map?: { dispose?: () => void } }
              | Array<{ dispose?: () => void; map?: { dispose?: () => void } }>;
          };
          if (mesh.geometry?.dispose) mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => {
              m?.map?.dispose?.();
              m?.dispose?.();
            });
          } else if (mesh.material) {
            mesh.material.map?.dispose?.();
            mesh.material.dispose?.();
          }
        });
      } catch {
        // ignore disposal errors
      }
    };
  }, [gltf]);

  return (
    <Bounds fit clip observe margin={1.2}>
      <Center>
        <primitive object={gltf.scene} />
      </Center>
    </Bounds>
  );
}

function WebGLCleanupOnUnmount() {
  const { gl } = useThree();
  useEffect(() => {
    return () => {
      try {
        gl.dispose();
      } catch {
        // ignore context teardown errors
      }
    };
  }, [gl]);
  return null;
}

export const LazyGlbEquipmentViewer: React.FC<LazyGlbEquipmentViewerProps> = ({
  url,
  title,
  fallbackPhotoUrl,
  onReturnToPhotos,
}) => {
  const { theme } = useApp();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const isLight = theme === 'light';

  useEffect(() => {
    return () => {
      try {
        useGLTF.clear(url);
      } catch {
        // ignore cache clear issues
      }
    };
  }, [url]);

  const handleReset = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl transition-colors duration-300 ${
        isLight
          ? 'bg-[radial-gradient(circle_at_50%_40%,#FFFFFF_0%,#FDF1E6_70%,#F3E1CE_100%)]'
          : 'bg-[radial-gradient(circle_at_50%_40%,#141418_0%,#070709_65%,#000000_100%)]'
      }`}
    >
      <WebGLErrorBoundary
        fallback={
          <div className="h-full w-full flex flex-col items-center justify-center gap-3 p-5 text-center">
            {fallbackPhotoUrl && (
              <img
                src={fallbackPhotoUrl}
                alt={title}
                className="max-h-[65%] w-auto object-contain rounded-xl"
              />
            )}
            <p className="text-xs font-medium text-[#6E5A49] dark:text-[#A1A1AA]">
              Could not load this 3D model file. Returning to real photographs is recommended.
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
        <Suspense
          fallback={
            <div className="h-full w-full flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#6E5A49] dark:text-[#A1A1AA]">
              <span className="h-5 w-5 rounded-full border-2 border-[#D49B2A] dark:border-[#168BFF] border-t-transparent animate-spin" />
              Loading interactive 3D model…
            </div>
          }
        >
          <Canvas
            dpr={[1, 1.75]}
            camera={{ position: [0, 1.1, 3.6], fov: 38 }}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            className="h-full w-full touch-none"
          >
            <ambientLight intensity={isLight ? 1.1 : 0.85} />
            <directionalLight position={[6, 8, 5]} intensity={isLight ? 1.35 : 1.25} />
            <directionalLight
              position={[-5, 3, -5]}
              intensity={isLight ? 0.65 : 0.7}
              color={isLight ? '#FFF1DC' : '#80C8FF'}
            />
            <directionalLight position={[0, -4, 3]} intensity={0.35} />
            <GlbScene url={url} />
            <OrbitControls
              ref={controlsRef}
              makeDefault
              enableDamping
              dampingFactor={0.075}
              enablePan={false}
              enableZoom
              enableRotate
              rotateSpeed={0.85}
              zoomSpeed={0.9}
              minDistance={0.9}
              maxDistance={9}
            />
            <WebGLCleanupOnUnmount />
          </Canvas>
        </Suspense>
      </WebGLErrorBoundary>

      {/* Bottom Interactive Controls (Reset View + Hint) */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5]/80 dark:border-white/10 bg-white/90 dark:bg-black/80 backdrop-blur-md px-2.5 py-1 text-[10px] font-semibold text-[#5A4839] dark:text-[#D4D4D8]">
          <Move3d className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          Drag to rotate · Pinch / scroll to zoom
        </span>
        <button
          type="button"
          onClick={handleReset}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-[#EAD8C5] dark:border-white/15 bg-white/95 dark:bg-[#0A0A0A]/90 backdrop-blur-md px-3 py-1.5 text-[11px] font-bold text-[#181411] dark:text-white shadow-sm hover:border-[#D49B2A] dark:hover:border-[#168BFF] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#B47B1B] dark:text-[#00C8FF]" />
          Reset View
        </button>
      </div>
    </div>
  );
};

export default LazyGlbEquipmentViewer;
