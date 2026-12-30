import * as THREE from 'three';
import { areasData, nodesData } from '../data';
import type { AreaFeature, NodeFeature } from '../types/gis';
import { getAreaStatusStyle } from '../utils/geo';
import { getSiteWorldPosition, WATER_LEVEL } from './layout';
import { getTerrainHeight } from './terrain';

export interface SiteMarkerData {
  id: string;
  kind: 'area' | 'node';
  label: string;
  sublabel: string;
  statusColor: string;
  worldPos: THREE.Vector3;
  focusPos: THREE.Vector3;
  area?: AreaFeature;
  node?: NodeFeature;
}

export interface AnimatedSiteActor {
  update: (t: number, dt: number) => void;
}

export interface SitesWorldBundle {
  areasGroup: THREE.Group;
  nodesGroup: THREE.Group;
  wildlifeGroup: THREE.Group;
  markers: SiteMarkerData[];
  actors: AnimatedSiteActor[];
  nightLights: THREE.PointLight[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
}

function createEppNpc(vestHex: string, helmetHex: string): THREE.Group {
  const npc = new THREE.Group();
  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.68, 8),
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.85 })
  );
  legs.position.y = 0.34;
  legs.castShadow = true;
  npc.add(legs);

  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.16, 0.54, 8),
    new THREE.MeshStandardMaterial({
      color: vestHex,
      emissive: new THREE.Color(vestHex).multiplyScalar(0.2),
      roughness: 0.5,
    })
  );
  vest.position.y = 0.92;
  vest.castShadow = true;
  npc.add(vest);

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshStandardMaterial({ color: helmetHex, roughness: 0.35 })
  );
  helmet.position.y = 1.32;
  helmet.castShadow = true;
  npc.add(helmet);

  return npc;
}

function createSiteMast(
  parent: THREE.Group,
  colorHex: string,
  mastHeight = 13.5
): THREE.MeshStandardMaterial {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, mastHeight, 8),
    new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.6, roughness: 0.35 })
  );
  pole.position.y = mastHeight / 2;
  pole.castShadow = true;
  parent.add(pole);

  const beamMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: new THREE.Color(colorHex),
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.34, 42, 10, 1, true),
    beamMat
  );
  beam.position.y = 21;
  parent.add(beam);

  return beamMat;
}

function createIndustrialBuilding(
  w: number,
  h: number,
  d: number,
  roofColor = '#1e3a8a'
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: '#eef2f6', roughness: 0.72 })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.28, 0.42, d + 0.28),
    new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.55, metalness: 0.2 })
  );
  roof.position.y = h + 0.2;
  roof.castShadow = true;
  g.add(roof);

  return g;
}

/**
 * Realistic open-truss steel Drilling Rig ("Torre de Perforación") — replaces any solid cone!
 */
function createDrillingRig(): THREE.Group {
  const rig = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.65, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#f97316', metalness: 0.4, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.5, roughness: 0.5 });

  // Substructure drill floor platform
  const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 4.2), darkMat);
  deck.position.y = 0.55;
  deck.castShadow = true;
  rig.add(deck);

  // 4 angled lattice corner legs rising 9.5 units
  const height = 9.5;
  const baseHalf = 1.4;
  const topHalf = 0.48;
  const corners: [number, number][] = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [cx, cz] of corners) {
    const start = new THREE.Vector3(cx * baseHalf, 1.1, cz * baseHalf);
    const end = new THREE.Vector3(cx * topHalf, 1.1 + height, cz * topHalf);
    const dir = end.clone().sub(start);
    const len = dir.length();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, len, 6), steelMat);
    leg.position.copy(start).add(end).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    leg.castShadow = true;
    rig.add(leg);
  }

  // Horizontal steel truss rings every ~2 units
  for (let level = 1; level <= 4; level++) {
    const f = level / 4.4;
    const half = baseHalf * (1 - f) + topHalf * f;
    const y = 1.1 + height * f;
    const barLen = half * 2;
    const barGeoX = new THREE.BoxGeometry(barLen, 0.09, 0.09);
    const barGeoZ = new THREE.BoxGeometry(0.09, 0.09, barLen);

    const b1 = new THREE.Mesh(barGeoX, level % 2 === 0 ? accentMat : steelMat);
    b1.position.set(0, y, -half);
    const b2 = new THREE.Mesh(barGeoX, level % 2 === 0 ? accentMat : steelMat);
    b2.position.set(0, y, half);
    const b3 = new THREE.Mesh(barGeoZ, level % 2 === 0 ? accentMat : steelMat);
    b3.position.set(-half, y, 0);
    const b4 = new THREE.Mesh(barGeoZ, level % 2 === 0 ? accentMat : steelMat);
    b4.position.set(half, y, 0);
    rig.add(b1, b2, b3, b4);
  }

  // Crown block pulley at top + central kelly drill string
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.55, 1.2), accentMat);
  crown.position.y = 1.1 + height + 0.25;
  crown.castShadow = true;
  rig.add(crown);

  const drillPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, height, 6), darkMat);
  drillPipe.position.y = 1.1 + height / 2;
  rig.add(drillPipe);

  return rig;
}

