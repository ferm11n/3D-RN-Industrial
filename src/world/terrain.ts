import * as THREE from 'three';
import { areasData, nodesData } from '../data';
import {
  ACCESS_SPUR_ROADS,
  ARID_OILFIELD_ZONES,
  CORRIDOR_WORLD_PATHS,
  getSiteWorldPosition,
  RIVER_POINTS,
  WATER_LEVEL,
  WORLD_DEPTH,
  WORLD_WIDTH,
} from './layout';

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, z * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return value;
}

function ridgedNoise(x: number, z: number): number {
  const n = fbm(x, z, 3);
  return 1 - Math.abs(n * 2 - 1);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function distanceToPolyline(
  px: number,
  pz: number,
  pts: [number, number][]
): number {
  let minD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const abx = bx - ax;
    const abz = bz - az;
    const lenSq = abx * abx + abz * abz;
    const t =
      lenSq > 0
        ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq))
        : 0;
    const cx = ax + abx * t;
    const cz = az + abz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < minD) minD = d;
  }
  return minD;
}

// Golfo San Matías & Atlantic Ocean coastline (negative = sea, positive = land)
export function landMask(x: number, z: number): number {
  // Atlantic coast east of Viedma (x > 250) + Golfo San Matías bay (x > 88 && z > 52)
  const eastAtlantic = 252 - x + Math.sin(z * 0.025) * 6;
  const gulfWestEdge = 88 - (z > 55 ? (z - 55) * 0.08 : 0) + Math.sin(z * 0.032) * 3.5;
  const gulfNorthEdge = 52 + Math.cos(x * 0.026) * 3.5 - (x > 160 ? (x - 160) * 0.08 : 0);

  const dx = gulfWestEdge - x;
  const dz = gulfNorthEdge - z;
  const k = 18;
  const h = Math.max(k - Math.abs(dx - dz), 0) / k;
  const gulfLand = Math.max(dx, dz) + h * h * k * 0.25;

  return Math.min(eastAtlantic, gulfLand);
}

interface SitePad {
  x: number;
  z: number;
  radius: number;
  targetY: number;
}

const SITE_PADS: SitePad[] = [];

function rawTerrainHeight(x: number, z: number): number {
  const land = landMask(x, z);
  const riverDist = distanceToPolyline(x, z, RIVER_POINTS);

  if (land < -14) {
    return -4.5 + fbm(x * 0.02, z * 0.02, 2) * 1.1;
  }

  // Open, realistic Patagonian meseta & gentle bardas
  const nBroad = fbm(x * 0.0085 + 3.1, z * 0.0085 - 1.7, 4);
  const nRidge = ridgedNoise(x * 0.014 - 2.3, z * 0.014 + 4.2);

  let h = 2.8 + nBroad * 5.2 + nRidge * 2.8;

  // Gentle northern oilfield barda & southwestern meseta
  const northBarda = smoothstep(-70, -185, z);
  const westRise = smoothstep(80, -280, x);
  const southMeseta = smoothstep(35, 195, z) * smoothstep(70, -190, x);

  h += northBarda * (2.6 + nRidge * 3.4);
  h += westRise * (2.0 + nRidge * 2.6);
  h += southMeseta * (2.4 + nBroad * 3.2);

  // Soft distant horizon hills ONLY at the far outer edges
  const farWestHorizon = smoothstep(-285, -380, x);
  const farNorthHorizon = smoothstep(-195, -275, z);
  h += (farWestHorizon + farNorthHorizon) * (6 + nRidge * 9);

  // Broad, fertile Río Negro river valley
  const valleyBlend = 1 - smoothstep(6, 44, riverDist);
  const riverBed = 1 - smoothstep(2.2, 6.8, riverDist);
  const valleyFloor = 2.2 + smoothstep(220, -260, x) * 1.5;
  h = h * (1 - valleyBlend * 0.78) + valleyFloor * (valleyBlend * 0.78);
  h -= riverBed * 2.2;

  // Smooth coastal transition to Golfo San Matías / Atlantic
  const coastBlend = smoothstep(-12, 16, land);
  h = -4.2 * (1 - coastBlend) + h * coastBlend;

  return h;
}

