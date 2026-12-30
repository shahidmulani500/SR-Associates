import React, { Suspense, useRef, useState } from 'react';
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
  CheckCircle2,
  Sparkles,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { TotalStationModel } from '../three/TotalStationModel';
import { GnssModel } from '../three/GnssModel';
import { WebGLErrorBoundary } from '../three/WebGLErrorBoundary';
import { useApp } from '../../contexts/AppContext';

export const Hardware3DShowcaseSection: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { theme } = useApp();
  const [activeTab, setActiveTab] = useState<'ts10' | 'r12i'>('ts10');
  const [isRotating, setIsRotating] = useState(true);
  const [showPhotoReference, setShowPhotoReference] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const resetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
    }
  };

  const isLight = theme === 'light';

  const ts10Specs = [
    { label: 'Angular Accuracy', value: '1" / 2" (0.3 mgon)' },
    { label: 'Prism EDM Range', value: 'Up to 3,500 m (1 mm + 1.5 ppm)' },
    { label: 'Non-Prism EDM', value: 'PinPoint R1000 (1,000 m)' },
    { label: 'Field Software', value: 'Leica Captivate Touchscreen' },
    { label: 'Compensation', value: 'Quadruple Axis Leveling' },
  ];

  const r12iSpecs = [
    { label: 'GNSS Engine', value: 'Trimble ProPoint (672 Channels)' },
    { label: 'Tilt Technology', value: 'Trimble TIP IMU-based (No calibration)' },
    { label: 'Positioning Modes', value: 'RTK Fixed, VRS, CenterPoint RTX' },
    { label: 'Accuracy', value: 'Horizontal: 8 mm + 1 ppm / Vert: 15 mm' },
    { label: 'Protection Rating', value: 'IP67 Dust & Water Immersion' },
  ];

  return (
    <div
      className={`relative w-full rounded-2xl border transition-all duration-300 overflow-hidden ${
        isLight
          ? 'bg-white border-slate-200 shadow-lg text-slate-900'
          : 'bg-[#0A0A0A] border-[#242424] shadow-instrument text-white'
      } ${fullscreen ? 'fixed inset-4 z-50 rounded-2xl' : ''}`}
    >
      {/* Top Instrument Selector Bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b ${
          isLight ? 'bg-slate-50/80 border-slate-200' : 'bg-[#050505]/90 border-[#242424]'
        }`}
      >
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-lg p-1 border border-slate-200 dark:border-[#242424] bg-white dark:bg-[#0A0A0A]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('ts10');
                setShowPhotoReference(false);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                activeTab === 'ts10'
                  ? 'bg-[#168BFF] text-white shadow-sm'
                  : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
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
                  ? 'bg-[#168BFF] text-white shadow-sm'
                  : 'text-slate-600 dark:text-[#A1A1AA] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Trimble R12i GNSS Receiver
            </button>
          </div>
        </div>

        {/* 3D Simulation Controls Toolbar */}
        <div className="flex items-center gap-1.5">
          {/* Toggle Photo vs 3D */}
          <button
            type="button"
            onClick={() => setShowPhotoReference((p) => !p)}
            title={showPhotoReference ? 'Switch back to interactive 3D simulation' : 'View real field reference photo'}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
              showPhotoReference
                ? 'border-[#168BFF] bg-[#168BFF]/10 text-[#168BFF] dark:text-[#00C8FF]'
                : isLight
                ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
            }`}
          >
            {showPhotoReference ? <Box className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{showPhotoReference ? '3D Model' : 'Real Photo'}</span>
          </button>

          {!showPhotoReference && (
            <>
              {/* Auto-Rotate Play/Pause */}
              <button
                type="button"
                onClick={() => setIsRotating((p) => !p)}
                title={isRotating ? 'Pause 360° rotation' : 'Resume 360° rotation'}
                className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
                  isRotating
                    ? 'border-[#168BFF]/40 text-[#168BFF] dark:text-[#00C8FF] bg-[#168BFF]/10'
                    : isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
                }`}
                aria-label={isRotating ? 'Pause 360 rotation' : 'Resume 360 rotation'}
              >
                {isRotating ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>

              {/* Reset View Button */}
              <button
                type="button"
                onClick={resetCamera}
                title="Reset Camera Angle"
                className={`inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
                  isLight
                    ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
                }`}
                aria-label="Reset camera angle"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={() => setFullscreen((p) => !p)}
            title={fullscreen ? 'Exit Fullscreen' : 'Expand Fullscreen'}
            className={`hidden sm:inline-flex items-center justify-center h-8 w-8 rounded-lg border text-xs transition-colors ${
              isLight
                ? 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                : 'border-[#242424] bg-[#0A0A0A] text-[#A1A1AA] hover:border-[#3A3A3A] hover:text-white'
            }`}
            aria-label={fullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
          >
            {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Viewport Area */}
      <div className={`relative w-full ${fullscreen ? 'h-[calc(100vh-210px)]' : compact ? 'h-[360px] sm:h-[420px]' : 'h-[440px] sm:h-[500px]'}`}>
        {showPhotoReference ? (
          <div className="relative h-full w-full overflow-hidden flex items-center justify-center bg-slate-950">
            <img
              src={activeTab === 'ts10' ? '/assets/aistudio/ts10_1f19a925.jpg' : '/assets/aistudio/rover_0f531264.jpg'}
              alt={activeTab === 'ts10' ? 'Leica TS10 Total Station photo reference' : 'Trimble R12i GNSS receiver photo reference'}
              className="h-full w-full object-contain p-4 transition-transform duration-500"
            />
            <div className="absolute bottom-4 left-4 rounded-lg bg-black/80 backdrop-blur-md px-3 py-1.5 text-xs text-white border border-white/10">
              Field Reference Photograph: {activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble R12i GNSS'}
            </div>
          </div>
        ) : (
          <WebGLErrorBoundary
            fallback={
              <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                <img
                  src={activeTab === 'ts10' ? '/assets/aistudio/ts10_1f19a925.jpg' : '/assets/aistudio/rover_0f531264.jpg'}
                  alt={activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble R12i GNSS'}
                  className="max-h-[300px] object-contain rounded-xl"
                />
                <p className="mt-3 text-xs text-slate-500 dark:text-zinc-400">
                  Showing high-resolution hardware photography.
                </p>
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="h-full w-full flex items-center justify-center">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-zinc-400">
                    <span className="h-2 w-2 rounded-full bg-[#168BFF] animate-ping" />
                    Initializing 3D Instrument Model…
                  </div>
                </div>
              }
            >
              <Canvas
                frameloop={isRotating ? 'always' : 'demand'}
                camera={{
                  position: activeTab === 'ts10' ? [2.6, 1.4, 3.4] : [2.2, 1.2, 2.9],
                  fov: 38,
                }}
                gl={{ antialias: true, alpha: true }}
                style={{
                  background: isLight
                    ? 'radial-gradient(circle at 50% 40%, #FFFFFF 0%, #F1F5F9 100%)'
                    : 'radial-gradient(circle at 50% 40%, #111111 0%, #000000 100%)',
                }}
              >
                {/* Studio Lighting Setup */}
                <ambientLight intensity={isLight ? 0.9 : 0.75} />
                <directionalLight position={[6, 8, 5]} intensity={isLight ? 1.4 : 1.25} castShadow />
                <directionalLight position={[-5, 4, -4]} intensity={isLight ? 0.7 : 0.55} color={isLight ? '#E0F2FE' : '#7CB4E8'} />
                <pointLight position={[0, 3, 2.5]} intensity={0.4} color="#FFE7C2" />

                {/* 3D Models */}
                <group position={[0, activeTab === 'ts10' ? -0.1 : 0.05, 0]}>
                  {activeTab === 'ts10' ? (
                    <TotalStationModel headY={0.34} position={[0, 0, 0]} withTripod={true} scale={1.05} />
                  ) : (
                    <GnssModel position={[0, -0.05, 0]} scale={1.12} withController={true} statusColor="#3AD97E" />
                  )}
                </group>

                {/* Ground Reference Grid */}
                <gridHelper
                  args={[8, 16, isLight ? '#94A3B8' : '#168BFF', isLight ? '#CBD5E1' : '#242424']}
                  position={[0, -0.82, 0]}
                />

                {/* Orbit Controls with 360 degree smooth rotation and touch gestures */}
                <OrbitControls
                  ref={controlsRef}
                  enableZoom={true}
                  enablePan={false}
                  autoRotate={isRotating}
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

        {/* Floating Interactive Badge */}
        <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold backdrop-blur-md border ${
              isLight
                ? 'bg-white/90 text-slate-800 border-slate-200 shadow-sm'
                : 'bg-black/80 text-white border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#168BFF]" />
            <span>{activeTab === 'ts10' ? 'Leica TS10 Total Station' : 'Trimble R12i GNSS Receiver'}</span>
          </div>

          <div
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] backdrop-blur-md border ${
              isLight
                ? 'bg-white/80 text-slate-500 border-slate-200'
                : 'bg-black/60 text-[#A1A1AA] border-white/5'
            }`}
          >
            <Compass className="w-3 h-3 text-emerald-500 animate-spin" style={{ animationDuration: '8s' }} />
            <span>Interactive 360° Simulation · Drag to inspect</span>
          </div>
        </div>

        {/* Floating Quick Specifications Pill */}
        <div className="pointer-events-none absolute bottom-4 right-4 hidden md:block max-w-xs">
          <div
            className={`rounded-xl p-3 text-xs backdrop-blur-md border ${
              isLight
                ? 'bg-white/95 border-slate-200/90 text-slate-800 shadow-md'
                : 'bg-[#0A0A0A]/95 border-[#242424] text-white'
            }`}
          >
            <p className="font-display font-bold text-[11px] uppercase tracking-wider text-[#168BFF] dark:text-[#00C8FF] mb-1.5">
              Instrument Profile
            </p>
            <p className="text-[11px] leading-snug text-slate-600 dark:text-[#A1A1AA]">
              {activeTab === 'ts10'
                ? 'High-precision optical angle & coaxial EDM measurement for cadastral boundaries, urban plots and civil structures.'
                : 'Multi-constellation GNSS with tilt compensation for rapid DGPS baseline control, topography & acreage calculation.'}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Technical Specifications Strip */}
      <div
        className={`border-t px-4 sm:px-6 py-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs ${
          isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#050505] border-[#242424]'
        }`}
      >
        {(activeTab === 'ts10' ? ts10Specs : r12iSpecs).map((spec, idx) => (
          <div key={idx} className="space-y-0.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#A1A1AA] flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#168BFF]" />
              {spec.label}
            </span>
            <p className="font-display font-semibold text-slate-800 dark:text-white truncate">
              {spec.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
