import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TerrainPlot3D } from './TerrainPlot3D';
import { detectQualityTier } from '../../lib/webgl';
import type { JourneyStep } from '../../content/locales/en/journey';

interface JourneyCameraRigProps {
  step: JourneyStep;
}

const JourneyCameraRig: React.FC<JourneyCameraRigProps> = ({ step }) => {
  const targetPos = useMemo(() => new THREE.Vector3(...step.cameraPos), [step.cameraPos]);
  const lookTarget = useMemo(() => new THREE.Vector3(...step.cameraTarget), [step.cameraTarget]);
  const currentLook = useRef(new THREE.Vector3(...step.cameraTarget));

  useFrame((state, delta) => {
    const k = Math.min(1, delta * 3.2);
    state.camera.position.lerp(targetPos, k);
    currentLook.current.lerp(lookTarget, k);
    state.camera.lookAt(currentLook.current);
  });

  return null;
};

interface JourneyCanvasInnerProps {
  step: JourneyStep;
}

export const JourneyCanvasInner: React.FC<JourneyCanvasInnerProps> = ({ step }) => {
  const quality = useMemo(() => detectQualityTier(), []);
  const isDark = step.cadBlend >= 0.6;

  return (
    <Canvas
      shadows={quality !== 'low'}
      dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
      camera={{ position: step.cameraPos, fov: 38 }}
      style={{
        background: isDark ? '#0B1F3A' : step.cadBlend > 0.2 ? '#DCE6DF' : '#E8EEE7',
        transition: 'background 500ms ease',
      }}
    >
      <ambientLight intensity={isDark ? 0.52 : 0.72} />
      <directionalLight position={[9, 13, 7]} intensity={isDark ? 0.85 : 1.3} castShadow={quality !== 'low'} />
      <directionalLight position={[-6, 6, -4]} intensity={0.35} color="#A6CBEF" />

      <JourneyCameraRig step={step} />

      <TerrainPlot3D
        cadBlend={step.cadBlend}
        showControlPegs={step.showControlPegs}
        showInstrument={step.showInstrument}
        showSightlines={step.showSightlines}
        showPointCloud={step.showPointCloud}
        quality={quality}
      />
    </Canvas>
  );
};

export default JourneyCanvasInner;