function initSitePads(): void {
  if (SITE_PADS.length > 0) return;

  for (const node of nodesData.features) {
    const [lon, lat] = node.geometry.coordinates;
    const { x, z } = getSiteWorldPosition(node.properties.id, lon, lat);
    const baseH = rawTerrainHeight(x, z);
    const isViedma = node.properties.id === 'node-viedma';
    const isCoastal =
      node.properties.assetKind === 'port_pier' ||
      node.properties.assetKind === 'lng_offshore' ||
      node.properties.assetKind === 'tank_terminal' ||
      isViedma;
    const targetY = isViedma
      ? 2.6
      : isCoastal
        ? Math.max(2.4, Math.min(baseH, 4.2))
        : Math.max(3.8, Math.min(baseH, 8.8));
    SITE_PADS.push({ x, z, radius: isViedma ? 26 : 16, targetY });
  }

  for (const area of areasData.features) {
    const [lon, lat] = area.properties.centroide;
    const { x, z } = getSiteWorldPosition(area.properties.id, lon, lat);
    const baseH = rawTerrainHeight(x, z);
    SITE_PADS.push({
      x,
      z,
      radius: 17,
      targetY: Math.max(4.4, Math.min(baseH, 9.6)),
    });
  }
}

export function getTerrainHeight(x: number, z: number): number {
  initSitePads();
  let h = rawTerrainHeight(x, z);

  for (const pad of SITE_PADS) {
    const d = Math.hypot(x - pad.x, z - pad.z);
    if (d < pad.radius * 1.8) {
      const blend = 1 - smoothstep(pad.radius * 0.65, pad.radius * 1.8, d);
      h = h * (1 - blend) + pad.targetY * blend;
    }
  }
  return h;
}

