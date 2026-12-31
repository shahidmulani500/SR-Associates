import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TripodModel } from './TripodModel';
import { StudioPedestal } from './StudioPedestal';

function createControllerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1F3A';
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = '#2E6F4E';
    ctx.fillRect(0, 0, 256, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('RTK FIXED   18 SAT', 14, 24);
    ctx.strokeStyle = '#4B8E6C';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(128, 118, 86 - i * 18, 42 - i * 8, -0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#E85D04';
    ctx.beginPath();
    ctx.arc(128, 118, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface GnssModelProps {
  position?: [number, number, number];
  scale?: number;
  withController?: boolean;
  withDiorama?: boolean;
  statusColor?: string;
}

/**
 * Procedural GNSS / RTK Rover Receiver on carbon pole with optional rugged controller.
 * Informed by reference shapes; carries zero third-party logos.
 */
export const GnssModel: React.FC<GnssModelProps> = ({
  position = [0, 0, 0],
  scale = 1,
  withController = true,
  withDiorama = false,
  statusColor = '#3AD97E',
}) => {
  const screenTex = useMemo(() => createControllerTexture(), []);

  useEffect(() => {
    return () => {
      screenTex.dispose();
    };
  }, [screenTex]);

  return (
    <group position={position} scale={scale} name="gnss-rover-assembly">
      {withDiorama && (
        <group position={[-0.38, 0, 0.04]} name="trimble-base-station">
          <TripodModel headY={0.18} footY={-0.84} legSpread={0.44} legColor="#F2C200" />
          {/* Black tribrach & extension pole */}
          <mesh position={[0, 0.24, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.08, 20]} />
            <meshStandardMaterial color="#181C21" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 0.58, 16]} />
            <meshStandardMaterial color="#1E2329" roughness={0.42} metalness={0.45} />
          </mesh>
          {/* Yellow Trimble Base GNSS Receiver */}
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.19, 0.14, 0.18, 28]} />
            <meshStandardMaterial color="#F5C400" roughness={0.32} metalness={0.1} />
          </mesh>
          <mesh position={[0, 0.99, 0]} scale={[1, 0.38, 1]} castShadow>
            <sphereGeometry args={[0.195, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
            <meshStandardMaterial color="#E5E9ED" roughness={0.28} metalness={0.12} />
          </mesh>
          {/* LED front panel */}
          <mesh position={[0, 0.9, 0.17]}>
            <boxGeometry args={[0.1, 0.06, 0.02]} />
            <meshStandardMaterial color="#15191E" roughness={0.45} />
          </mesh>
        </group>
      )}
      <group position={withDiorama ? [0.42, 0, -0.02] : [0, 0, 0]}>
      {/* Ground steel tip */}
      <mesh position={[0, -0.82, 0]}>
        <coneGeometry args={[0.025, 0.08, 12]} />
        <meshStandardMaterial color="#8A949E" metalness={0.8} roughness={0.28} />
      </mesh>
      {/* Carbon-fiber rover pole */}
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 1.85, 16]} />
        <meshStandardMaterial color="#23282E" metalness={0.35} roughness={0.38} />
      </mesh>
      {/* Quick-lock height collar */}
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.044, 0.044, 0.06, 16]} />
        <meshStandardMaterial color="#E85D04" roughness={0.42} />
      </mesh>

      {/* UHF whip radio antenna */}
      <mesh position={[-0.14, 0.9, -0.02]} castShadow>
        <cylinderGeometry args={[0.008, 0.012, 0.36, 10]} />
        <meshStandardMaterial color="#181D23" roughness={0.45} />
      </mesh>
      <mesh position={[-0.14, 1.09, -0.02]}>
        <cylinderGeometry args={[0.014, 0.014, 0.04, 10]} />
        <meshStandardMaterial color="#181D23" roughness={0.5} />
      </mesh>

      {/* Lower tapered silver-gray housing */}
      <mesh position={[0, 1.13, 0]} castShadow>
        <cylinderGeometry args={[0.175, 0.11, 0.14, 28]} />
        <meshStandardMaterial color="#9BA3AC" roughness={0.34} metalness={0.22} />
      </mesh>
      {/* Upper silver-gray body */}
      <mesh position={[0, 1.24, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.18, 0.13, 28]} />
        <meshStandardMaterial color="#AEB6BF" roughness={0.32} metalness={0.22} />
      </mesh>
      {/* Yellow accent band */}
      <mesh position={[0, 1.32, 0]} castShadow>
        <cylinderGeometry args={[0.27, 0.255, 0.055, 32]} />
        <meshStandardMaterial color="#F2C200" roughness={0.38} metalness={0.12} />
      </mesh>
      {/* Smooth white GNSS antenna dome */}
      <mesh position={[0, 1.345, 0]} scale={[1, 0.42, 1]} castShadow>
        <sphereGeometry args={[0.26, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
        <meshStandardMaterial color="#F3F5F7" roughness={0.28} metalness={0.08} />
      </mesh>

      {/* Front mini status panel */}
      <mesh position={[0, 1.22, 0.21]} rotation={[-0.12, 0, 0]}>
        <boxGeometry args={[0.12, 0.075, 0.02]} />
        <meshStandardMaterial color="#1A2026" roughness={0.5} />
      </mesh>
      {/* Status LEDs */}
      <mesh position={[-0.028, 1.225, 0.222]}>
        <sphereGeometry args={[0.011, 10, 10]} />
        <meshStandardMaterial color={statusColor} emissive={statusColor} emissiveIntensity={1.6} />
      </mesh>
      <mesh position={[0, 1.225, 0.222]}>
        <sphereGeometry args={[0.011, 10, 10]} />
        <meshStandardMaterial color="#3FA9F5" emissive="#3FA9F5" emissiveIntensity={1.1} />
      </mesh>
      <mesh position={[0.028, 1.225, 0.222]}>
        <sphereGeometry args={[0.011, 10, 10]} />
        <meshStandardMaterial color="#E85D04" emissive="#E85D04" emissiveIntensity={0.8} />
      </mesh>

      {/* Pole clamp + rugged handheld field controller */}
      {withController && (
        <group position={[0.18, 0.22, 0.14]} rotation={[-0.45, -0.35, 0]}>
          <mesh position={[-0.11, -0.02, -0.06]}>
            <boxGeometry args={[0.18, 0.04, 0.04]} />
            <meshStandardMaterial color="#252C34" roughness={0.5} />
          </mesh>
          {/* Controller body */}
          <mesh castShadow>
            <boxGeometry args={[0.24, 0.34, 0.05]} />
            <meshStandardMaterial color="#2D353E" roughness={0.55} metalness={0.2} />
          </mesh>
          {/* Screen */}
          <mesh position={[0, 0.065, 0.027]}>
            <planeGeometry args={[0.19, 0.14]} />
            <meshStandardMaterial map={screenTex} roughness={0.3} />
          </mesh>
          {/* Keypad cluster */}
          <mesh position={[0, -0.085, 0.026]}>
            <boxGeometry args={[0.16, 0.11, 0.01]} />
            <meshStandardMaterial color="#181D23" roughness={0.65} />
          </mesh>
        </group>
      )}
      </group>

      {withDiorama && <StudioPedestal brand="trimble" y={-0.84} radius={1.06} height={0.22} />}
    </group>
  );
};
