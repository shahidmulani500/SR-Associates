import React, { Suspense, memo, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  RotateCcw,
  Play,
  Pause,
  Image as ImageIcon,
  Box,
  Compass,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { TotalStationModel } from '../three/TotalStationModel';
import { GnssModel } from '../three/GnssModel';
import { WebGLErrorBoundary } from '../three/WebGLErrorBoundary';
import { useApp } from '../../contexts/AppContext';

export const Hardware3DShowcaseSection: React.FC<{ compact?: boolean }> = memo(({ compact = false }) => {
  const { theme } = useApp();
  const [activeTab, setActiveTab] = useState<'ts10' | 'r12i'>('ts10');
  const [isRotating, setIsRotating] = useState(true);
  const [showPhotoReference, setShowPhotoReference] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [isInView, setIsInView] = useState(true);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsInView(entry.isIntersecting);
        }
      },
      { rootMargin: '120px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  const isLight = theme === 'light';
  const shouldAnimate = isRotating && (isInView || fullscreen);

  return (
    <div
      ref={containerRef}
      className={`relative w-full rounded-2xl border transition-all duration-300 overflow-hidden ${
        isLight
          ? 'bg-[#FCF8F0] border-[#DCCCB4] shadow-lg text-[#241A12]'
          : 'bg-[#0A0A0A] border-[#242424] shadow-instrument text-white'
      } ${fullscreen ? 'fixed inset-4 z-50 rounded-2xl' : ''}`}
    >
      {/* Top Instrument Selector & Controls Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b ${
          isLight ? 'bg-[#EDE3D0]/90 border-[#DCCCB4]' : 'bg-[#050505]/90 border-[#242424]'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg p-1 border border-[#DCCCB4] dark:border-[#242424] bg-[#FCF8F0] dark:bg-[#0A0A0A]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('ts10');
                setShowPhotoReference(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'ts10'
                  ? 'bg-[#8C5828] dark:bg-[#168BFF] text-white shadow-sm'
                  : 'text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white'
              }`}
            >
              Leica TS10 Total Station
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('r12i');
                setShowPhotoReference(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'r12i'
                  ? 'bg-[#8C5828] dark:bg-[#168BFF] text-white shadow-sm'
                  : 'text-[#614F3D] dark:text-[#A1A1AA] hover:text-[#241A12] dark:hover:text-white'
              }`}
            >
              Trimble GPS R12i
            </button>
          </div>
        </div>

        {/* 3D Simulation Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPhotoReference((p) => !p)}
            title={showPhotoReference ? 'Switch back to interactive 3D simulation' : 'View field reference photo'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
              showPhotoReference
                ? 'border-[#8C5828] dark:border-[#168BFF] bg-[#8C5828]/15 dark:bg-[#168BFF]/10 text-[#8C5828] dark:text-[#00C8FF]'
                : isLight
                ? 'border-[#DCCCB4] bg-[#FCF8F0] text-[#2E2218] hover:border-[#8C5828]'
                : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
            }`}
          >
            {showPhotoReference ? <Box className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{showPhotoReference ? '3D Model' : 'Real Photo'}</span>
          </button>

          {!showPhotoReference && (
            <>
              <button
                type="button"
                onClick={() => setIsRotating((p) => !p)}
                title={isRotating ? 'Pause 360° rotation' : 'Resume 360° rotation'}
                className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
                  isRotating
                    ? 'border-[#8C5828]/45 dark:border-[#168BFF]/40 text-[#8C5828] dark:text-[#00C8FF] bg-[#8C5828]/12 dark:bg-[#168BFF]/10'
                    : isLight
                    ? 'border-[#DCCCB4] bg-[#FCF8F0] text-[#2E2218] hover:border-[#8C5828]'
                    : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
                }`}
                aria-label={isRotating ? 'Pause 360 rotation' : 'Resume 360 rotation'}
              >
                {isRotating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={resetCamera}
                title="Reset Camera Angle"
                className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
                  isLight
                    ? 'border-[#DCCCB4] bg-[#FCF8F0] text-[#2E2218] hover:border-[#8C5828]'
                    : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
                }`}
                aria-label="Reset camera angle"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFullscreen((p) => !p)}
            title={fullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
            className={`hidden sm:inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
              isLight
                ? 'border-[#DCCCB4] bg-[#FCF8F0] text-[#2E2218] hover:border-[#8C5828]'
                : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
            }`}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Uninterrupted Clean 3D Instrument Viewport */}
      <div
        className={`relative w-full ${
          fullscreen ? 'h-[calc(100vh-110px)]' : compact ? 'h-[380px] sm:h-[440px]' : 'h-[450px] sm:h-[520px]'
        }`}
      >
        {showPhotoReference ? (
          <div className="relative h-full w-full overflow-hidden flex items-center justify-center bg-[#EDE3D0] dark:bg-[#050505]">
            <img
              src={activeTab === 'ts10' ? '/assets/aistudio/ts10_1f19a925.jpg' : '/assets/aistudio/rover_0f531264.jpg'}
              alt={activeTab === 'ts10' ? 'Leica TS10 Total Station photo reference' : 'Trimble GPS R12i photo reference'}
              className="h-full w-full object-contain p-4 transition-transform duration-500"
              loading="lazy"
              decoding="async"
            />
            <div className="absolute bottom-4 left-4 rounded-lg bg-[#241A12]/85 dark:bg-black/80 backdrop-blur-md px-3 py-1.5 text-xs text-white border border-white/10">
              {activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble GPS R12i'}
            </div>
          </div>
        ) : (
          <WebGLErrorBoundary
            fallback={
              <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                <img
                  src={activeTab === 'ts10' ? '/assets/aistudio/ts10_1f19a925.jpg' : '/assets/aistudio/rover_0f531264.jpg'}
                  alt={activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble GPS R12i'}
                  className="max-h-[320px] object-contain rounded-xl"
                />
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="h-full w-full flex items-center justify-center">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#614F3D] dark:text-[#A1A1AA]">
                    <span className="h-2 w-2 rounded-full bg-[#8C5828] dark:bg-[#168BFF] animate-ping" />
                    Initializing 3D Instrument Model…
                  </div>
                </div>
              }
            >
              <Canvas
                dpr={[1, 1.75]}
                frameloop={shouldAnimate ? 'always' : 'demand'}
                camera={{
                  position: activeTab === 'ts10' ? [2.6, 1.4, 3.4] : [2.2, 1.2, 2.9],
                  fov: 38,
                }}
                gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
                style={{
                  background: isLight
                    ? 'radial-gradient(circle at 50% 40%, #FCF8F0 0%, #EDE3D0 100%)'
                    : 'radial-gradient(circle at 50% 40%, #111111 0%, #000000 100%)',
                }}
              >
                <ambientLight intensity={isLight ? 0.95 : 0.78} />
                <directionalLight position={[6, 8, 5]} intensity={isLight ? 1.35 : 1.25} castShadow />
                <directionalLight
                  position={[-5, 4, -4]}
                  intensity={isLight ? 0.72 : 0.55}
                  color={isLight ? '#F5DEC0' : '#7CB4E8'}
                />
                <pointLight position={[0, 3, 2.5]} intensity={0.42} color="#FFE7C2" />

                <group position={[0, activeTab === 'ts10' ? -0.1 : 0.05, 0]}>
                  {activeTab === 'ts10' ? (
                    <TotalStationModel headY={0.34} position={[0, 0, 0]} withTripod={true} scale={1.06} />
                  ) : (
                    <GnssModel position={[0, -0.05, 0]} scale={1.12} withController={true} statusColor="#3AD97E" />
                  )}
                </group>

                <gridHelper
                  args={[8, 16, isLight ? '#B89B74' : '#168BFF', isLight ? '#DCCCB4' : '#242424']}
                  position={[0, -0.82, 0]}
                />

                <OrbitControls
                  ref={controlsRef}
                  enableZoom={true}
                  enablePan={false}
                  autoRotate={shouldAnimate}
                  autoRotateSpeed={1.8}
                  minDistance={2.0}
                  maxDistance={6.0}
                  target={[0, activeTab === 'ts10' ? 0.4 : 0.35, 0]}
                  dampingFactor={0.08}
                  rotateSpeed={0.8}
                />
              </Canvas>
            </Suspense>
          </WebGLErrorBoundary>
        )}

        {/* Minimal Instrument Title & Interaction Hint */}
        <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold backdrop-blur-md border ${
              isLight
                ? 'bg-[#FCF8F0]/90 text-[#241A12] border-[#DCCCB4] shadow-sm'
                : 'bg-black/80 text-white border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#8C5828] dark:text-[#168BFF]" />
            <span>{activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble GPS R12i'}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] backdrop-blur-md border ${
              isLight
                ? 'bg-[#FCF8F0]/80 text-[#614F3D] border-[#DCCCB4]'
                : 'bg-black/60 text-[#A1A1AA] border-white/5'
            }`}
          >
            <Compass className="w-3 h-3 text-emerald-600 dark:text-emerald-400 animate-spin" style={{ animationDuration: '8s' }} />
            <span>360° Interactive View · Drag to rotate</span>
          </div>
        </div>
      </div>
    </div>
  );
});

Hardware3DShowcaseSection.displayName = 'Hardware3DShowcaseSection';
