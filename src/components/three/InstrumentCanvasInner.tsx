import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html } from '@react-three/drei';
import { TotalStationModel } from './TotalStationModel';
import { GnssModel } from './GnssModel';
import { AutoLevelModel } from './AutoLevelModel';
import { detectQualityTier } from '../../lib/webgl';
import type { InstrumentHotspot, InstrumentId } from '../../content/locales/en/instruments';

interface InstrumentCanvasInnerProps {
  instrumentId: InstrumentId;
  hotspots: InstrumentHotspot[];
  selectedHotspotId: string | null;
  onSelectHotspot: (id: string) => void;
  interactive: boolean;
}

export const InstrumentCanvasInner: React.FC<InstrumentCanvasInnerProps> = ({
  instrumentId,
  hotspots,
  selectedHotspotId,
  onSelectHotspot,
  interactive,
}) => {
  const quality = useMemo(() => detectQualityTier(), []);

  return (
    <Canvas
      frameloop="demand"
      shadows={false}
      dpr={[1, 1.5]}
      camera={{ position: [2.75, 1.25, 3.65], fov: 38 }}
      gl={{ antialias: quality !== 'low', powerPreference: 'default' }}
      style={{ background: '#071426' }}
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[5, 8, 6]} intensity={1.35} />
      <directionalLight position={[-5, 4, -4]} intensity={0.55} color="#7CB4E8" />
      <pointLight position={[0, 2.6, 2.4]} intensity={0.4} color="#FFE7C2" />

      <group position={[0, 0, 0]}>
        {instrumentId === 'total-station' && <TotalStationModel headY={0.28} position={[0, 0, 0]} />}
        {instrumentId === 'gnss-rtk' && <GnssModel position={[0, -0.02, 0]} />}
        {instrumentId === 'auto-level' && <AutoLevelModel position={[0, 0.04, 0]} />}

        {hotspots.map((spot, idx) => {
          const isSelected = spot.id === selectedHotspotId;
          return (
            <Html key={spot.id} position={spot.position} center zIndexRange={[10, 0]}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectHotspot(spot.id);
                }}
                aria-label={`Inspect part ${idx + 1}: ${spot.label}`}
                className={`h-6 w-6 rounded-full font-display text-[11px] font-bold flex items-center justify-center border-2 transition-transform shadow-md cursor-pointer select-none ${
                  isSelected
                    ? 'bg-peg border-paper text-white scale-115'
                    : 'bg-navy/95 border-peg text-paper hover:scale-110 hover:bg-peg'
                }`}
              >
                {idx + 1}
              </button>
            </Html>
          );
        })}
      </group>

      <gridHelper args={[6, 12, '#24456E', '#142B47']} position={[0, -0.82, 0]} />

      <OrbitControls
        enabled={interactive}
        enableZoom={interactive}
        enablePan={false}
        minDistance={2.2}
        maxDistance={6.2}
        autoRotate={false}
        target={[0, 0.34, 0]}
      />
    </Canvas>
  );
};

export default InstrumentCanvasInner;
