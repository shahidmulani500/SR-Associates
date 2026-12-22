import React, { useMemo, useRef } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { getTerrainHeight } from '../../lib/geometry';
import { TotalStationModel } from './TotalStationModel';
import { PrismModel } from './PrismModel';

export const BOUNDARY_CORNERS: [number, number][] = [
  [-3.8, 2.7],
  [-2.6, -2.5],
  [2.9, -2.8],
  [4.0, 1.9],
  [0.2, 3.4],
];

export const STATION_POS: [number, number] = [-0.4, 0.3];

interface TerrainPlot3DProps {
  cadBlend: number; // 0 = real field terrain, 1 = CAD blueprint wireframe
  showControlPegs?: boolean;
  showInstrument?: boolean;
  showSightlines?: boolean;
  showPointCloud?: boolean;
  animateBoundary?: boolean;
  quality?: 'high' | 'medium' | 'low';
}

function buildTerrainGeometry(segments: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(11, 9, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const cLow = new THREE.Color('#3F6E4A');
  const cMid = new THREE.Color('#6F8F5C');
  const cHigh = new THREE.Color('#A89B75');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const t = THREE.MathUtils.clamp((y + 0.9) / 2.2, 0, 1);
    if (t < 0.55) {
      tmp.copy(cLow).lerp(cMid, t / 0.55);
    } else {
      tmp.copy(cMid).lerp(cHigh, (t - 0.55) / 0.45);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainSkirtGeometry(segments: number): THREE.BufferGeometry {
  const halfW = 5.5;
  const halfD = 4.5;
  const baseY = -1.25;
  const positions: number[] = [];

  const addEdge = (x0: number, z0: number, x1: number, z1: number) => {
    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      const ax = x0 + (x1 - x0) * t0;
      const az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1;
      const bz = z0 + (z1 - z0) * t1;
      const ay = getTerrainHeight(ax, az);
      const by = getTerrainHeight(bx, bz);

      // Two triangles forming vertical wall segment
      positions.push(ax, ay, az, bx, by, bz, ax, baseY, az);
      positions.push(bx, by, bz, bx, baseY, bz, ax, baseY, az);
    }
  };

  addEdge(-halfW, halfD, halfW, halfD);
  addEdge(halfW, halfD, halfW, -halfD);
  addEdge(halfW, -halfD, -halfW, -halfD);
  addEdge(-halfW, -halfD, -halfW, halfD);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Generate clean horizontal contour slice segments via marching-squares-like sampling. */
function buildContourSegments(levels: number[], step: number): THREE.BufferGeometry {
  const vertices: number[] = [];
  const xMin = -5.4;
  const xMax = 5.4;
  const zMin = -4.4;
  const zMax = 4.4;

  const interp = (
    x1: number,
    z1: number,
    v1: number,
    x2: number,
    z2: number,
    v2: number,
    level: number
  ): [number, number] => {
    const t = Math.abs(v2 - v1) < 1e-6 ? 0.5 : (level - v1) / (v2 - v1);
    return [x1 + (x2 - x1) * t, z1 + (z2 - z1) * t];
  };

  for (const level of levels) {
    for (let x = xMin; x < xMax; x += step) {
      for (let z = zMin; z < zMax; z += step) {
        const v0 = getTerrainHeight(x, z);
        const v1 = getTerrainHeight(x + step, z);
        const v2 = getTerrainHeight(x + step, z + step);
        const v3 = getTerrainHeight(x, z + step);

        const hits: [number, number][] = [];
        if ((v0 < level) !== (v1 < level)) hits.push(interp(x, z, v0, x + step, z, v1, level));
        if ((v1 < level) !== (v2 < level))
          hits.push(interp(x + step, z, v1, x + step, z + step, v2, level));
        if ((v2 < level) !== (v3 < level))
          hits.push(interp(x + step, z + step, v2, x, z + step, v3, level));
        if ((v3 < level) !== (v0 < level)) hits.push(interp(x, z + step, v3, x, z, v0, level));

        if (hits.length >= 2) {
          vertices.push(hits[0][0], level + 0.035, hits[0][1]);
          vertices.push(hits[1][0], level + 0.035, hits[1][1]);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return geo;
}

export const TerrainPlot3D: React.FC<TerrainPlot3DProps> = ({
  cadBlend,
  showControlPegs = true,
  showInstrument = true,
  showSightlines = true,
  showPointCloud = false,
  quality = 'medium',
}) => {
  const segments = quality === 'high' ? 48 : quality === 'medium' ? 32 : 20;
  const terrainGeo = useMemo(() => buildTerrainGeometry(segments), [segments]);
  const skirtGeo = useMemo(() => buildTerrainSkirtGeometry(segments), [segments]);
  const contourGeo = useMemo(
    () => buildContourSegments([-0.6, -0.3, 0, 0.3, 0.6, 0.9, 1.2], quality === 'low' ? 0.55 : 0.35),
    [quality]
  );

  // Sampled point cloud positions for Step 04 / 05
  const pointCloudGeo = useMemo(() => {
    const pts: number[] = [];
    for (let x = -4.0; x <= 4.0; x += 0.85) {
      for (let z = -3.0; z <= 3.0; z += 0.85) {
        const jx = x + Math.sin(x * 3.1 + z) * 0.14;
        const jz = z + Math.cos(z * 2.7 - x) * 0.14;
        pts.push(jx, getTerrainHeight(jx, jz) + 0.08, jz);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return geo;
  }, []);

  // Boundary polyline points elevated slightly above ground
  const boundaryPoints = useMemo<[number, number, number][]>(() => {
    const pts: [number, number, number][] = [];
    const closed = [...BOUNDARY_CORNERS, BOUNDARY_CORNERS[0]];
    for (let i = 0; i < closed.length - 1; i++) {
      const [ax, az] = closed[i];
      const [bx, bz] = closed[i + 1];
      const steps = 10;
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        pts.push([x, getTerrainHeight(x, z) + 0.09, z]);
      }
    }
    const [fx, fz] = closed[0];
    pts.push([fx, getTerrainHeight(fx, fz) + 0.09, fz]);
    return pts;
  }, []);

  // Full boundary polyline (no React state updates inside useFrame)
  const visibleBoundary = boundaryPoints;
  const pulseRef = useRef<THREE.Mesh>(null);

  const stnY = getTerrainHeight(STATION_POS[0], STATION_POS[1]);
  const tsScale = 0.78;
  const tsFootOffset = 0.82 * tsScale; // tripod footY is -0.82 in local space
  const prismPos: [number, number] = BOUNDARY_CORNERS[2];
  const prismGroundY = getTerrainHeight(prismPos[0], prismPos[1]);
  const instHeadWorldY = stnY + tsFootOffset + (0.32 + 0.03 + 0.57) * tsScale;

  // Angle from station toward prism
  const tsYaw = Math.atan2(prismPos[0] - STATION_POS[0], prismPos[1] - STATION_POS[1]);
  const prismYaw = Math.atan2(STATION_POS[0] - prismPos[0], STATION_POS[1] - prismPos[1]);

  return (
    <group name="survey-terrain-plot">
      {/* Main natural terrain mesh */}
      <mesh geometry={terrainGeo} receiveShadow castShadow={false}>
        <meshStandardMaterial
          vertexColors
          roughness={0.92}
          metalness={0.02}
          transparent={cadBlend > 0.05}
          opacity={THREE.MathUtils.clamp(1 - cadBlend * 0.86, 0.14, 1)}
        />
      </mesh>

      {/* CAD blueprint wireframe overlay */}
      <mesh geometry={terrainGeo} position={[0, 0.012, 0]}>
        <meshBasicMaterial
          color="#4B8E6C"
          wireframe
          transparent
          opacity={THREE.MathUtils.clamp(cadBlend * 0.55, 0.04, 0.55)}
        />
      </mesh>

      {/* Solid geological side skirt connecting terrain edges seamlessly to base */}
      <mesh geometry={skirtGeo}>
        <meshStandardMaterial
          color={cadBlend > 0.5 ? '#0A1C33' : '#4E544C'}
          roughness={0.88}
          side={THREE.DoubleSide}
          transparent={cadBlend > 0.05}
          opacity={THREE.MathUtils.clamp(1 - cadBlend * 0.55, 0.45, 1)}
        />
      </mesh>

      {/* Thin bottom drafting plate closing the diorama base */}
      <mesh position={[0, -1.26, 0]} receiveShadow>
        <boxGeometry args={[11.02, 0.04, 9.02]} />
        <meshStandardMaterial
          color={cadBlend > 0.5 ? '#071426' : '#2E3430'}
          roughness={0.9}
        />
      </mesh>

      {/* Elevation contour lines */}
      <lineSegments geometry={contourGeo}>
        <lineBasicMaterial
          color={cadBlend > 0.45 ? '#72E1A5' : '#0B1F3A'}
          transparent
          opacity={THREE.MathUtils.clamp(0.28 + cadBlend * 0.68, 0.28, 0.96)}
        />
      </lineSegments>

      {/* Boundary self-drawing polygon */}
      <Line
        points={visibleBoundary}
        color="#E85D04"
        lineWidth={3}
        transparent
        opacity={0.95}
      />

      {/* Survey pegs at boundary corners */}
      {showControlPegs &&
        BOUNDARY_CORNERS.map(([cx, cz], idx) => {
          const cy = getTerrainHeight(cx, cz);
          return (
            <group key={idx} position={[cx, cy, cz]}>
              {/* Wooden stake */}
              <mesh position={[0, 0.18, 0]} castShadow>
                <cylinderGeometry args={[0.055, 0.042, 0.46, 8]} />
                <meshStandardMaterial color="#D8CFC0" roughness={0.85} />
              </mesh>
              {/* High-visibility orange survey cap */}
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.085, 0.085, 0.08, 12]} />
                <meshStandardMaterial color="#E85D04" emissive="#E85D04" emissiveIntensity={0.25} />
              </mesh>
              {/* Ring halo on ground for CAD view */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <ringGeometry args={[0.16, 0.22, 20]} />
                <meshBasicMaterial
                  color={cadBlend > 0.45 ? '#F7F6F1' : '#E85D04'}
                  transparent
                  opacity={0.65}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          );
        })}

      {/* Station point peg & pulse */}
      {showControlPegs && (
        <mesh
          ref={pulseRef}
          position={[STATION_POS[0], stnY + 0.04, STATION_POS[1]]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.24, 0.3, 28]} />
          <meshBasicMaterial color="#E85D04" transparent opacity={0.85} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Total Station setup on tripod — feet grounded exactly on terrain */}
      {showInstrument && (
        <TotalStationModel
          position={[STATION_POS[0], stnY + tsFootOffset, STATION_POS[1]]}
          rotationY={tsYaw}
          scale={tsScale}
          headY={0.32}
        />
      )}

      {/* Prism target on corner P3 */}
      {showSightlines && (
        <PrismModel
          position={[prismPos[0], prismGroundY, prismPos[1]]}
          poleHeight={1.08}
          targetRotationY={prismYaw}
        />
      )}

      {/* EDM sightlines to prism and corners */}
      {showSightlines && showInstrument && (
        <group>
          <Line
            points={[
              [STATION_POS[0], instHeadWorldY, STATION_POS[1]],
              [prismPos[0], prismGroundY + 1.22, prismPos[1]],
            ]}
            color="#E85D04"
            lineWidth={2.2}
            dashed
            dashSize={0.22}
            gapSize={0.14}
          />
          {BOUNDARY_CORNERS.map(([cx, cz], idx) => (
            <Line
              key={idx}
              points={[
                [STATION_POS[0], instHeadWorldY - 0.04, STATION_POS[1]],
                [cx, getTerrainHeight(cx, cz) + 0.42, cz],
              ]}
              color={cadBlend > 0.4 ? '#F7F6F1' : '#0B1F3A'}
              lineWidth={1.1}
              transparent
              opacity={0.42}
            />
          ))}
        </group>
      )}

      {/* Measured spot-level point cloud */}
      {showPointCloud && (
        <points geometry={pointCloudGeo}>
          <pointsMaterial
            color={cadBlend > 0.4 ? '#8FE3B6' : '#E85D04'}
            size={0.16}
            sizeAttenuation
          />
        </points>
      )}
    </group>
  );
};
