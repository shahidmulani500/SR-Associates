import React, { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { TerrainPlot3D } from './TerrainPlot3D';
import { detectQualityTier } from '../../lib/webgl';

interface HeroCanvasInnerProps {
  mode: 'field' | 'cad';
  interactive: boolean;
}

export const HeroCanvasInner: React.FC<HeroCanvasInnerProps> = ({ mode, interactive }) => {
  const [quality] = useState(() => detectQualityTier());
  const cadBlend = mode === 'cad' ? 0.92 : 0.05;

  useEffect(() => {
    const onLost = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('webglcontextlost', onLost, false);
    return () => window.removeEventListener('webglcontextlost', onLost);
  }, []);

  return (
    <Canvas
      frameloop="demand"
      shadows={false}
      dpr={[1, 1.5]}
      camera={{ position: [8.8, 6.2, 9.6], fov: 38 }}
      gl={{ antialias: quality !== 'low', powerPreference: 'default' }}
      style={{
        background: mode === 'cad' ? '#0B1F3A' : '#E4ECE5',
        transition: 'background 400ms ease',
      }}
    >
      <ambientLight intensity={mode === 'cad' ? 0.65 : 0.85} />
      <directionalLight position={[8, 12, 6]} intensity={mode === 'cad' ? 0.9 : 1.25} />
      <directionalLight position={[-6, 5, -5]} intensity={0.35} color="#A3C7E8" />

      <TerrainPlot3D
        cadBlend={cadBlend}
        showControlPegs
        showInstrument
        showSightlines
        quality={quality}
      />

      <OrbitControls
        enabled={interactive}
        enableZoom={interactive}
        enablePan={false}
        minDistance={4.8}
        maxDistance={15}
        maxPolarAngle={Math.PI * 0.46}
        autoRotate={false}
        target={[0, 0.25, 0]}
      />
    </Canvas>
  );
};

export default HeroCanvasInner;
