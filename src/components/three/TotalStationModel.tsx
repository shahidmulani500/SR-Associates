import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TripodModel } from './TripodModel';
import { StudioPedestal } from './StudioPedestal';

interface TotalStationModelProps {
  position?: [number, number, number];
  rotationY?: number;
  withTripod?: boolean;
  withDiorama?: boolean;
  scale?: number;
  telescopePitch?: number;
  headY?: number;
}

function createKeypadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E6E9EC';
    ctx.fillRect(0, 0, 256, 128);
    // Screen area
    ctx.fillStyle = '#1E343B';
    ctx.fillRect(14, 14, 124, 96);
    ctx.fillStyle = '#8FE3B6';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('Hz 042°18\'10"', 22, 38);
    ctx.fillText('Z  088°42\'00"', 22, 58);
    ctx.fillText('HD  24.850 m', 22, 78);
    ctx.fillStyle = '#FFD166';
    ctx.font = '12px monospace';
    ctx.fillText('REC  STN-01', 22, 98);

    // Keypad buttons
    const cols = 4;
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = r === 3 && c === 3 ? '#E85D04' : '#3C4650';
        ctx.fillRect(150 + c * 24, 16 + r * 24, 19, 18);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural electronic Total Station (yellow & slate body, zero third-party logos).
 * Built from reference shapes: tribrach leveling screws, alidade standards,
 * dual LCD/keypad module, coaxial EDM telescope, carry handle.
 */
