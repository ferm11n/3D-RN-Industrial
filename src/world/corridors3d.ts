import * as THREE from 'three';
import { corridorsData } from '../data';
import {
  ACCESS_SPUR_ROADS,
  CORRIDOR_BADGES,
  CORRIDOR_WORLD_PATHS,
  RIVER_POINTS,
  WATER_LEVEL,
} from './layout';
import { distanceToPolyline, getTerrainHeight } from './terrain';

export interface CorridorWorldBadge {
  id: string;
  label: string;
  color: string;
  type: 'ducto' | 'ruta' | 'electricidad';
  worldPos: THREE.Vector3;
}

export interface CorridorGroups {
  ductos: THREE.Group;
  rutas: THREE.Group;
  electricidad: THREE.Group;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  badges: CorridorWorldBadge[];
  updateFlow: (t: number) => void;
}

function getAllRoadPolylines(): [number, number][][] {
  const list: [number, number][][] = [];
  for (const [id, pts] of Object.entries(CORRIDOR_WORLD_PATHS)) {
    if (id.startsWith('corr-rn')) list.push(pts);
  }
  for (const spur of ACCESS_SPUR_ROADS) list.push(spur);
  return list;
}

function minDistanceToRoads(x: number, z: number, roads: [number, number][][]): number {
  let minD = Number.POSITIVE_INFINITY;
  for (const road of roads) {
    const d = distanceToPolyline(x, z, road);
    if (d < minD) minD = d;
  }
  return minD;
}

/**
 * Builds a pipeline curve that cleanly dips UNDERGROUND whenever it crosses ANY highway or road
 * (so pipes NEVER block the street!), and records marker positions at each road crossing.
 */
function buildSmartPipelineCurve(
  pts2D: [number, number][],
  roads: [number, number][][]
): {
  curve: THREE.CatmullRomCurve3;
  crossingMarkers: THREE.Vector3[];
} {
  const dense: THREE.Vector3[] = [];
  const crossingMarkers: THREE.Vector3[] = [];
  let wasUnderground = false;

  const pushSample = (x: number, z: number) => {
    const gh = getTerrainHeight(x, z);
    const roadDist = minDistanceToRoads(x, z, roads);
    const riverDist = distanceToPolyline(x, z, RIVER_POINTS);

    // Dip cleanly underground beneath highways/roads (within 5.5 units) or under river bed!
    let clearance = 1.0;
    const isUnderRoad = roadDist < 5.5;
    const isUnderRiver = riverDist < 5.8;

    if (isUnderRoad) {
      // Smooth bell dip: -1.15 right under the asphalt
      const f = 1 - Math.min(1, roadDist / 5.5);
      clearance = 1.0 - f * 2.25;
    } else if (isUnderRiver) {
      const f = 1 - Math.min(1, riverDist / 5.8);
      clearance = 1.0 - f * 2.1;
    }

    if (isUnderRoad !== wasUnderground) {
      crossingMarkers.push(new THREE.Vector3(x, Math.max(WATER_LEVEL + 0.2, gh), z));
      wasUnderground = isUnderRoad;
    }

    dense.push(new THREE.Vector3(x, gh + clearance, z));
  };

  for (let i = 0; i < pts2D.length - 1; i++) {
    const [ax, az] = pts2D[i];
    const [bx, bz] = pts2D[i + 1];
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(4, Math.ceil(dist / 2.2));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pushSample(ax + (bx - ax) * t, az + (bz - az) * t);
    }
  }
  const [lx, lz] = pts2D[pts2D.length - 1];
  pushSample(lx, lz);

  return {
    curve: new THREE.CatmullRomCurve3(dense),
    crossingMarkers,
  };
}