/**
 * Horizontal cylindrical Oil/Gas Process Separator vessel on saddles
 */
function createHorizontalSeparator(accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 4.4, 16),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.35, metalness: 0.55 })
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.15;
  body.castShadow = true;
  g.add(body);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 })
  );
  band.rotation.z = Math.PI / 2;
  band.position.y = 1.15;
  g.add(band);

  const legMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 });
  [-1.3, 1.3].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.9, 1.1), legMat);
    leg.position.set(lx, 0.45, 0);
    g.add(leg);
  });

  return g;
}

/**
 * Spherical LPG / Gas Processing Tank on steel support legs
 */
function createGasSphere(radius = 1.4): THREE.Group {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 14),
    new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.3, metalness: 0.4 })
  );
  sphere.position.y = radius + 0.85;
  sphere.castShadow = true;
  g.add(sphere);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.04, 0.06, 8, 24),
    new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.4 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = radius + 0.85;
  g.add(ring);

  const legMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, radius + 1.0, 6), legMat);
    leg.position.set(Math.cos(a) * radius * 0.82, (radius + 1.0) / 2, Math.sin(a) * radius * 0.82);
    g.add(leg);
  }
  return g;
}

function createPumpjack(actors: AnimatedSiteActor[]): THREE.Group {
  const pj = new THREE.Group();
  const matDark = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.5, roughness: 0.5 });
  const matAccent = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.3, roughness: 0.45 });

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.22, 1.8),
    new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.9 })
  );
  pad.position.y = 0.11;
  pad.receiveShadow = true;
  pj.add(pad);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.42), matDark);
  post.position.set(0, 1.2, 0);
  post.castShadow = true;
  pj.add(post);

  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, 2.35, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 0.26), matAccent);
  beam.castShadow = true;
  beamPivot.add(beam);

  const horsehead = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.92, 0.32), matAccent);
  horsehead.position.set(1.35, -0.15, 0);
  horsehead.castShadow = true;
  beamPivot.add(horsehead);

  pj.add(beamPivot);

  const phaseOffset = Math.random() * Math.PI * 2;
  actors.push({
    update: (t) => {
      beamPivot.rotation.z = Math.sin(t * 2.1 + phaseOffset) * 0.28;
    },
  });

  return pj;
}

function createGuanaco(): THREE.Group {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: '#c88b4b', roughness: 0.9 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#efe2ce', roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.95), coatMat);
  body.position.y = 0.72;
  body.castShadow = true;
  g.add(body);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.75, 6), coatMat);
  neck.position.set(0, 1.15, 0.42);
  neck.rotation.x = 0.22;
  neck.castShadow = true;
  g.add(neck);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.32), bellyMat);
  head.position.set(0, 1.5, 0.56);
  g.add(head);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.04, 0.6, 5);
  [
    [-0.16, 0.3, 0.32],
    [0.16, 0.3, 0.32],
    [-0.16, 0.3, -0.32],
    [0.16, 0.3, -0.32],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(legGeo, bellyMat);
    leg.position.set(lx, ly, lz);
    g.add(leg);
  });

  return g;
}

function createCondor(
  actors: AnimatedSiteActor[],
  cx: number,
  cz: number,
  radius: number,
  alt: number,
  speed: number
): THREE.Group {
  const condor = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.7 });
  const whiteCollarMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 6), darkMat);
  torso.rotation.x = Math.PI / 2;
  condor.add(torso);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.18, 6), whiteCollarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.z = 0.38;
  condor.add(collar);

  const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.45), darkMat);
  leftWing.position.x = -0.8;
  leftWing.castShadow = true;
  condor.add(leftWing);

  const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.45), darkMat);
  rightWing.position.x = 0.8;
  rightWing.castShadow = true;
  condor.add(rightWing);

  const phase = Math.random() * Math.PI * 2;
  actors.push({
    update: (t) => {
      const a = t * speed + phase;
      const x = cx + Math.cos(a) * radius;
      const z = cz + Math.sin(a) * radius;
      const groundY = Math.max(WATER_LEVEL, getTerrainHeight(x, z));
      condor.position.set(x, groundY + alt + Math.sin(a * 2) * 2.0, z);
      condor.rotation.y = -a;
      const flap = Math.sin(t * 2.4 + phase) * 0.14;
      leftWing.rotation.z = flap;
      rightWing.rotation.z = -flap;
    },
  });

  return condor;
}

