import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { TripodModel } from './TripodModel';
import { StudioPedestal } from './StudioPedestal';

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
  tex.anisotropy = 4;
  return tex;
}

function createEStaffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#F2F4F6';
    ctx.fillRect(0, 0, 128, 1024);
    ctx.strokeStyle = '#22262C';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 1020);
    for (let i = 0; i < 16; i++) {
      const y = i * 64;
      const isRed = Math.floor(i / 2) % 2 === 1;
      ctx.fillStyle = isRed ? '#D11A2A' : '#181C21';
      // E-pattern block ticks
      ctx.fillRect(10, y + 4, 22, 12);
      ctx.fillRect(10, y + 24, 16, 12);
      ctx.fillRect(10, y + 44, 22, 12);
      ctx.fillRect(96, y + 4, 22, 12);
      ctx.fillRect(102, y + 24, 16, 12);
      ctx.fillRect(96, y + 44, 22, 12);
      if (i % 2 === 0) {
        ctx.fillStyle = isRed ? '#D11A2A' : '#111418';
        ctx.font = 'bold 28px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(14 - i / 2).padStart(2, '0'), 64, y + 40);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrandBadgeTexture(label: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 96);
    ctx.fillStyle = fg;
    ctx.font = 'bold 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 50);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface AutoLevelModelProps {
  position?: [number, number, number];
  rotationY?: number;
  withTripod?: boolean;
  withDiorama?: boolean;
  scale?: number;
}

/**
 * Representative SOKKIA Auto Level set matching the studio reference:
 * white/blue optical level head, aluminum/yellow tripod, graduated E-staff,
 * orange hard carrying case with black latch & strap, on a blue/silver SOKKIA pedestal.
 */
export const AutoLevelModel: React.FC<AutoLevelModelProps> = ({
  position = [0, 0, 0],
  rotationY = 0,
  withTripod = true,
  withDiorama = false,
  scale = 1,
}) => {
  const ringTex = useMemo(() => createDegreeRingTexture(), []);
  const staffTex = useMemo(() => createEStaffTexture(), []);
  const sokkiaBadge = useMemo(() => createBrandBadgeTexture('SOKKIA', '#144F99', '#FFFFFF'), []);

  useEffect(() => {
    return () => {
      ringTex.dispose();
      staffTex.dispose();
      sokkiaBadge.dispose();
    };
  }, [ringTex, staffTex, sokkiaBadge]);

  return (
    <group position={position} scale={scale} name="auto-level-assembly">
      <group position={withDiorama ? [0.16, 0, 0] : [0, 0, 0]}>
        {withTripod && <TripodModel headY={0.34} footY={-0.84} legColor="#EAB81C" />}

        {/* Aluminum leg head badge */}
        {withTripod && (
          <mesh position={[0, 0.28, 0.175]} rotation={[-0.08, 0, 0]}>
            <planeGeometry args={[0.14, 0.05]} />
            <meshStandardMaterial map={sokkiaBadge} roughness={0.35} />
          </mesh>
        )}

        <group position={[0, 0.37, 0]} rotation={[0, rotationY, 0]} name="auto-level-head">
          {/* Flat bottom base plate */}
          <mesh position={[0, 0.025, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.21, 0.045, 28]} />
            <meshStandardMaterial color="#232A32" metalness={0.5} roughness={0.42} />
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
            <meshStandardMaterial color="#EEF1F4" roughness={0.32} metalness={0.08} />
          </mesh>
          {/* Side SOKKIA label plates */}
          <mesh position={[0.152, 0.36, -0.02]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.24, 0.085]} />
            <meshStandardMaterial map={sokkiaBadge} roughness={0.34} />
          </mesh>
          <mesh position={[-0.152, 0.36, -0.02]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.24, 0.085]} />
            <meshStandardMaterial map={sokkiaBadge} roughness={0.34} />
          </mesh>
          {/* Royal blue arched top & rear accent cap */}
          <mesh position={[0, 0.49, -0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.145, 0.145, 0.47, 24, 1, false, 0, Math.PI]} />
            <meshStandardMaterial color="#1E5291" roughness={0.38} metalness={0.24} />
          </mesh>
          {/* Rear blue collar */}
          <mesh position={[0, 0.36, -0.275]} castShadow>
            <boxGeometry args={[0.29, 0.25, 0.035]} />
            <meshStandardMaterial color="#144580" roughness={0.38} metalness={0.2} />
          </mesh>
          {/* Top peep sight */}
          <mesh position={[0, 0.595, 0.11]}>
            <boxGeometry args={[0.055, 0.04, 0.08]} />
            <meshStandardMaterial color="#181D23" roughness={0.5} />
          </mesh>

          {/* Forward objective lens shroud */}
          <mesh position={[0, 0.39, 0.27]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.125, 0.22, 28]} />
            <meshStandardMaterial color="#EEF1F4" roughness={0.32} metalness={0.1} />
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
              emissiveIntensity={0.3}
              metalness={0.92}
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
          <mesh position={[0, 0.38, -0.33]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.068, 0.14, 22]} />
            <meshStandardMaterial color="#1A2026" roughness={0.46} metalness={0.35} />
          </mesh>
        </group>
      </group>

      {withDiorama && (
        <>
          {/* Graduated telescopic E-pattern levelling staff */}
          <group position={[-0.58, 0.02, -0.22]} name="sokkia-levelling-staff">
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.13, 1.72, 0.055]} />
              <meshStandardMaterial map={staffTex} roughness={0.48} metalness={0.12} />
            </mesh>
            {/* Black section clamp collars */}
            {[-0.4, 0.05, 0.45, 0.72].map((cy, idx) => (
              <mesh key={idx} position={[0, cy, 0]}>
                <boxGeometry args={[0.142, 0.035, 0.065]} />
                <meshStandardMaterial color="#1A1F24" roughness={0.55} />
              </mesh>
            ))}
          </group>

          {/* Orange SOKKIA hard carrying case with black latch & handle */}
          <group position={[-0.46, -0.68, 0.24]} rotation={[0, 0.22, 0]} name="sokkia-orange-case">
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.52, 0.32, 0.3]} />
              <meshStandardMaterial color="#F25C19" roughness={0.38} metalness={0.05} />
            </mesh>
            {/* Molded ribs */}
            {[-0.14, 0.14].map((rx, idx) => (
              <mesh key={idx} position={[rx, 0, 0.155]}>
                <boxGeometry args={[0.05, 0.25, 0.02]} />
                <meshStandardMaterial color="#DC4D0E" roughness={0.42} />
              </mesh>
            ))}
            {/* Black front latch */}
            <mesh position={[0, 0.02, 0.16]}>
              <boxGeometry args={[0.075, 0.1, 0.03]} />
              <meshStandardMaterial color="#181C21" roughness={0.5} metalness={0.25} />
            </mesh>
            {/* Top handle */}
            <mesh position={[0, 0.18, 0]}>
              <boxGeometry args={[0.18, 0.04, 0.045]} />
              <meshStandardMaterial color="#181C21" roughness={0.55} />
            </mesh>
            {/* Top SOKKIA badge */}
            <mesh position={[0, 0.162, 0.07]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.16, 0.055]} />
              <meshStandardMaterial map={sokkiaBadge} roughness={0.35} />
            </mesh>
          </group>

          {/* Blue & Silver SOKKIA Studio Pedestal */}
          <StudioPedestal brand="sokkia" y={-0.84} radius={1.06} height={0.22} />
        </>
      )}
    </group>
  );
};
