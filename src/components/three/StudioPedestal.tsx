import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export type PedestalBrand = 'sokkia' | 'leica' | 'trimble';

interface StudioPedestalProps {
  brand: PedestalBrand;
  y?: number;
  radius?: number;
  height?: number;
}

function createBandTexture(brand: PedestalBrand): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (brand === 'sokkia') {
      // Deep royal blue metallic band with silver top/bottom pinstripe
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, '#0E3B75');
      grad.addColorStop(0.5, '#19549E');
      grad.addColorStop(1, '#0E3B75');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 192);
      ctx.fillStyle = '#C9CFD6';
      ctx.fillRect(0, 0, 1024, 14);
      ctx.fillRect(0, 178, 1024, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 78px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SOKKIA', 256, 98);
      ctx.fillText('SOKKIA', 768, 98);
    } else if (brand === 'leica') {
      // Signature Leica glossy crimson band
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, '#B80E16');
      grad.addColorStop(0.5, '#E3121E');
      grad.addColorStop(1, '#B80E16');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 192);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic bold 86px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Leica', 256, 94);
      ctx.fillText('Leica', 768, 94);
      ctx.fillRect(156, 134, 200, 6);
      ctx.fillRect(668, 134, 200, 6);
    } else {
      // Matte obsidian black band with signature Trimble yellow top ring
      const grad = ctx.createLinearGradient(0, 0, 1024, 0);
      grad.addColorStop(0, '#121417');
      grad.addColorStop(0.5, '#25292E');
      grad.addColorStop(1, '#121417');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 192);
      ctx.fillStyle = '#F5C400';
      ctx.fillRect(0, 10, 1024, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Small Trimble globe mark next to text
      const drawGlobe = (cx: number, cy: number) => {
        ctx.save();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(cx, cy, 24, 10, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy - 24);
        ctx.lineTo(cx, cy + 24);
        ctx.stroke();
        ctx.restore();
      };
      drawGlobe(124, 104);
      ctx.fillText('Trimble', 298, 106);
      drawGlobe(636, 104);
      ctx.fillText('Trimble', 810, 106);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Circular studio display pedestal modeled after the SOKKIA, Leica, and Trimble reference renders.
 */
export const StudioPedestal: React.FC<StudioPedestalProps> = ({
  brand,
  y = -0.92,
  radius = 1.04,
  height = 0.22,
}) => {
  const bandTex = useMemo(() => createBandTexture(brand), [brand]);

  useEffect(() => {
    return () => {
      bandTex.dispose();
    };
  }, [bandTex]);

  const topColor =
    brand === 'sokkia' ? '#CFD5DC' : brand === 'leica' ? '#DA1821' : '#30343A';
  const rimColor =
    brand === 'sokkia' ? '#B9C1CA' : brand === 'leica' ? '#B00D15' : '#F5C400';

  return (
    <group position={[0, y - height / 2, 0]} name={`${brand}-studio-pedestal`}>
      {/* Side branded band */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, height, 64, 1, true]} />
        <meshStandardMaterial
          map={bandTex}
          roughness={brand === 'leica' ? 0.22 : 0.34}
          metalness={brand === 'sokkia' ? 0.25 : 0.14}
        />
      </mesh>
      {/* Top surface */}
      <mesh position={[0, height / 2, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius, 0.016, 64]} />
        <meshStandardMaterial
          color={topColor}
          roughness={brand === 'leica' ? 0.22 : 0.42}
          metalness={brand === 'sokkia' ? 0.38 : 0.18}
        />
      </mesh>
      {/* Bottom chamfer base */}
      <mesh position={[0, -height / 2, 0]} receiveShadow>
        <cylinderGeometry args={[radius + 0.015, radius + 0.015, 0.02, 64]} />
        <meshStandardMaterial color={brand === 'trimble' ? '#101215' : rimColor} roughness={0.45} metalness={0.25} />
      </mesh>
      {/* Upper subtle highlight ring */}
      <mesh position={[0, height / 2 - 0.008, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius + 0.002, 0.009, 10, 72]} />
        <meshStandardMaterial color={rimColor} roughness={0.3} metalness={0.45} />
      </mesh>
    </group>
  );
};