export const TotalStationModel: React.FC<TotalStationModelProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  withTripod = true,
  withDiorama = false,
  scale = 1,
  telescopePitch = 0.04,
  headY = 0.42,
}) => {
  const keypadTex = useMemo(() => createKeypadTexture(), []);

  useEffect(() => {
    return () => {
      keypadTex.dispose();
    };
  }, [keypadTex]);

  return (
    <group position={position} scale={scale} name="total-station-assembly">
      {withTripod && <TripodModel headY={headY} footY={-0.84} legColor="#F0C219" />}
      {withTripod && withDiorama && (
        <mesh position={[0, headY - 0.01, 0]}>
          <cylinderGeometry args={[0.195, 0.205, 0.055, 24]} />
          <meshStandardMaterial color="#D61A21" roughness={0.34} metalness={0.18} />
        </mesh>
      )}

      {/* Rotating upper instrument assembly (Leica green & silver palette) */}
      <group position={[0, headY + 0.03, 0]} rotation={[0, rotationY, 0]} name="total-station-head">
        {/* Tribrach base plate */}
        <mesh position={[0, 0.025, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.19, 0.05, 3]} />
          <meshStandardMaterial color="#2C353F" metalness={0.45} roughness={0.48} />
        </mesh>

        {/* Three leveling foot screws */}
        {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang, idx) => (
          <mesh
            key={idx}
            position={[Math.cos(ang) * 0.135, 0.08, Math.sin(ang) * 0.135]}
            castShadow
          >
            <cylinderGeometry args={[0.032, 0.034, 0.075, 16]} />
            <meshStandardMaterial color="#191F26" roughness={0.62} metalness={0.25} />
          </mesh>
        ))}

        {/* Upper tribrach ring & bubble level */}
        <mesh position={[0, 0.125, 0]} castShadow>
          <cylinderGeometry args={[0.175, 0.175, 0.04, 24]} />
          <meshStandardMaterial color="#37414C" metalness={0.48} roughness={0.45} />
        </mesh>
        <mesh position={[0.0, 0.148, 0.135]}>
          <cylinderGeometry args={[0.022, 0.022, 0.012, 16]} />
          <meshStandardMaterial color="#7FE08D" emissive="#2E6F4E" emissiveIntensity={0.35} roughness={0.2} />
        </mesh>

        {/* Base housing of alidade */}
        <mesh position={[0, 0.23, 0]} castShadow>
          <boxGeometry args={[0.38, 0.18, 0.26]} />
          <meshStandardMaterial color="#8FB58A" roughness={0.36} metalness={0.12} />
        </mesh>

        {/* Angled LCD display & keypad */}
        <group position={[0, 0.29, 0.16]} rotation={[-0.24, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.3, 0.15, 0.05]} />
            <meshStandardMaterial color="#252D35" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.026]}>
            <planeGeometry args={[0.27, 0.125]} />
            <meshStandardMaterial map={keypadTex} roughness={0.35} />
          </mesh>
        </group>

        {/* Left & Right upright standards */}
        <mesh position={[-0.145, 0.54, -0.01]} castShadow>
          <boxGeometry args={[0.11, 0.46, 0.24]} />
          <meshStandardMaterial color="#8FB58A" roughness={0.34} metalness={0.12} />
        </mesh>
        <mesh position={[-0.205, 0.54, -0.01]} castShadow>
          <boxGeometry args={[0.025, 0.36, 0.2]} />
          <meshStandardMaterial color="#2E3640" roughness={0.52} metalness={0.3} />
        </mesh>
        <mesh position={[0.145, 0.54, -0.01]} castShadow>
          <boxGeometry args={[0.11, 0.46, 0.24]} />
          <meshStandardMaterial color="#8FB58A" roughness={0.34} metalness={0.12} />
        </mesh>
        <mesh position={[0.205, 0.54, -0.01]} castShadow>
          <boxGeometry args={[0.025, 0.36, 0.2]} />
          <meshStandardMaterial color="#2E3640" roughness={0.52} metalness={0.3} />
        </mesh>

        {/* Side tangent & clamp knobs */}
        <mesh position={[0.23, 0.46, 0.06]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.026, 0.026, 0.055, 16]} />
          <meshStandardMaterial color="#181D23" roughness={0.65} />
        </mesh>
        <mesh position={[-0.225, 0.36, 0.05]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.05, 14]} />
          <meshStandardMaterial color="#181D23" roughness={0.65} />
        </mesh>

        {/* Pivoting Telescope & EDM barrel */}
        <group position={[0, 0.57, 0]} rotation={[telescopePitch, 0, 0]} name="ts-telescope">
          <mesh castShadow>
            <boxGeometry args={[0.18, 0.19, 0.25]} />
            <meshStandardMaterial color="#2E3640" roughness={0.45} metalness={0.32} />
          </mesh>
          {/* Yellow cheek trim */}
          <mesh position={[0, 0.075, 0.01]}>
            <boxGeometry args={[0.185, 0.05, 0.22]} />
            <meshStandardMaterial color="#F2B705" roughness={0.36} />
          </mesh>
          {/* Main forward objective housing */}
          <mesh position={[0, 0, 0.19]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.076, 0.16, 24]} />
            <meshStandardMaterial color="#1D242B" roughness={0.42} metalness={0.45} />
          </mesh>
          {/* Objective glass lens */}
          <mesh position={[0, 0, 0.272]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.054, 0.054, 0.01, 24]} />
            <meshStandardMaterial
              color="#0B2239"
              emissive="#194B72"
              emissiveIntensity={0.28}
              metalness={0.9}
              roughness={0.08}
            />
          </mesh>
          {/* Subtle laser diode aperture */}
          <mesh position={[0, -0.028, 0.279]}>
            <sphereGeometry args={[0.008, 10, 10]} />
            <meshStandardMaterial color="#E85D04" emissive="#E85D04" emissiveIntensity={1.6} />
          </mesh>
          {/* Rear eyepiece */}
          <mesh position={[0, 0, -0.175]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.036, 0.048, 0.11, 20]} />
            <meshStandardMaterial color="#181D23" roughness={0.48} metalness={0.35} />
          </mesh>
        </group>

        {/* Top carrying handle */}
        <group position={[0, 0.85, -0.01]}>
          <mesh position={[-0.125, -0.045, 0]} castShadow>
            <boxGeometry args={[0.045, 0.16, 0.06]} />
            <meshStandardMaterial color="#3B4550" roughness={0.46} metalness={0.32} />
          </mesh>
          <mesh position={[0.125, -0.045, 0]} castShadow>
            <boxGeometry args={[0.045, 0.16, 0.06]} />
            <meshStandardMaterial color="#3B4550" roughness={0.46} metalness={0.32} />
          </mesh>
          <mesh position={[0, 0.04, 0]} castShadow>
            <boxGeometry args={[0.295, 0.048, 0.064]} />
            <meshStandardMaterial color="#2C353F" roughness={0.46} metalness={0.32} />
          </mesh>
          {/* Quick sight notch */}
          <mesh position={[0, 0.068, 0]}>
            <boxGeometry args={[0.03, 0.018, 0.03]} />
            <meshStandardMaterial color="#E3121E" roughness={0.4} />
          </mesh>
          {/* Side black radio antenna matching robotic Leica TS */}
          <mesh position={[0.165, 0.05, -0.02]}>
            <cylinderGeometry args={[0.011, 0.014, 0.24, 12]} />
            <meshStandardMaterial color="#181C21" roughness={0.45} metalness={0.25} />
          </mesh>
        </group>
      </group>

      {withDiorama && <StudioPedestal brand="leica" y={-0.84} radius={1.04} height={0.22} />}
    </group>
  );
};