export function getTerrainNormal(x: number, z: number): THREE.Vector3 {
  const eps = 1.2;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

function getAllRoadPolylines(): [number, number][][] {
  const roads: [number, number][][] = [];
  for (const [id, pts] of Object.entries(CORRIDOR_WORLD_PATHS)) {
    if (id.startsWith('corr-rn')) roads.push(pts);
  }
  for (const spur of ACCESS_SPUR_ROADS) roads.push(spur);
  return roads;
}

export function buildPatagoniaTerrain(): {
  terrainMesh: THREE.Mesh;
  waterMesh: THREE.Mesh;
  riverMesh: THREE.Mesh;
  foliageGroup: THREE.Group;
} {
  initSitePads();

  const segX = 260;
  const segZ = 190;
  const geo = new THREE.PlaneGeometry(WORLD_WIDTH, WORLD_DEPTH, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();

  // Rich Río Negro biome palette:
  // Vibrant green valleys & eastern plains + warm ochre/sandstone around oilfields & arid south meseta!
  const cDeepSea = new THREE.Color('#0c2f4f');
  const cSand = new THREE.Color('#d7c299');
  const cLushValley = new THREE.Color('#4a8640');
  const cMeadowGreen = new THREE.Color('#6b9452');
  const cSteppeOlive = new THREE.Color('#8c965c');
  const cDryOilfield = new THREE.Color('#c79e67');
  const cBardaBrown = new THREE.Color('#ad764e');
  const cMesetaOchre = new THREE.Color('#b88e5e');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const riverDist = distanceToPolyline(x, z, RIVER_POINTS);
    const n = fbm(x * 0.038, z * 0.038, 3);
    const strata = Math.sin(y * 0.85 + n * 2.4) * 0.5 + 0.5;

    // Aridity mask: dry ochre/brown specifically near the oilfields (yacimientos) & south-west arid meseta
    let aridStrength = 0;
    for (const zone of ARID_OILFIELD_ZONES) {
      const d = Math.hypot(x - zone.x, z - zone.z);
      const a = 1 - smoothstep(zone.radius * 0.45, zone.radius * 1.45, d);
      if (a > aridStrength) aridStrength = a;
    }
    // Also dry Patagonian steppe on the far south-western meseta
    const swMesetaArid = smoothstep(40, 140, z) * smoothstep(50, -120, x) * 0.8;
    aridStrength = Math.min(1, Math.max(aridStrength, swMesetaArid));

    if (y < WATER_LEVEL - 0.15) {
      color.copy(cDeepSea);
    } else if (y < 1.6) {
      color.copy(cSand).lerp(cMeadowGreen, smoothstep(0.2, 1.6, y) * 0.65);
    } else {
      // Base landscape: greener Patagonian monte & eastern plains!
      color.copy(cSteppeOlive).lerp(cMeadowGreen, 0.45 + n * 0.35);

      // Broad lush green Alto Valle, Valle Medio & Valle Inferior (IDEVI / Viedma) along Río Negro river
      if (riverDist < 54) {
        const valleyGreen = 1 - smoothstep(5, 54, riverDist);
        color.lerp(cLushValley, valleyGreen * 0.85);
      }

      // Coastal eastern pasture green around Viedma & Puerto SAE
      const eastGreen = smoothstep(60, 220, x) * smoothstep(105, -20, z);
      color.lerp(cMeadowGreen, eastGreen * 0.45);

      // Dry ochre / brown sandstone specifically around oilfield yacimientos & arid bardas!
      if (aridStrength > 0.01) {
        const dryCol = cDryOilfield
          .clone()
          .lerp(cBardaBrown, strata * 0.5)
          .lerp(cMesetaOchre, n * 0.3);
        color.lerp(dryCol, aridStrength * 0.92);
      }
    }

    const jitter = (n - 0.5) * 0.055;
    colors[i * 3] = Math.max(0, Math.min(1, color.r + jitter));
    colors[i * 3 + 1] = Math.max(0, Math.min(1, color.g + jitter));
    colors[i * 3 + 2] = Math.max(0, Math.min(1, color.b + jitter));
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  terrainMesh.name = 'patagonia-terrain';

  // Golfo San Matías & Atlantic Ocean plane
  const waterGeo = new THREE.PlaneGeometry(WORLD_WIDTH * 1.25, WORLD_DEPTH * 1.25, 48, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0d5c86'),
    roughness: 0.2,
    metalness: 0.35,
    transparent: true,
    opacity: 0.93,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  waterMesh.name = 'golfo-san-matias';

  // Río Negro river ribbon: clipped cleanly at the Atlantic coastline so it NEVER sticks out into the sea!
  const riverCurvePts = RIVER_POINTS.map(([rx, rz]) => {
    const ry = Math.max(WATER_LEVEL + 0.08, getTerrainHeight(rx, rz) + 0.16);
    return new THREE.Vector3(rx, ry, rz);
  });
  const riverCurve = new THREE.CatmullRomCurve3(riverCurvePts);
  const riverSamples = 150;
  const rVerts: number[] = [];
  const rIndices: number[] = [];
  let rowCount = 0;

  for (let i = 0; i <= riverSamples; i++) {
    const t = i / riverSamples;
    const pt = riverCurve.getPointAt(t);
    const land = landMask(pt.x, pt.z);
    // Stop cleanly right where the river meets the Atlantic ocean!
    if (land < -1.5) break;

    const tan = riverCurve.getTangentAt(t);
    const perpX = -tan.z;
    const perpZ = tan.x;
    const len = Math.hypot(perpX, perpZ) || 1;
    // Widen slightly as it approaches Viedma & the river mouth
    const riverWidth = 5.2 + t * 3.8;
    const nx = (perpX / len) * (riverWidth / 2);
    const nz = (perpZ / len) * (riverWidth / 2);

    // Smoothly blend river height down to WATER_LEVEL right at the mouth
    const mouthFade = smoothstep(-1.5, 14, land);
    const yL =
      WATER_LEVEL +
      0.04 +
      mouthFade * Math.max(0.12, getTerrainHeight(pt.x - nx, pt.z - nz) + 0.18 - WATER_LEVEL);
    const yR =
      WATER_LEVEL +
      0.04 +
      mouthFade * Math.max(0.12, getTerrainHeight(pt.x + nx, pt.z + nz) + 0.18 - WATER_LEVEL);

    rVerts.push(pt.x - nx, yL, pt.z - nz);
    rVerts.push(pt.x + nx, yR, pt.z + nz);

    if (rowCount > 0) {
      const base = (rowCount - 1) * 2;
      rIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    rowCount += 1;
  }

  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverGeo.setIndex(rIndices);
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(
    riverGeo,
    new THREE.MeshStandardMaterial({
      color: '#136b96',
      roughness: 0.18,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  riverMesh.receiveShadow = true;
  riverMesh.name = 'rio-negro-river';

  // Instanced foliage: rich green poplar windbreaks (álamos) & valley trees + steppe shrubs
  // Strictly excluded from roads, river, and site pads!
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'patagonia-foliage';

  const shrubGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const shrubMat = new THREE.MeshStandardMaterial({ color: '#5c7a3e', roughness: 0.92 });
  const poplarGeo = new THREE.ConeGeometry(0.88, 3.8, 6);
  const poplarMat = new THREE.MeshStandardMaterial({ color: '#3b7336', roughness: 0.88 });
  const roundTreeGeo = new THREE.DodecahedronGeometry(1.15, 1);
  const roundTreeMat = new THREE.MeshStandardMaterial({ color: '#4c8842', roughness: 0.88 });

  const shrubMatrices: THREE.Matrix4[] = [];
  const poplarMatrices: THREE.Matrix4[] = [];
  const roundTreeMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const allRoads = getAllRoadPolylines();
  const isNearPad = (x: number, z: number) =>
    SITE_PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius + 5);
  const isNearRoad = (x: number, z: number) =>
    allRoads.some((road) => distanceToPolyline(x, z, road) < 5.5);

  for (let i = 0; i < 1100; i++) {
    const rx = (hash2(i * 1.37, 11.4) - 0.5) * (WORLD_WIDTH * 0.86);
    const rz = (hash2(i * 2.13, 37.9) - 0.5) * (WORLD_DEPTH * 0.86);
    const ry = getTerrainHeight(rx, rz);
    if (ry < WATER_LEVEL + 1.0 || isNearPad(rx, rz) || isNearRoad(rx, rz)) continue;

    const rDist = distanceToPolyline(rx, rz, RIVER_POINTS);
    if (rDist < 6.0) continue;

    // Check if inside arid oilfield zone
    const inOilfield = ARID_OILFIELD_ZONES.some(
      (zDef) => Math.hypot(rx - zDef.x, rz - zDef.z) < zDef.radius * 0.95
    );

    if (rDist < 38 && !inOilfield) {
      // Lush irrigated Alto Valle / Valle Medio / Viedma trees (álamos & orchards)
      const s = 0.72 + hash2(i, 99) * 0.72;
      if (i % 3 === 0) {
        dummy.position.set(rx, ry + 1.15 * s, rz);
        dummy.scale.set(s, s * 0.9, s);
        dummy.rotation.y = hash2(i, 42) * Math.PI * 2;
        dummy.updateMatrix();
        roundTreeMatrices.push(dummy.matrix.clone());
      } else {
        dummy.position.set(rx, ry + 1.65 * s, rz);
        dummy.scale.set(s, s, s);
        dummy.rotation.y = hash2(i, 42) * Math.PI * 2;
        dummy.updateMatrix();
        poplarMatrices.push(dummy.matrix.clone());
      }
    } else if (ry < 14) {
      const s = 0.55 + hash2(i, 55) * 0.8;
      dummy.position.set(rx, ry + 0.32 * s, rz);
      dummy.scale.set(s * 1.25, s * 0.65, s * 1.25);
      dummy.rotation.y = hash2(i, 71) * Math.PI * 2;
      dummy.updateMatrix();
      shrubMatrices.push(dummy.matrix.clone());
    }
  }

  if (shrubMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubMatrices.length);
    shrubMatrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.receiveShadow = true;
    foliageGroup.add(inst);
  }
  if (poplarMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(poplarGeo, poplarMat, poplarMatrices.length);
    poplarMatrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.castShadow = true;
    inst.receiveShadow = true;
    foliageGroup.add(inst);
  }
  if (roundTreeMatrices.length > 0) {
    const inst = new THREE.InstancedMesh(roundTreeGeo, roundTreeMat, roundTreeMatrices.length);
    roundTreeMatrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.castShadow = true;
    inst.receiveShadow = true;
    foliageGroup.add(inst);
  }

  return { terrainMesh, waterMesh, riverMesh, foliageGroup };
}