function buildTerrainCurve(
  pts2D: [number, number][],
  clearanceY: number
): THREE.CatmullRomCurve3 {
  const dense: THREE.Vector3[] = [];
  for (let i = 0; i < pts2D.length - 1; i++) {
    const [ax, az] = pts2D[i];
    const [bx, bz] = pts2D[i + 1];
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(3, Math.ceil(dist / 4));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const h = Math.max(WATER_LEVEL + 0.35, getTerrainHeight(x, z));
      dense.push(new THREE.Vector3(x, h + clearanceY, z));
    }
  }
  const [lx, lz] = pts2D[pts2D.length - 1];
  dense.push(
    new THREE.Vector3(lx, Math.max(WATER_LEVEL + 0.35, getTerrainHeight(lx, lz)) + clearanceY, lz)
  );
  return new THREE.CatmullRomCurve3(dense);
}

/**
 * Clean flat asphalt road ribbon with automatic elevated 3D Bridges wherever a road crosses the Río Negro river,
 * and zero grass/terrain bleed-through!
 */
function createFlatRoadRibbon(
  pts2D: [number, number][],
  width: number,
  asphaltMat: THREE.Material,
  bridgeRailMat: THREE.Material,
  stripeMat?: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const curve = buildTerrainCurve(pts2D, 0.36);
  const length = curve.getLength();
  const samples = Math.max(32, Math.floor(length * 1.4));

  const verts: number[] = [];
  const indices: number[] = [];
  const pierGeo = new THREE.CylinderGeometry(0.32, 0.38, 3.2, 8);
  const railGeo = new THREE.BoxGeometry(0.18, 0.65, 2.2);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const px = -tan.z;
    const pz = tan.x;
    const len = Math.hypot(px, pz) || 1;
    const ox = (px / len) * (width / 2);
    const oz = (pz / len) * (width / 2);

    const riverDist = distanceToPolyline(pt.x, pt.z, RIVER_POINTS);
    const isBridge = riverDist < 7.2;

    const hCenter = Math.max(WATER_LEVEL + 0.25, getTerrainHeight(pt.x, pt.z));
    const hL = Math.max(WATER_LEVEL + 0.25, getTerrainHeight(pt.x - ox, pt.z - oz));
    const hR = Math.max(WATER_LEVEL + 0.25, getTerrainHeight(pt.x + ox, pt.z + oz));
    // Always lift road deck above the highest of left/center/right so grass NEVER pokes through!
    const maxEdgeH = Math.max(hCenter, hL, hR);
    const deckY = isBridge
      ? Math.max(maxEdgeH + 0.45, WATER_LEVEL + 3.4)
      : maxEdgeH + 0.34;

    verts.push(pt.x - ox, deckY, pt.z - oz);
    verts.push(pt.x + ox, deckY, pt.z + oz);

    if (i < samples) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }

    // Add 3D bridge guardrails & piers where the road crosses the river!
    if (isBridge && i % 2 === 0) {
      const yaw = Math.atan2(tan.x, tan.z);
      const railL = new THREE.Mesh(railGeo, bridgeRailMat);
      railL.position.set(pt.x - ox * 1.02, deckY + 0.34, pt.z - oz * 1.02);
      railL.rotation.y = yaw;
      railL.castShadow = true;
      group.add(railL);

      const railR = new THREE.Mesh(railGeo, bridgeRailMat);
      railR.position.set(pt.x + ox * 1.02, deckY + 0.34, pt.z + oz * 1.02);
      railR.rotation.y = yaw;
      railR.castShadow = true;
      group.add(railR);

      if (i % 4 === 0) {
        const pier = new THREE.Mesh(pierGeo, bridgeRailMat);
        pier.position.set(pt.x, deckY - 1.65, pt.z);
        group.add(pier);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(geo, asphaltMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Dashed highway centerline stripes
  if (stripeMat) {
    const dashCount = Math.floor(length / 5.5);
    const dashGeo = new THREE.BoxGeometry(0.16, 0.05, 1.9);
    for (let i = 1; i < dashCount; i++) {
      const t = i / dashCount;
      const pt = curve.getPointAt(t);
      const tan = curve.getTangentAt(t);
      const riverDist = distanceToPolyline(pt.x, pt.z, RIVER_POINTS);
      const hCenter = Math.max(WATER_LEVEL + 0.25, getTerrainHeight(pt.x, pt.z));
      const deckY =
        riverDist < 7.2
          ? Math.max(hCenter + 0.45, WATER_LEVEL + 3.4)
          : hCenter + 0.38;

      const dash = new THREE.Mesh(dashGeo, stripeMat);
      dash.position.set(pt.x, deckY + 0.04, pt.z);
      dash.rotation.y = Math.atan2(tan.x, tan.z);
      group.add(dash);
    }
  }

  return group;
}

export function buildCorridors3D(): CorridorGroups {
  const ductos = new THREE.Group();
  ductos.name = 'layer-ductos';
  const rutas = new THREE.Group();
  rutas.name = 'layer-rutas';
  const electricidad = new THREE.Group();
  electricidad.name = 'layer-electricidad';
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const flowPulses: { curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; offset: number; speed: number }[] = [];
  const allRoads = getAllRoadPolylines();

  const supportMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.7,
    metalness: 0.45,
  });
  const valveMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.38,
    metalness: 0.7,
  });
  const crossingSignMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    roughness: 0.45,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: '#2d343e',
    roughness: 0.92,
    metalness: 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const spurMat = new THREE.MeshStandardMaterial({
    color: '#4c5664',
    roughness: 0.94,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const bridgeRailMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.65,
    metalness: 0.25,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#f8fafc',
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -4,
  });
  const towerMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    roughness: 0.45,
    metalness: 0.72,
  });
  const wireMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: new THREE.Color('#eab308'),
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.6,
  });
  emissiveMaterials.push(wireMat);

  const supportGeo = new THREE.BoxGeometry(0.4, 1.7, 0.4);
  const valveGeo = new THREE.CylinderGeometry(0.9, 0.9, 1.1, 12);
  const crossingPostGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.9, 8);
  const towerPostGeo = new THREE.CylinderGeometry(0.16, 0.42, 6.4, 4);
  const towerArmGeo = new THREE.BoxGeometry(3.4, 0.2, 0.2);

  for (const corr of corridorsData.features) {
    const pts2D = CORRIDOR_WORLD_PATHS[corr.properties.id];
    if (!pts2D || pts2D.length < 2) continue;
    const tipo = corr.properties.tipo;

    if (tipo === 'ducto') {
      const pipeColor = new THREE.Color(corr.properties.color);
      const pipeMat = new THREE.MeshStandardMaterial({
        color: pipeColor,
        emissive: pipeColor.clone().multiplyScalar(0.35),
        emissiveIntensity: 0.25,
        roughness: 0.32,
        metalness: 0.62,
      });
      emissiveMaterials.push(pipeMat);

      const { curve, crossingMarkers } = buildSmartPipelineCurve(pts2D, allRoads);
      const length = curve.getLength();
      const tubularSegments = Math.max(120, Math.floor(length * 1.4));
      const radius = corr.properties.id.includes('vmos') ? 0.62 : 0.52;

      const tubeGeo = new THREE.TubeGeometry(curve, tubularSegments, radius, 12, false);
      const pipeMesh = new THREE.Mesh(tubeGeo, pipeMat);
      pipeMesh.castShadow = true;
      pipeMesh.receiveShadow = true;
      ductos.add(pipeMesh);

      // Concrete stanchions & flange valves ONLY where pipe is above ground (never on asphalt!)
      const supportCount = Math.floor(length / 9.5);
      for (let i = 1; i < supportCount; i++) {
        const t = i / supportCount;
        const pt = curve.getPointAt(t);
        const gh = getTerrainHeight(pt.x, pt.z);
        if (pt.y < gh + 0.35 || gh < WATER_LEVEL - 0.1) continue;

        const stanchion = new THREE.Mesh(supportGeo, supportMat);
        stanchion.position.set(pt.x, gh + 0.5, pt.z);
        stanchion.castShadow = true;
        ductos.add(stanchion);

        if (i % 4 === 0) {
          const tan = curve.getTangentAt(t);
          const valve = new THREE.Mesh(valveGeo, valveMat);
          valve.position.copy(pt);
          valve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tan);
          valve.castShadow = true;
          ductos.add(valve);
        }
      }

      // Yellow safety pipeline-crossing marker posts ("mojones de cruce subterráneo") on roadsides!
      for (const cm of crossingMarkers) {
        const post = new THREE.Mesh(crossingPostGeo, crossingSignMat);
        post.position.set(cm.x, cm.y + 0.95, cm.z);
        post.castShadow = true;
        ductos.add(post);
      }

      // Animated glowing flow pulses traveling along the pipeline
      const pulseMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: pipeColor,
        emissiveIntensity: 1.8,
      });
      const pulseGeo = new THREE.SphereGeometry(radius * 1.32, 10, 10);
      for (let p = 0; p < 5; p++) {
        const pulse = new THREE.Mesh(pulseGeo, pulseMat);
        ductos.add(pulse);
        flowPulses.push({
          curve,
          mesh: pulse,
          offset: p / 5,
          speed: 0.042,
        });
      }
    } else if (tipo === 'ruta') {
      const roadWidth = corr.properties.id === 'corr-rn250' ? 2.9 : 3.4;
      rutas.add(
        createFlatRoadRibbon(pts2D, roadWidth, asphaltMat, bridgeRailMat, stripeMat)
      );
    } else if (tipo === 'electricidad') {
      const curve = buildTerrainCurve(pts2D, 5.6);
      const length = curve.getLength();

      const wireGeo = new THREE.TubeGeometry(
        curve,
        Math.max(60, Math.floor(length * 0.6)),
        0.1,
        5,
        false
      );
      electricidad.add(new THREE.Mesh(wireGeo, wireMat));

      const pylonCount = Math.max(5, Math.floor(length / 19));
      for (let i = 0; i <= pylonCount; i++) {
        const t = i / pylonCount;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        const gh = getTerrainHeight(pt.x, pt.z);
        if (gh < WATER_LEVEL + 0.2) continue;
        // Skip placing a pylon directly on a highway or river
        if (
          minDistanceToRoads(pt.x, pt.z, allRoads) < 4.5 ||
          distanceToPolyline(pt.x, pt.z, RIVER_POINTS) < 5.5
        ) {
          continue;
        }

        const pylon = new THREE.Group();
        pylon.position.set(pt.x, gh, pt.z);
        pylon.rotation.y = Math.atan2(tan.x, tan.z);

        const mast = new THREE.Mesh(towerPostGeo, towerMat);
        mast.position.y = 3.2;
        mast.castShadow = true;
        pylon.add(mast);

        const arm1 = new THREE.Mesh(towerArmGeo, towerMat);
        arm1.position.y = 5.6;
        arm1.castShadow = true;
        pylon.add(arm1);

        const arm2 = new THREE.Mesh(towerArmGeo, towerMat);
        arm2.scale.set(0.75, 1, 1);
        arm2.position.y = 4.3;
        pylon.add(arm2);

        electricidad.add(pylon);
      }
    }
  }

  // Clean access spur roads connecting highways to each site gate (with river bridges where needed!)
  for (const spur of ACCESS_SPUR_ROADS) {
    rutas.add(createFlatRoadRibbon(spur, 2.0, spurMat, bridgeRailMat));
  }

  const badges: CorridorWorldBadge[] = CORRIDOR_BADGES.map((b) => {
    const gy = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(b.x, b.z));
    return {
      ...b,
      worldPos: new THREE.Vector3(b.x, gy + (b.type === 'electricidad' ? 7.8 : 4.2), b.z),
    };
  });

  return {
    ductos,
    rutas,
    electricidad,
    emissiveMaterials,
    badges,
    updateFlow: (t: number) => {
      for (const fp of flowPulses) {
        const u = (fp.offset + t * fp.speed) % 1;
        fp.mesh.position.copy(fp.curve.getPointAt(u));
      }
    },
  };
}
