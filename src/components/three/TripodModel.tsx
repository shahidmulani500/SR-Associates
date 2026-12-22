import React from 'react';
import * as THREE from 'three';

interface TripodModelProps {
  position?: [number, number, number];
  scale?: number;
  legColor?: string;
  headY?: number;
  legSpread?: number;
  footY?: number;
  castShadow?: boolean;
}

const NEG_Y = new THREE.Vector3(0, -1, 0);

/**
 * Procedural heavy-duty surveyor tripod (yellow twin-strut legs, black clamps,
 * dark aluminum flat head, brass foot shoes).
 * Uses quaternion.setFromUnitVectors so legs always attach cleanly from the
 * head hinges straight down and outward to the ground spikes.
 */
export const TripodModel: React.FC<TripodModelProps> = ({
  position = [0, 0, 0],
  scale = 1,
  legColor = '#E6B422',
  headY = 0.42,
  legSpread = 0.54,
  footY = -0.82,
  castShadow = true,
}) => {
  const angles = [Math.PI * 0.16, Math.PI * 0.83, Math.PI * 1.5];

  return (
    <group position={position} scale={scale} name="survey-tripod">
      {/* Flat mounting head */}
      <mesh position={[0, headY, 0]} castShadow={castShadow} receiveShadow>
        <cylinderGeometry args={[0.17, 0.19, 0.055, 24]} />
        <meshStandardMaterial color="#343D48" metalness={0.55} roughness={0.42} />
      </mesh>
      {/* Head hinge collar */}
      <mesh position={[0, headY - 0.04, 0]} castShadow={castShadow}>
        <cylinderGeometry args={[0.15, 0.14, 0.04, 18]} />
        <meshStandardMaterial color="#1F2730" metalness={0.4} roughness={0.55} />
      </mesh>
      {/* Center fastening screw */}
      <mesh position={[0, headY - 0.075, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.09, 12]} />
        <meshStandardMaterial color="#C9A23F" metalness={0.8} roughness={0.28} />
      </mesh>

      {/* Three splayed legs */}
      {angles.map((ang, i) => {
        const top = new THREE.Vector3(Math.cos(ang) * 0.14, headY - 0.025, Math.sin(ang) * 0.14);
        const bot = new THREE.Vector3(
          Math.cos(ang) * legSpread,
          footY,
          Math.sin(ang) * legSpread
        );
        const diff = new THREE.Vector3().subVectors(bot, top);
        const legLen = diff.length();
        const dir = diff.clone().normalize();
        const mid = new THREE.Vector3().addVectors(top, bot).multiplyScalar(0.5);
        const quat = new THREE.Quaternion().setFromUnitVectors(NEG_Y, dir);

        return (
          <group key={i} name={`tripod-leg-${i}`}>
            {/* Upper hinge bracket */}
            <mesh position={[top.x, top.y, top.z]} castShadow={castShadow}>
              <boxGeometry args={[0.068, 0.075, 0.068]} />
              <meshStandardMaterial color="#1F2730" roughness={0.5} metalness={0.35} />
            </mesh>

            {/* Oriented leg assembly along exact top -> bot vector */}
            <group position={[mid.x, mid.y, mid.z]} quaternion={quat}>
              {/* Twin upper rails (along local -Y = toward ground) */}
              <mesh position={[-0.026, legLen * 0.16, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.022, legLen * 0.64, 0.026]} />
                <meshStandardMaterial color={legColor} roughness={0.44} metalness={0.12} />
              </mesh>
              <mesh position={[0.026, legLen * 0.16, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.022, legLen * 0.64, 0.026]} />
                <meshStandardMaterial color={legColor} roughness={0.44} metalness={0.12} />
              </mesh>
              {/* Mid black locking clamp */}
              <mesh position={[0, -legLen * 0.12, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.082, 0.06, 0.044]} />
                <meshStandardMaterial color="#1B222B" roughness={0.55} metalness={0.25} />
              </mesh>
              {/* Lower telescoping strut */}
              <mesh position={[0, -legLen * 0.31, 0]} castShadow={castShadow}>
                <boxGeometry args={[0.036, legLen * 0.34, 0.03]} />
                <meshStandardMaterial color={legColor} roughness={0.44} metalness={0.12} />
              </mesh>
              {/* Metal foot shoe & ground spike at bottom (-legLen/2) */}
              <mesh position={[0, -legLen * 0.475, 0]} castShadow={castShadow}>
                <cylinderGeometry args={[0.022, 0.006, 0.075, 10]} />
                <meshStandardMaterial color="#59636E" metalness={0.75} roughness={0.32} />
              </mesh>
            </group>
          </group>
        );
      })}
    </group>
  );
};
