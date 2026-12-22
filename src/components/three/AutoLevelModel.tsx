import React, { useMemo } from 'react';
import * as THREE from 'three';
import { TripodModel } from './TripodModel';

function createDegreeRingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14191F';
    ctx.fillRect(0, 0, 1024, 96);
    ctx.strokeStyle = '#F7F6F1';
    ctx.fillStyle = '#F7F6F1';
    ctx.font = 'bold 20px monospace';
    for (let deg = 0; deg < 360; deg += 5) {
      const x = (deg / 360) * 1024;
      const major = deg % 15 === 0;
      ctx.lineWidth = major ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, major ? 12 : 24);
      ctx.lineTo(x, 52);
      ctx.stroke();
      if (deg % 30 === 0) {
        ctx.fillText(String(deg), x - 12, 80);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface AutoLevelModelProps {
  position?: [number, number, number];
  rotationY?: number;
  withTripod?: boolean;
  scale?: number;
}

/**
 * Procedural optical Auto Level inspired by reference close-up:
 * tribrach screws, white-on-black 360° degree circle, yellow housing,
 * dark arched top cap, recessed objective lens, focusing knob & eyepiece.
 */
export const AutoLevelModel: React.FC<AutoLevelModelProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  withTripod = true,
  scale = 1,
}) => {
  const ringTex = useMemo(() => createDegreeRingTexture(), []);

  return (
    <group position={position} scale={scale} name="auto-level-assembly">
      {withTripod && <TripodModel headY={0.34} footY={-0.84} />}

      <group position={[0, 0.37, 0]} rotation={[0, rotationY, 0]} name="auto-level-head">
        {/* Flat bottom base plate */}
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.21, 0.045, 28]} />
          <meshStandardMaterial color="#232A32" metalness={0.5} roughness={0.45} />
        </mesh>

        {/* Three leveling foot screws */}
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
          <mesh key={idx} position={[Math.cos(ang) * 0.145, 0.095, Math.sin(ang) * 0.145]} castShadow>
            <cylinderGeometry args={[0.046, 0.046, 0.095, 16]} />
            <meshStandardMaterial color="#181D23" roughness={0.62} metalness={0.22} />
          </mesh>
        ))}

        {/* Horizontal degree ring */}
        <mesh position={[0, 0.18, 0]} castShadow>
          <cylinderGeometry args={[0.21, 0.21, 0.055, 48, 1, true]} />
          <meshStandardMaterial map={ringTex} roughness={0.42} metalness={0.25} />
        </mesh>
        <mesh position={[0, 0.208, 0]}>
          <cylinderGeometry args={[0.21, 0.21, 0.014, 32]} />
          <meshStandardMaterial color="#2A323B" roughness={0.45} />
        </mesh>

        {/* Main off-white optical body (Sokkia palette) */}
        <mesh position={[0, 0.36, -0.02]} castShadow>
          <boxGeometry args={[0.3, 0.26, 0.5]} />
          <meshStandardMaterial color="#ECEFF2" roughness={0.34} metalness={0.1} />
        </mesh>
        {/* Arched slate-blue top cover */}
        <mesh position={[0, 0.49, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.46, 24, 1, false, 0, Math.PI]} />
          <meshStandardMaterial color="#4A6B82" roughness={0.44} metalness={0.25} />
        </mesh>
        {/* Top peep sight */}
        <mesh position={[0, 0.59, 0.11]}>
          <boxGeometry args={[0.055, 0.04, 0.08]} />
          <meshStandardMaterial color="#181D23" roughness={0.5} />
        </mesh>

        {/* Forward objective lens shroud */}
        <mesh position={[0, 0.39, 0.27]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.125, 0.22, 28]} />
          <meshStandardMaterial color="#ECEFF2" roughness={0.34} metalness={0.1} />
        </mesh>
        {/* Black inner lens bezel */}
        <mesh position={[0, 0.39, 0.37]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.105, 0.105, 0.04, 28]} />
          <meshStandardMaterial color="#151B21" roughness={0.45} metalness={0.35} />
        </mesh>
        {/* Glass objective lens */}
        <mesh position={[0, 0.39, 0.388]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.082, 0.082, 0.012, 28]} />
          <meshStandardMaterial
            color="#0B2239"
            emissive="#194B72"
            emissiveIntensity={0.28}
            metalness={0.9}
            roughness={0.06}
          />
        </mesh>

        {/* Side focusing knob */}
        <mesh position={[0.185, 0.39, 0.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.08, 22]} />
          <meshStandardMaterial color="#232A32" roughness={0.58} metalness={0.28} />
        </mesh>
        {/* Fine horizontal tangent knobs (both sides) */}
        <mesh position={[0.17, 0.27, -0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.06, 16]} />
          <meshStandardMaterial color="#181D23" roughness={0.62} />
        </mesh>
        <mesh position={[-0.17, 0.27, -0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.032, 0.032, 0.06, 16]} />
          <meshStandardMaterial color="#181D23" roughness={0.62} />
        </mesh>

        {/* Rear eyepiece */}
        <mesh position={[0, 0.38, -0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.052, 0.068, 0.14, 22]} />
          <meshStandardMaterial color="#1A2026" roughness={0.46} metalness={0.35} />
        </mesh>
      </group>
    </group>
  );
};
