import React, { useMemo } from 'react';
import * as THREE from 'three';

interface PrismModelProps {
  position?: [number, number, number];
  poleHeight?: number;
  targetRotationY?: number;
}

function createTargetPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E8D935';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#15191F';
    // Classic surveyor bowtie triangles
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(128, 96);
    ctx.lineTo(0, 192);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(128, 96);
    ctx.lineTo(256, 192);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Survey prism with yellow/black sighting target on a red-and-white pole. */
export const PrismModel: React.FC<PrismModelProps> = ({
  position = [0, 0, 0],
  poleHeight = 1.35,
  targetRotationY = 0,
}) => {
  const plateTex = useMemo(() => createTargetPlateTexture(), []);
  const segments = 5;
  const segH = poleHeight / segments;

  return (
    <group position={position} name="survey-prism">
      {/* Ground peg tip */}
      <mesh position={[0, 0.04, 0]}>
        <coneGeometry args={[0.03, 0.08, 12]} />
        <meshStandardMaterial color="#8A949E" metalness={0.75} roughness={0.3} />
      </mesh>
      {/* Striped red/white pole */}
      {Array.from({ length: segments }).map((_, i) => (
        <mesh key={i} position={[0, 0.08 + segH * (i + 0.5), 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, segH, 12]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#D9381E' : '#F4F5F6'}
            roughness={0.4}
            metalness={0.18}
          />
        </mesh>
      ))}
      {/* Rotating prism head */}
      <group position={[0, poleHeight + 0.14, 0]} rotation={[0, targetRotationY, 0]}>
        {/* Yellow/black sighting plate */}
        <mesh position={[0, 0.13, -0.02]} castShadow>
          <boxGeometry args={[0.26, 0.2, 0.014]} />
          <meshStandardMaterial map={plateTex} roughness={0.42} />
        </mesh>
        {/* Orange metal prism yoke */}
        <mesh position={[0, 0, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.085, 0.1, 20]} />
          <meshStandardMaterial color="#E85D04" roughness={0.36} metalness={0.2} />
        </mesh>
        {/* Glass corner-cube prism lens */}
        <mesh position={[0, 0, 0.056]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.025, 24]} />
          <meshStandardMaterial
            color="#B8E4FF"
            emissive="#4DA6FF"
            emissiveIntensity={0.25}
            metalness={0.92}
            roughness={0.05}
          />
        </mesh>
      </group>
    </group>
  );
};