export function buildSites3D(): SitesWorldBundle {
  const areasGroup = new THREE.Group();
  areasGroup.name = 'layer-areas';
  const nodesGroup = new THREE.Group();
  nodesGroup.name = 'layer-nodos';
  const wildlifeGroup = new THREE.Group();
  wildlifeGroup.name = 'layer-wildlife';

  const markers: SiteMarkerData[] = [];
  const actors: AnimatedSiteActor[] = [];
  const nightLights: THREE.PointLight[] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.36, metalness: 0.58 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.6 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#a8b0bc', roughness: 0.9 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4, metalness: 0.4 });
  const cyanMat = new THREE.MeshStandardMaterial({ color: '#06b6d4', roughness: 0.38, metalness: 0.4 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
  const navyHullMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.4 });
  const redHullMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.55 });
  const pondMat = new THREE.MeshStandardMaterial({ color: '#14b8a6', roughness: 0.18, metalness: 0.3 });

  // =========================================================
  // 1. STRATEGIC NODES & INDUSTRIAL PLANTS OF RÍO NEGRO
  // =========================================================
  for (const node of nodesData.features) {
    const [lon, lat] = node.geometry.coordinates;
    const { x, z } = getSiteWorldPosition(node.properties.id, lon, lat);
    const groundY = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(x, z));

    const site = new THREE.Group();
    site.position.set(x, groundY, z);
    site.name = `site-${node.properties.id}`;
    nodesGroup.add(site);

    const kind = node.properties.assetKind;
    let statusColor = '#22d3ee';

    if (kind === 'oilfield_battery') {
      statusColor = '#f59e0b';
      // PUESTO FLORES: Full Oil & Gas Treatment Plant + Separators + Gas Spheres + 4 Tanks + Flare + 4 Pumpjacks
      const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.32, 18), concreteMat);
      pad.position.y = 0.16;
      pad.receiveShadow = true;
      site.add(pad);

      // Control & compressor plant buildings
      const mainPlant = createIndustrialBuilding(7.2, 3.0, 4.0, '#1e3a8a');
      mainPlant.position.set(-6.5, 0.32, -4.2);
      site.add(mainPlant);

      const gasHall = createIndustrialBuilding(5.0, 2.4, 3.2, '#0e7490');
      gasHall.position.set(-7.5, 0.32, 2.6);
      site.add(gasHall);

      // 2 Horizontal Oil/Gas Separators
      const sep1 = createHorizontalSeparator('#f97316');
      sep1.position.set(-0.5, 0.32, -5.2);
      site.add(sep1);
      const sep2 = createHorizontalSeparator('#06b6d4');
      sep2.position.set(-0.5, 0.32, -2.6);
      site.add(sep2);

      // 4 Vertical Crude Storage Tanks
      [
        [4.8, -5.2],
        [7.6, -5.2],
        [4.8, -2.2],
        [7.6, -2.2],
      ].forEach(([tx, tz]) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 3.1, 18), steelMat);
        tank.position.set(tx, 1.85, tz);
        tank.castShadow = true;
        site.add(tank);
      });

      // 2 Spherical Gas/LPG Tanks
      const sphere1 = createGasSphere(1.25);
      sphere1.position.set(4.5, 0.32, 3.2);
      site.add(sphere1);
      const sphere2 = createGasSphere(1.25);
      sphere2.position.set(7.8, 0.32, 3.2);
      site.add(sphere2);

      // Elevated industrial pipe rack connecting separators -> tanks -> outgoing manifold
      const rackPipe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 13, 8), orangeMat);
      rackPipe1.rotation.z = Math.PI / 2;
      rackPipe1.position.set(1.5, 1.8, -0.4);
      site.add(rackPipe1);

      const rackPipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 12, 8), cyanMat);
      rackPipe2.rotation.z = Math.PI / 2;
      rackPipe2.position.set(1.5, 1.8, 0.4);
      site.add(rackPipe2);

      // 2 Treatment ponds
      [
        [-2.2, 5.6],
        [1.6, 5.6],
      ].forEach(([px, pz]) => {
        const pond = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 2.2), pondMat);
        pond.position.set(px, 0.34, pz);
        site.add(pond);
      });

      // Flare stack with flickering animated flame
      const flareTower = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.25, 9.2, 8), darkSteelMat);
      flareTower.position.set(10.2, 4.6, -6.5);
      flareTower.castShadow = true;
      site.add(flareTower);

      const flameMat = new THREE.MeshStandardMaterial({
        color: '#fb923c',
        emissive: new THREE.Color('#f97316'),
        emissiveIntensity: 2.4,
      });
      emissiveMaterials.push(flameMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 8), flameMat);
      flame.position.set(10.2, 9.8, -6.5);
      site.add(flame);

      const flareLight = new THREE.PointLight('#fb923c', 18, 32);
      flareLight.position.set(x + 10.2, groundY + 10, z - 6.5);
      nodesGroup.add(flareLight);
      nightLights.push(flareLight);

      actors.push({
        update: (t) => {
          const s = 0.85 + Math.sin(t * 14) * 0.22;
          flame.scale.set(s, 0.9 + Math.cos(t * 19) * 0.25, s);
        },
      });

      // 4 animated pumpjacks surrounding the battery pad (clearly outside roads!)
      [
        [-17, -11, 0.4],
        [17, -10, -0.5],
        [16, 11, 2.1],
        [-16, 11, 1.1],
      ].forEach(([px, pz, rot]) => {
        const pj = createPumpjack(actors);
        const py = getTerrainHeight(x + px, z + pz) - groundY;
        pj.position.set(px, py, pz);
        pj.rotation.y = rot;
        site.add(pj);
      });

      // Service trucks & 3 animated EPP NPCs
      const truck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.88, 0.9), yellowMat);
      truck.position.set(-2.5, 0.76, 2.0);
      truck.castShadow = true;
      site.add(truck);

      [
        [-3.5, 3.6, '#f97316', '#facc15', 1.4],
        [-0.2, 3.2, '#84cc16', '#ffffff', -1.2],
        [9.0, 1.2, '#f97316', '#facc15', 1.0],
      ].forEach(([nx, nz, vest, helm, walk], i) => {
        const npc = createEppNpc(vest as string, helm as string);
        npc.position.set(nx as number, 0.32, nz as number);
        site.add(npc);
        actors.push({
          update: (t) => {
            const p = Math.sin(t * 0.8 + i * 2);
            npc.position.x = (nx as number) + p * (walk as number);
            npc.position.y = 0.32 + Math.abs(Math.sin(t * 5 + i)) * 0.07;
          },
        });
      });
    } else if (kind === 'pumping_station') {
      statusColor = '#f97316';
      // ESTACIÓN CHELFORÓ: VMOS Crude Pumping Plant + Gas Compressor Plant + Dual Manifolds + Surge Tanks
      const pad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.32, 16), concreteMat);
      pad.position.y = 0.16;
      pad.receiveShadow = true;
      site.add(pad);

      // Crude Pumping Hall (VMOS orange roof)
      const pumpHall = createIndustrialBuilding(7.5, 3.2, 4.2, '#c2410c');
      pumpHall.position.set(-5.2, 0.32, -3.5);
      site.add(pumpHall);

      // Gas Compressor Plant Hall (San Matías cyan roof)
      const compHall = createIndustrialBuilding(6.5, 2.8, 3.6, '#0e7490');
      compHall.position.set(-5.2, 0.32, 3.2);
      site.add(compHall);

      // 2 Surge Tanks (Oil) + 1 Gas Scrubber Sphere
      [
        [5.5, -3.6],
        [5.5, 0.6],
      ].forEach(([tx, tz]) => {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 3.2, 20), steelMat);
        tank.position.set(tx, 1.9, tz);
        tank.castShadow = true;
        site.add(tank);
      });

      const scrubber = createGasSphere(1.25);
      scrubber.position.set(5.5, 0.32, 4.8);
      site.add(scrubber);

      // Prominent parallel Oil (orange) & Gas (cyan) collector manifolds entering/exiting the station
      const maniOil = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 16, 10), orangeMat);
      maniOil.rotation.z = Math.PI / 2;
      maniOil.position.set(0.5, 1.25, -0.8);
      maniOil.castShadow = true;
      site.add(maniOil);

      const maniGas = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 16, 10), cyanMat);
      maniGas.rotation.z = Math.PI / 2;
      maniGas.position.set(0.5, 1.25, 0.6);
      maniGas.castShadow = true;
      site.add(maniGas);
    } else if (kind === 'tank_terminal') {
      statusColor = '#fb7185';
      // PUNTA COLORADA (VMOS): 6 Huge Crude Tanks + Pump House + Twin Subsea Pipes + SPM Buoys + VLCC Tanker
      const pad = new THREE.Mesh(new THREE.BoxGeometry(22, 0.35, 16), concreteMat);
      pad.position.y = 0.18;
      pad.receiveShadow = true;
      site.add(pad);

      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 3; c++) {
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 3.0, 22), steelMat);
          tank.position.set(-6.2 + c * 5.8, 1.85, -3.4 + r * 6.4);
          tank.castShadow = true;
          site.add(tank);

          const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 0.28, 22), orangeMat);
          rim.position.set(-6.2 + c * 5.8, 3.25, -3.4 + r * 6.4);
          site.add(rim);
        }
      }

      const pumpHouse = createIndustrialBuilding(4.4, 2.5, 3.2, '#c2410c');
      pumpHouse.position.set(8.6, 0.32, 0);
      site.add(pumpHouse);

      // Twin subsea export pipes extending east into Golfo San Matías
      [-1.4, 1.4].forEach((oz) => {
        const subseaPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 28, 8), orangeMat);
        subseaPipe.rotation.z = Math.PI / 2;
        subseaPipe.position.set(22, WATER_LEVEL - groundY + 0.35, oz);
        site.add(subseaPipe);
      });

      const buoy = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.9, 12), yellowMat);
      buoy.position.set(36, WATER_LEVEL - groundY + 0.45, 0);
      buoy.castShadow = true;
      site.add(buoy);

      // Floating VLCC Crude Oil Tanker Ship
      const tanker = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(15, 2.1, 4.0), navyHullMat);
      hull.position.y = 0.95;
      hull.castShadow = true;
      tanker.add(hull);
      const keel = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.65, 3.9), redHullMat);
      keel.position.y = 0.1;
      tanker.add(keel);
      const bridge = createIndustrialBuilding(2.5, 2.5, 3.2, '#ffffff');
      bridge.position.set(-5.2, 2.0, 0);
      tanker.add(bridge);
      const deckPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 9.5, 8), orangeMat);
      deckPipe.rotation.z = Math.PI / 2;
      deckPipe.position.set(1.2, 2.2, 0);
      tanker.add(deckPipe);

      tanker.position.set(44, WATER_LEVEL - groundY, 4.5);
      tanker.rotation.y = 0.25;
      site.add(tanker);
      actors.push({
        update: (t) => {
          tanker.position.y = WATER_LEVEL - groundY + Math.sin(t * 1.3) * 0.18;
          tanker.rotation.z = Math.sin(t * 1.1) * 0.025;
        },
      });
    } else if (kind === 'port_pier') {
      statusColor = '#22d3ee';
      // PUERTO SAE: Coastal yard + viaduct + deep-water berth + 2 gantry cranes + containers + cargo vessel
      const pad = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 10), concreteMat);
      pad.position.set(0, 0.15, -2.5);
      pad.receiveShadow = true;
      site.add(pad);

      const warehouse = createIndustrialBuilding(6.5, 2.6, 3.6, '#0369a1');
      warehouse.position.set(-3.5, 0.3, -3.5);
      site.add(warehouse);

      const viaduct = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 18), concreteMat);
      viaduct.position.set(0, WATER_LEVEL - groundY + 1.25, 11);
      viaduct.castShadow = true;
      site.add(viaduct);

      const pier = new THREE.Mesh(new THREE.BoxGeometry(16, 0.85, 3.8), concreteMat);
      pier.position.set(1, WATER_LEVEL - groundY + 1.25, 20);
      pier.castShadow = true;
      site.add(pier);

      [-3.8, 4.2].forEach((cx) => {
        const crane = new THREE.Group();
        crane.position.set(cx, WATER_LEVEL - groundY + 1.65, 20);
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 1.3), cyanMat);
        tower.position.y = 2.4;
        tower.castShadow = true;
        crane.add(tower);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 6.4), yellowMat);
        boom.position.set(0, 4.6, 1.2);
        boom.castShadow = true;
        crane.add(boom);
        site.add(crane);
      });

      const cColors = ['#f97316', '#0ea5e9', '#ef4444', '#10b981'];
      for (let i = 0; i < 6; i++) {
        const box = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.95, 0.95),
          new THREE.MeshStandardMaterial({ color: cColors[i % cColors.length], roughness: 0.6 })
        );
        box.position.set(2.2 + (i % 3) * 2.4, 0.78 + Math.floor(i / 3) * 0.95, -2.5);
        box.castShadow = true;
        site.add(box);
      }

      const ship = new THREE.Group();
      const sHull = new THREE.Mesh(new THREE.BoxGeometry(12.5, 1.8, 3.2), navyHullMat);
      sHull.position.y = 0.85;
      sHull.castShadow = true;
      ship.add(sHull);
      const sBridge = createIndustrialBuilding(2.1, 2.2, 2.5, '#f8fafc');
      sBridge.position.set(-4.3, 1.75, 0);
      ship.add(sBridge);
      ship.position.set(1.5, WATER_LEVEL - groundY, 24.5);
      site.add(ship);
      actors.push({
        update: (t) => {
          ship.position.y = WATER_LEVEL - groundY + Math.sin(t * 1.5 + 1) * 0.14;
        },
      });
    } else if (kind === 'lng_offshore') {
      statusColor = '#2dd4bf';
      // SESA LNG (FUERTE ARGENTINO): Coastal Gas Conditioning Plant + Subsea Line + 2 Offshore FLNG Ships
      const pad = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 11), concreteMat);
      pad.position.set(-2, 0.15, 0);
      pad.receiveShadow = true;
      site.add(pad);

      const coastPlant = createIndustrialBuilding(6.0, 2.6, 3.8, '#0f766e');
      coastPlant.position.set(-3.5, 0.3, -1.8);
      site.add(coastPlant);

      const sepGas = createHorizontalSeparator('#06b6d4');
      sepGas.position.set(-2.5, 0.3, 2.8);
      site.add(sepGas);

      const gasLine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 32, 8), cyanMat);
      gasLine.rotation.z = Math.PI / 2;
      gasLine.position.set(16, WATER_LEVEL - groundY + 0.35, 0);
      site.add(gasLine);

      [
        [32, -4.5, 0.15],
        [40, 5.5, -0.12],
      ].forEach(([fx, fz, rot], fIdx) => {
        const flng = new THREE.Group();
        const hull = new THREE.Mesh(new THREE.BoxGeometry(14.0, 1.95, 3.7), navyHullMat);
        hull.position.y = 0.9;
        hull.castShadow = true;
        flng.add(hull);

        [-4.0, -1.35, 1.35, 4.0].forEach((sx) => {
          const sphere = new THREE.Mesh(
            new THREE.SphereGeometry(1.15, 16, 14),
            new THREE.MeshStandardMaterial({ color: '#f0f9ff', roughness: 0.25, metalness: 0.25 })
          );
          sphere.position.set(sx, 2.3, 0);
          sphere.castShadow = true;
          flng.add(sphere);
        });

        flng.position.set(fx, WATER_LEVEL - groundY, fz);
        flng.rotation.y = rot;
        site.add(flng);

        actors.push({
          update: (t) => {
            flng.position.y = WATER_LEVEL - groundY + Math.sin(t * 1.2 + fIdx * 2) * 0.16;
          },
        });
      });
    } else if (kind === 'industrial_hub') {
      statusColor = '#38bdf8';
      const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 13), concreteMat);
      pad.position.y = 0.15;
      pad.receiveShadow = true;
      site.add(pad);

      const b1 = createIndustrialBuilding(7.2, 2.8, 3.8, '#0284c7');
      b1.position.set(-4.2, 0.3, -2.5);
      site.add(b1);
      const b2 = createIndustrialBuilding(6.0, 2.4, 3.2, '#1e3a8a');
      b2.position.set(4.0, 0.3, 2.2);
      site.add(b2);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.4, 9, 6), darkSteelMat);
      tower.position.set(6.8, 4.5, -4.0);
      tower.castShadow = true;
      site.add(tower);
    } else {
      statusColor = '#a78bfa';
      // VIEDMA: Full Provincial Capital City on the south bank of the Río Negro river!
      // Urban base block + streets + Plaza San Martín + Costanera park + Casa de Gobierno / EDHIPSA + 28 city buildings + Bridge
      const cityBase = new THREE.Mesh(
        new THREE.BoxGeometry(36, 0.35, 24),
        new THREE.MeshStandardMaterial({ color: '#8f98a6', roughness: 0.92 })
      );
      cityBase.position.y = 0.18;
      cityBase.receiveShadow = true;
      site.add(cityBase);

      // Urban street avenues (clean dark grid across Viedma)
      const avenueMat = new THREE.MeshStandardMaterial({ color: '#2f3742', roughness: 0.9 });
      [-6, 0, 6].forEach((az) => {
        const avX = new THREE.Mesh(new THREE.BoxGeometry(35.5, 0.08, 1.3), avenueMat);
        avX.position.set(0, 0.38, az);
        site.add(avX);
      });
      [-12, -4, 4, 12].forEach((ax) => {
        const avZ = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 23.5), avenueMat);
        avZ.position.set(ax, 0.38, 0);
        site.add(avZ);
      });

      // Green Plaza San Martín central square + riverside Costanera park strip
      const parkMat = new THREE.MeshStandardMaterial({ color: '#45873e', roughness: 0.92 });
      const plaza = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 4.4), parkMat);
      plaza.position.set(0, 0.4, -3.0);
      site.add(plaza);

      const costanera = new THREE.Mesh(new THREE.BoxGeometry(36, 0.14, 2.8), parkMat);
      costanera.position.set(0, 0.4, -10.8);
      site.add(costanera);

      // Park trees along Costanera & Plaza
      const treeGeo = new THREE.ConeGeometry(0.65, 2.2, 6);
      const treeMat = new THREE.MeshStandardMaterial({ color: '#336b2e', roughness: 0.9 });
      [-14, -9, -4, 1, 6, 11, 15].forEach((tx) => {
        const tMesh = new THREE.Mesh(treeGeo, treeMat);
        tMesh.position.set(tx, 1.5, -10.8);
        tMesh.castShadow = true;
        site.add(tMesh);
      });

      // Landmark Casa de Gobierno / Sede Institucional EDHIPSA facing Plaza San Martín
      const hq = createIndustrialBuilding(6.2, 4.4, 3.6, '#4338ca');
      hq.position.set(0, 0.35, 2.8);
      site.add(hq);

      // Cathedral / Civic Clock Tower beside the plaza
      const civicTower = createIndustrialBuilding(2.4, 6.2, 2.4, '#0284c7');
      civicTower.position.set(-7.6, 0.35, -3.0);
      site.add(civicTower);

      // 24 varied city blocks (mid-rise residential towers, commercial buildings & neighborhoods)
      const roofPalette = ['#334155', '#b45309', '#1e3a8a', '#475569', '#0369a1', '#9a3412'];
      const cityBlocks: [number, number, number, number, number][] = [
        [-15, -6.5, 3.4, 2.4, 2.8],
        [-15, -2.5, 3.2, 1.8, 2.6],
        [-15, 2.8, 3.6, 2.2, 3.0],
        [-15, 8.2, 3.8, 1.6, 3.2],
        [-8.2, -7.8, 4.2, 3.6, 2.4],
        [-8.2, 2.8, 4.4, 3.2, 3.0],
        [-8.2, 8.4, 4.2, 1.9, 3.0],
        [0, 8.5, 5.2, 2.5, 3.2],
        [8.0, -7.8, 4.4, 4.2, 2.6],
        [8.0, -3.0, 4.2, 2.8, 3.0],
        [8.0, 2.8, 4.6, 3.4, 3.2],
        [8.0, 8.4, 4.2, 1.8, 3.0],
        [15.2, -7.5, 3.4, 2.4, 2.6],
        [15.2, -3.0, 3.2, 2.0, 2.8],
        [15.2, 2.8, 3.6, 2.6, 3.0],
        [15.2, 8.4, 3.8, 1.6, 2.8],
      ];
      cityBlocks.forEach(([bx, bz, bw, bh, bd], idx) => {
        const bldg = createIndustrialBuilding(
          bw,
          bh,
          bd,
          roofPalette[idx % roofPalette.length]
        );
        bldg.position.set(bx, 0.35, bz);
        site.add(bldg);
      });

      // Puente Basilio Villarino crossing north over the Río Negro river toward Patagones!
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.45, 16),
        new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.6 })
      );
      bridgeDeck.position.set(-4, 2.2, -18.5);
      bridgeDeck.castShadow = true;
      site.add(bridgeDeck);
      [-1.2, 1.2].forEach((archX) => {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(4.5, 0.16, 6, 18, Math.PI),
          new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.5, roughness: 0.4 })
        );
        arch.rotation.y = Math.PI / 2;
        arch.position.set(-4 + archX, 2.3, -18.5);
        site.add(arch);
      });
    }

    const mastH = 13.5;
    const beamMat = createSiteMast(site, statusColor, mastH);
    emissiveMaterials.push(beamMat);

    const light = new THREE.PointLight(statusColor, 12, 28);
    light.position.set(x, groundY + 6.5, z);
    nodesGroup.add(light);
    nightLights.push(light);

    markers.push({
      id: node.properties.id,
      kind: 'node',
      label: node.properties.nombre,
      sublabel: node.properties.operativo ? 'Operativo' : 'En desarrollo',
      statusColor,
      worldPos: new THREE.Vector3(x, groundY + mastH + 1.2, z),
      focusPos: new THREE.Vector3(x, groundY, z),
      node,
    });
  }

  // =========================================================
  // 2. OFFER AREAS (3 CLEAN NON-OVERLAPPING BLOCKS + STEEL RIG + EPP NPCs)
  // =========================================================
  for (const area of areasData.features) {
    const [cLon, cLat] = area.properties.centroide;
    const { x, z } = getSiteWorldPosition(area.properties.id, cLon, cLat);
    const groundY = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(x, z));
    const statusStyle = getAreaStatusStyle(area.properties.estado);

    const areaGroup = new THREE.Group();
    areaGroup.name = `area-${area.properties.id}`;
    areasGroup.add(areaGroup);

    // Clean, well-proportioned 3D perimeter (30 x 22 units) so blocks never overlap roads or neighbors!
    const halfW = 15;
    const halfD = 11;
    const corners2D: [number, number][] = [
      [x - halfW, z - halfD],
      [x + halfW, z - halfD],
      [x + halfW, z + halfD],
      [x - halfW, z + halfD],
    ];
    const perimPts: THREE.Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners2D[i];
      const [bx, bz] = corners2D[(i + 1) % 4];
      for (let s = 0; s < 6; s++) {
        const t = s / 6;
        const px = ax + (bx - ax) * t;
        const pz = az + (bz - az) * t;
        perimPts.push(new THREE.Vector3(px, getTerrainHeight(px, pz) + 0.45, pz));
      }

      // Corner stake beacon
      const stakeY = getTerrainHeight(ax, az);
      const stake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.2, 2.6, 8),
        new THREE.MeshStandardMaterial({
          color: statusStyle.hex,
          emissive: new THREE.Color(statusStyle.hex),
          emissiveIntensity: 0.45,
        })
      );
      stake.position.set(ax, stakeY + 1.3, az);
      stake.castShadow = true;
      areaGroup.add(stake);
    }
    perimPts.push(perimPts[0].clone());
    const perimCurve = new THREE.CatmullRomCurve3(perimPts, true);
    const perimMat = new THREE.MeshStandardMaterial({
      color: statusStyle.hex,
      emissive: new THREE.Color(statusStyle.hex),
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    emissiveMaterials.push(perimMat);
    areaGroup.add(
      new THREE.Mesh(new THREE.TubeGeometry(perimCurve, 80, 0.22, 6, true), perimMat)
    );

    // Center exploratory / drilling pad inside the offer area
    const camp = new THREE.Group();
    camp.position.set(x, groundY, z);
    areaGroup.add(camp);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(17, 0.3, 13), concreteMat);
    pad.position.y = 0.15;
    pad.receiveShadow = true;
    camp.add(pad);

    // Authentic open-truss steel Drilling Rig ("Torre de Perforación")!
    const rig = createDrillingRig();
    rig.position.set(4.0, 0.3, -1.8);
    camp.add(rig);

    // For active production blocks (like Estancia Vieja), also render active pumpjacks & crude tanks!
    if (area.properties.estado === 'En producción') {
      [
        [9.5, -6.5, 0.4],
        [-10.5, 6.2, -0.6],
      ].forEach(([px, pz, rot]) => {
        const pj = createPumpjack(actors);
        const py = getTerrainHeight(x + px, z + pz) - groundY;
        pj.position.set(px, py, pz);
        pj.rotation.y = rot;
        camp.add(pj);
      });
      [
        [0.4, -3.6],
        [2.4, -3.6],
      ].forEach(([tx, tz]) => {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 2.4, 14), steelMat);
        t.position.set(tx, 1.5, tz);
        t.castShadow = true;
        camp.add(t);
      });
    }

    // Mud tanks / generator containers next to the rig
    const mudTank = createIndustrialBuilding(3.4, 1.5, 1.8, '#f97316');
    mudTank.position.set(4.0, 0.3, 3.2);
    camp.add(mudTank);

    // Modular camp office trailers
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      const trailer = createIndustrialBuilding(3.4, 1.5, 1.6, '#1e3a8a');
      trailer.position.set(-4.8, 0.3, -3.4 + tIdx * 2.6);
      camp.add(trailer);
    }

    // Pipe rack stack on pad
    for (let p = 0; p < 3; p++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.2, 8), steelMat);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(-0.2, 0.5, 3.6 + p * 0.48);
      pipe.castShadow = true;
      camp.add(pipe);
    }

    // 4 animated EPP NPCs near the camp for human scale
    [
      [-1.8, -1.5, '#f97316', '#facc15', 1.4],
      [-1.0, 1.8, '#84cc16', '#ffffff', -1.2],
      [1.2, 0.6, '#f97316', '#facc15', 1.0],
      [-2.4, 3.6, '#84cc16', '#ffffff', 0.8],
    ].forEach(([nx, nz, vest, helm, walk], i) => {
      const npc = createEppNpc(vest as string, helm as string);
      npc.position.set(nx as number, 0.3, nz as number);
      camp.add(npc);
      actors.push({
        update: (t) => {
          const phase = Math.sin(t * 0.85 + i * 1.9);
          npc.position.x = (nx as number) + phase * (walk as number);
          npc.position.y = 0.3 + Math.abs(Math.sin(t * 5.2 + i)) * 0.07;
        },
      });
    });

    const mastH = 14.5;
    const beamMat = createSiteMast(camp, statusStyle.hex, mastH);
    emissiveMaterials.push(beamMat);

    const light = new THREE.PointLight(statusStyle.hex, 14, 28);
    light.position.set(x, groundY + 6.5, z);
    areaGroup.add(light);
    nightLights.push(light);

    markers.push({
      id: area.properties.id,
      kind: 'area',
      label: area.properties.nombre,
      sublabel: area.properties.estado,
      statusColor: statusStyle.hex,
      worldPos: new THREE.Vector3(x, groundY + mastH + 1.2, z),
      focusPos: new THREE.Vector3(x, groundY, z),
      area,
    });

    // Peripheral Patagonian Guanacos grazing safely outside the pad
    for (let gIdx = 0; gIdx < 3; gIdx++) {
      const guanaco = createGuanaco();
      const angleBase = gIdx * 2.1 + 0.5;
      const distBase = 21 + gIdx * 4.5;
      wildlifeGroup.add(guanaco);
      actors.push({
        update: (t) => {
          const a = angleBase + t * 0.075;
          const gx = x + Math.cos(a) * distBase;
          const gz = z + Math.sin(a) * distBase;
          const gy = Math.max(WATER_LEVEL + 0.2, getTerrainHeight(gx, gz));
          guanaco.position.set(gx, gy, gz);
          guanaco.rotation.y = -a;
        },
      });
    }

    // Patagonian Condor soaring above each block
    wildlifeGroup.add(createCondor(actors, x, z, 24, 22, 0.3));
  }

  // Extra soaring condors over the open Patagonian meseta
  wildlifeGroup.add(createCondor(actors, -60, 40, 32, 24, 0.23));
  wildlifeGroup.add(createCondor(actors, 25, 35, 36, 22, 0.2));

  return {
    areasGroup,
    nodesGroup,
    wildlifeGroup,
    markers,
    actors,
    nightLights,
    emissiveMaterials,
  };
}
