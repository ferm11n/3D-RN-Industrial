import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type {
  AreaFeature,
  CameraTelemetry,
  LayerVisibility,
  NodeFeature,
  SelectedEntity,
} from '../types/gis';
import { nodesData } from '../data';
import { findNearestCity, haversineDistanceKm } from '../utils/geo';
import {
  getSiteWorldPosition,
  WATER_LEVEL,
  WORLD_DEPTH,
  WORLD_WIDTH,
  worldToLonLat,
} from '../world/layout';
import { buildPatagoniaTerrain, getTerrainHeight, getTerrainNormal } from '../world/terrain';
import { buildCorridors3D } from '../world/corridors3d';
import { buildSites3D, type SiteMarkerData } from '../world/sites3d';
import { createHelicopter, createPickup4x4 } from '../world/vehicles3d';

export type PlayMode = 'helicopter' | 'ground4x4' | 'aerial';

export interface WorldCanvasHandle {
  focusSite: (id: string, switchToGround?: boolean) => void;
  zoomBy: (delta: number) => void;
  resetRegionalView: () => void;
}

interface ProjectedLabel {
  id: string;
  label: string;
  sublabel: string;
  statusColor: string;
  kind: 'area' | 'node';
  x: number;
  y: number;
  visible: boolean;
  scale: number;
  isSelected: boolean;
  marker: SiteMarkerData;
}

interface ProjectedCorridorBadge {
  id: string;
  label: string;
  color: string;
  x: number;
  y: number;
}

interface WorldCanvasProps {
  playMode: PlayMode;
  isNight: boolean;
  layers: LayerVisibility;
  selectedEntity: SelectedEntity;
  visibleSiteIds: Set<string>;
  onSelectEntity: (entity: SelectedEntity) => void;
  onTelemetryUpdate: (telemetry: CameraTelemetry, speedKmh: number) => void;
  onProximityTelemetryChange: (node: NodeFeature | null, distanceKm: number) => void;
  worldHandleRef: React.MutableRefObject<WorldCanvasHandle | null>;
}

export const WorldCanvas: React.FC<WorldCanvasProps> = ({
  playMode,
  isNight,
  layers,
  selectedEntity,
  visibleSiteIds,
  onSelectEntity,
  onTelemetryUpdate,
  onProximityTelemetryChange,
  worldHandleRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [corridorBadges, setCorridorBadges] = useState<ProjectedCorridorBadge[]>([]);

  const playModeRef = useRef<PlayMode>(playMode);
  playModeRef.current = playMode;
  const isNightRef = useRef<boolean>(isNight);
  isNightRef.current = isNight;
  const layersRef = useRef<LayerVisibility>(layers);
  layersRef.current = layers;
  const selectedRef = useRef<SelectedEntity>(selectedEntity);
  selectedRef.current = selectedEntity;
  const visibleIdsRef = useRef<Set<string>>(visibleSiteIds);
  visibleIdsRef.current = visibleSiteIds;

  const onSelectRef = useRef(onSelectEntity);
  onSelectRef.current = onSelectEntity;
  const onTelemetryRef = useRef(onTelemetryUpdate);
  onTelemetryRef.current = onTelemetryUpdate;
  const onProximityRef = useRef(onProximityTelemetryChange);
  onProximityRef.current = onProximityTelemetryChange;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    // 2. Scene & Atmospheric Patagonian Sky
    const scene = new THREE.Scene();
    const daySkyColor = new THREE.Color('#95bce0');
    const nightSkyColor = new THREE.Color('#070d1c');
    scene.background = daySkyColor.clone();
    const fog = new THREE.FogExp2(daySkyColor.getHex(), 0.0017);
    scene.fog = fog;

    // Night Starfield
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 1000;
      starPos[i * 3 + 1] = 110 + Math.random() * 240;
      starPos[i * 3 + 2] = (Math.random() - 0.5) * 1000;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#e2e8f0',
      size: 1.5,
      transparent: true,
      opacity: 0,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // 3. Camera
    const camera = new THREE.PerspectiveCamera(
      48,
      container.clientWidth / container.clientHeight,
      0.5,
      1500
    );

    // 4. Lighting
    const hemiLight = new THREE.HemisphereLight('#d6e8fb', '#9b7b5c', 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff6e5', 1.85);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 380;
    const shadowBound = 125;
    sunLight.shadow.camera.left = -shadowBound;
    sunLight.shadow.camera.right = shadowBound;
    sunLight.shadow.camera.top = shadowBound;
    sunLight.shadow.camera.bottom = -shadowBound;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    scene.add(sunLight.target);

    // 5. Build 3D World
    const { terrainMesh, waterMesh, riverMesh, foliageGroup } = buildPatagoniaTerrain();
    scene.add(terrainMesh, waterMesh, riverMesh, foliageGroup);

    const corridors = buildCorridors3D();
    scene.add(corridors.ductos, corridors.rutas, corridors.electricidad);

    const sites = buildSites3D();
    scene.add(sites.areasGroup, sites.nodesGroup, sites.wildlifeGroup);

    const heli = createHelicopter();
    const pickup = createPickup4x4();
    scene.add(heli.group, pickup.group);

    // 6. Player Spawn: Open sunlit green Alto Valle overlooking the Río Negro river (south of RN 22)
    // and the northern oilfield triangle (Puesto Prado top, Puesto Flores left, Estancia Vieja right)!
    const spawnX = -152;
    const spawnZ = -26;
    const spawnGroundY = getTerrainHeight(spawnX, spawnZ);

    const sim = {
      heliPos: new THREE.Vector3(spawnX, spawnGroundY + 16.5, spawnZ),
      heliYaw: -0.68, // Looking NE toward the oilfield triangle, RN 22, Chelforó & Viedma
      heliSpeed: 0,
      heliPitch: 0,
      heliRoll: 0,

      carPos: new THREE.Vector3(-154, getTerrainHeight(-154, -84), -84),
      carYaw: 0,
      carSpeed: 0,

      camYawOffset: 0,
      camPitchOffset: 0.3,
      camDistance: 24,
      aerialTarget: new THREE.Vector3(-18, 6, -24),
      aerialYaw: 0.08,
      aerialPitch: 0.68,
      aerialDistance: 335,

      autoTarget: null as THREE.Vector3 | null,
      autoYaw: null as number | null,
    };

    worldHandleRef.current = {
      focusSite: (id: string, switchToGround?: boolean) => {
        const marker = sites.markers.find((m) => m.id === id);
        if (!marker) return;
        const fp = marker.focusPos;

        if (switchToGround || playModeRef.current === 'ground4x4') {
          const dropX = fp.x - 10;
          const dropZ = fp.z + 11;
          const groundY = Math.max(WATER_LEVEL + 0.3, getTerrainHeight(dropX, dropZ));
          sim.carPos.set(dropX, groundY, dropZ);
          sim.carYaw = Math.atan2(-(fp.x - dropX), -(fp.z - dropZ));
          sim.carSpeed = 0;
          sim.camYawOffset = 0;
          sim.camDistance = 16;
          sim.autoTarget = null;
        } else if (playModeRef.current === 'aerial') {
          sim.aerialTarget.copy(fp);
          sim.aerialDistance = 88;
          sim.aerialPitch = 0.62;
          sim.autoTarget = null;
        } else {
          const approachX = fp.x - 20;
          const approachZ = fp.z + 22;
          const approachY = Math.max(WATER_LEVEL + 9, getTerrainHeight(approachX, approachZ) + 12.5);
          sim.autoTarget = new THREE.Vector3(approachX, approachY, approachZ);
          sim.autoYaw = Math.atan2(-(fp.x - approachX), -(fp.z - approachZ));
          sim.camYawOffset = 0;
          sim.camDistance = 24;
        }
      },
      zoomBy: (delta: number) => {
        if (playModeRef.current === 'aerial') {
          sim.aerialDistance = Math.max(45, Math.min(480, sim.aerialDistance + delta * 35));
        } else {
          sim.camDistance = Math.max(10, Math.min(58, sim.camDistance + delta * 5));
        }
      },
      resetRegionalView: () => {
        sim.aerialTarget.set(-20, 6, -10);
        sim.aerialYaw = 0.1;
        sim.aerialPitch = 0.68;
        sim.aerialDistance = 325;
        sim.autoTarget = null;
      },
    };

    // 7. Controls
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'q', 'e', ' '].includes(k)) {
        sim.autoTarget = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };

    let dragging = false;
    let rightDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      rightDragging = e.button === 2 || e.shiftKey;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastMouseX;
      const dy = e.clientY - lastMouseY;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;

      if (playModeRef.current === 'aerial') {
        if (rightDragging) {
          const panScale = sim.aerialDistance * 0.0016;
          const cos = Math.cos(sim.aerialYaw);
          const sin = Math.sin(sim.aerialYaw);
          sim.aerialTarget.x -= (dx * cos + dy * sin) * panScale;
          sim.aerialTarget.z -= (-dx * sin + dy * cos) * panScale;
          sim.aerialTarget.x = Math.max(-WORLD_WIDTH * 0.42, Math.min(WORLD_WIDTH * 0.42, sim.aerialTarget.x));
          sim.aerialTarget.z = Math.max(-WORLD_DEPTH * 0.42, Math.min(WORLD_DEPTH * 0.42, sim.aerialTarget.z));
        } else {
          sim.aerialYaw -= dx * 0.005;
          sim.aerialPitch = Math.max(0.24, Math.min(1.38, sim.aerialPitch + dy * 0.005));
        }
      } else {
        sim.camYawOffset -= dx * 0.005;
        sim.camPitchOffset = Math.max(0.12, Math.min(1.05, sim.camPitchOffset + dy * 0.004));
      }
    };
    const onPointerUp = () => {
      dragging = false;
      rightDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = Math.sign(e.deltaY);
      if (playModeRef.current === 'aerial') {
        sim.aerialDistance = Math.max(45, Math.min(480, sim.aerialDistance + dir * 24));
      } else {
        sim.camDistance = Math.max(10, Math.min(60, sim.camDistance + dir * 3));
      }
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // 8. Main 60 FPS Game Loop
    let rafId = 0;
    let prevTime = performance.now();
    let elapsed = 0;
    let lastUiSync = 0;
    let nightBlend = isNightRef.current ? 1 : 0;

    const projVec = new THREE.Vector3();
    const camPosDesired = new THREE.Vector3();
    const camLookDesired = new THREE.Vector3();

    const clampWorldX = (x: number) => Math.max(-WORLD_WIDTH * 0.44, Math.min(WORLD_WIDTH * 0.44, x));
    const clampWorldZ = (z: number) => Math.max(-WORLD_DEPTH * 0.44, Math.min(WORLD_DEPTH * 0.44, z));

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;
      elapsed += dt;

      const ly = layersRef.current;
      sites.areasGroup.visible = ly.areas;
      sites.nodesGroup.visible = ly.nodos;
      corridors.ductos.visible = ly.ductos;
      corridors.rutas.visible = ly.rutas;
      corridors.electricidad.visible = ly.electricidad;

      // Day / Night transition
      const targetNight = isNightRef.current ? 1 : 0;
      nightBlend += (targetNight - nightBlend) * Math.min(1, dt * 3.5);

      const skyCol = daySkyColor.clone().lerp(nightSkyColor, nightBlend);
      scene.background = skyCol;
      fog.color.copy(skyCol);
      fog.density = 0.0016 + nightBlend * 0.0008;
      starMat.opacity = nightBlend * 0.9;

      sunLight.intensity = 1.85 * (1 - nightBlend) + 0.34 * nightBlend;
      sunLight.color.set('#fff6e5').lerp(new THREE.Color('#7da2d9'), nightBlend);
      hemiLight.intensity = 0.9 * (1 - nightBlend) + 0.28 * nightBlend;

      for (const mat of corridors.emissiveMaterials) {
        mat.emissiveIntensity = 0.25 + nightBlend * 0.95;
      }
      for (const mat of sites.emissiveMaterials) {
        mat.emissiveIntensity = 0.45 + nightBlend * 0.9;
      }
      for (const nl of sites.nightLights) {
        nl.intensity = nightBlend * 18;
      }

      waterMesh.position.y = WATER_LEVEL + Math.sin(elapsed * 1.4) * 0.07;

      // Animate pipeline flow pulses + industrial/wildlife actors
      corridors.updateFlow(elapsed);
      for (const actor of sites.actors) {
        actor.update(elapsed, dt);
      }

      const mode = playModeRef.current;
      heli.group.visible = mode === 'helicopter';
      pickup.group.visible = mode === 'ground4x4';

      const fwd = keys['w'] || keys['arrowup'];
      const back = keys['s'] || keys['arrowdown'];
      const left = keys['a'] || keys['arrowleft'];
      const right = keys['d'] || keys['arrowright'];
      const upKey = keys['e'] || keys[' '];
      const downKey = keys['q'] || keys['shift'];

      let playerX = sim.heliPos.x;
      let playerZ = sim.heliPos.z;
      let playerAltM = 120;
      let playerHeadingDeg = 0;
      let speedKmh = 0;

      if (mode === 'helicopter') {
        heli.updateRotors(dt);
        heli.spotlight.intensity = nightBlend * 42;

        if (sim.autoTarget) {
          const toTarget = sim.autoTarget.clone().sub(sim.heliPos);
          const dist = toTarget.length();
          if (dist < 0.9) {
            sim.heliPos.copy(sim.autoTarget);
            sim.autoTarget = null;
            sim.heliPitch *= 0.85;
            sim.heliRoll *= 0.85;
          } else {
            const step = Math.min(dist, Math.max(24, dist * 2.2) * dt);
            toTarget.normalize().multiplyScalar(step);
            sim.heliPos.add(toTarget);
            if (sim.autoYaw !== null) {
              let diff = sim.autoYaw - sim.heliYaw;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              sim.heliYaw += diff * Math.min(1, dt * 3.5);
            }
            sim.heliPitch = -0.14;
            speedKmh = Math.round((step / Math.max(dt, 0.001)) * 4.2);
          }
        } else {
          const maxHeliSpeed = 36;
          if (fwd) sim.heliSpeed = Math.min(maxHeliSpeed, sim.heliSpeed + 44 * dt);
          else if (back) sim.heliSpeed = Math.max(-18, sim.heliSpeed - 44 * dt);
          else sim.heliSpeed *= Math.pow(0.08, dt);

          const steer = (left ? 1 : 0) - (right ? 1 : 0);
          sim.heliYaw += steer * 1.55 * dt;

          const dirX = -Math.sin(sim.heliYaw);
          const dirZ = -Math.cos(sim.heliYaw);
          sim.heliPos.x = clampWorldX(sim.heliPos.x + dirX * sim.heliSpeed * dt);
          sim.heliPos.z = clampWorldZ(sim.heliPos.z + dirZ * sim.heliSpeed * dt);

          const climb = (upKey ? 1 : 0) - (downKey ? 1 : 0);
          sim.heliPos.y += climb * 18 * dt;

          const minFloor = Math.max(WATER_LEVEL + 4.5, getTerrainHeight(sim.heliPos.x, sim.heliPos.z) + 5.0);
          sim.heliPos.y = Math.max(minFloor, Math.min(95, sim.heliPos.y));

          const targetPitch = -(sim.heliSpeed / maxHeliSpeed) * 0.24;
          const targetRoll = steer * 0.26;
          sim.heliPitch += (targetPitch - sim.heliPitch) * Math.min(1, dt * 6);
          sim.heliRoll += (targetRoll - sim.heliRoll) * Math.min(1, dt * 6);
          speedKmh = Math.round(Math.abs(sim.heliSpeed) * 5.2);
        }

        const bob = Math.sin(elapsed * 2.8) * 0.2;
        heli.group.position.set(sim.heliPos.x, sim.heliPos.y + bob, sim.heliPos.z);
        heli.group.rotation.order = 'YXZ';
        heli.group.rotation.set(sim.heliPitch, sim.heliYaw, sim.heliRoll);

        sunLight.position.set(sim.heliPos.x + 60, sim.heliPos.y + 85, sim.heliPos.z + 45);
        sunLight.target.position.copy(sim.heliPos);

        const totalYaw = sim.heliYaw + sim.camYawOffset;
        const horizDist = Math.cos(sim.camPitchOffset) * sim.camDistance;
        const vertDist = Math.sin(sim.camPitchOffset) * sim.camDistance;
        camPosDesired.set(
          sim.heliPos.x + Math.sin(totalYaw) * horizDist,
          Math.max(
            getTerrainHeight(
              sim.heliPos.x + Math.sin(totalYaw) * horizDist,
              sim.heliPos.z + Math.cos(totalYaw) * horizDist
            ) + 3.0,
            sim.heliPos.y + vertDist + 2.5
          ),
          sim.heliPos.z + Math.cos(totalYaw) * horizDist
        );
        camLookDesired.set(
          sim.heliPos.x - Math.sin(sim.heliYaw) * 18,
          sim.heliPos.y - 1.8,
          sim.heliPos.z - Math.cos(sim.heliYaw) * 18
        );
        camera.position.lerp(camPosDesired, Math.min(1, dt * 6.5));
        camera.lookAt(camLookDesired);

        playerX = sim.heliPos.x;
        playerZ = sim.heliPos.z;
        playerAltM = Math.max(0, (sim.heliPos.y - WATER_LEVEL) * 16);
        playerHeadingDeg = ((-THREE.MathUtils.radToDeg(sim.heliYaw)) % 360 + 360) % 360;
      } else if (mode === 'ground4x4') {
        const maxCarSpeed = 20;
        if (fwd) sim.carSpeed = Math.min(maxCarSpeed, sim.carSpeed + 26 * dt);
        else if (back) sim.carSpeed = Math.max(-9, sim.carSpeed - 28 * dt);
        else sim.carSpeed *= Math.pow(0.03, dt);

        const steer = (left ? 1 : 0) - (right ? 1 : 0);
        if (steer !== 0) {
          const dirFactor = sim.carSpeed >= -0.2 ? 1 : -1;
          sim.carYaw += steer * 1.9 * dt * dirFactor;
        }

        const nextX = clampWorldX(sim.carPos.x - Math.sin(sim.carYaw) * sim.carSpeed * dt);
        const nextZ = clampWorldZ(sim.carPos.z - Math.cos(sim.carYaw) * sim.carSpeed * dt);
        const nextY = getTerrainHeight(nextX, nextZ);

        if (nextY >= WATER_LEVEL + 0.15) {
          sim.carPos.set(nextX, nextY, nextZ);
        } else {
          sim.carSpeed *= -0.25;
        }

        pickup.group.position.copy(sim.carPos);
        const normal = getTerrainNormal(sim.carPos.x, sim.carPos.z);
        const forwardVec = new THREE.Vector3(-Math.sin(sim.carYaw), 0, -Math.cos(sim.carYaw));
        const rightVec = new THREE.Vector3().crossVectors(forwardVec, normal).normalize();
        const alignedFwd = new THREE.Vector3().crossVectors(normal, rightVec).normalize();
        const basis = new THREE.Matrix4().makeBasis(rightVec, normal, alignedFwd.clone().negate());
        pickup.group.quaternion.setFromRotationMatrix(basis);

        for (const w of pickup.wheels) {
          w.rotation.x -= sim.carSpeed * dt * 2.2;
        }
        const moving = Math.abs(sim.carSpeed) > 1.8;
        pickup.dustPuffs.forEach((puff, idx) => {
          puff.visible = moving;
          if (moving) {
            const pulse = (elapsed * 4 + idx * 0.25) % 1;
            puff.scale.setScalar(0.6 + pulse * 1.2);
          }
        });

        const hlOn = nightBlend > 0.35;
        pickup.headlightLeft.intensity = nightBlend * 32;
        pickup.headlightRight.intensity = nightBlend * 32;
        for (const c of pickup.headlightCones) c.visible = hlOn;

        sunLight.position.set(sim.carPos.x + 52, sim.carPos.y + 72, sim.carPos.z + 38);
        sunLight.target.position.copy(sim.carPos);

        const totalYaw = sim.carYaw + sim.camYawOffset;
        const dist = Math.min(26, Math.max(10, sim.camDistance * 0.72));
        const horiz = Math.cos(sim.camPitchOffset) * dist;
        const vert = Math.sin(sim.camPitchOffset) * dist;
        camPosDesired.set(
          sim.carPos.x + Math.sin(totalYaw) * horiz,
          Math.max(
            getTerrainHeight(
              sim.carPos.x + Math.sin(totalYaw) * horiz,
              sim.carPos.z + Math.cos(totalYaw) * horiz
            ) + 2.2,
            sim.carPos.y + vert + 2.2
          ),
          sim.carPos.z + Math.cos(totalYaw) * horiz
        );
        camLookDesired.set(
          sim.carPos.x - Math.sin(sim.carYaw) * 8,
          sim.carPos.y + 1.6,
          sim.carPos.z - Math.cos(sim.carYaw) * 8
        );
        camera.position.lerp(camPosDesired, Math.min(1, dt * 8));
        camera.lookAt(camLookDesired);

        playerX = sim.carPos.x;
        playerZ = sim.carPos.z;
        playerAltM = Math.max(0, sim.carPos.y * 10);
        playerHeadingDeg = ((-THREE.MathUtils.radToDeg(sim.carYaw)) % 360 + 360) % 360;
        speedKmh = Math.round(Math.abs(sim.carSpeed) * 4.5);
      } else {
        const panSpeed = sim.aerialDistance * 0.55 * dt;
        const cos = Math.cos(sim.aerialYaw);
        const sin = Math.sin(sim.aerialYaw);
        if (fwd) {
          sim.aerialTarget.x -= sin * panSpeed;
          sim.aerialTarget.z -= cos * panSpeed;
        }
        if (back) {
          sim.aerialTarget.x += sin * panSpeed;
          sim.aerialTarget.z += cos * panSpeed;
        }
        if (left) {
          sim.aerialTarget.x -= cos * panSpeed;
          sim.aerialTarget.z += sin * panSpeed;
        }
        if (right) {
          sim.aerialTarget.x += cos * panSpeed;
          sim.aerialTarget.z -= sin * panSpeed;
        }
        sim.aerialTarget.x = clampWorldX(sim.aerialTarget.x);
        sim.aerialTarget.z = clampWorldZ(sim.aerialTarget.z);

        const horiz = Math.cos(sim.aerialPitch) * sim.aerialDistance;
        const vert = Math.sin(sim.aerialPitch) * sim.aerialDistance;
        camPosDesired.set(
          sim.aerialTarget.x + Math.sin(sim.aerialYaw) * horiz,
          Math.max(18, sim.aerialTarget.y + vert),
          sim.aerialTarget.z + Math.cos(sim.aerialYaw) * horiz
        );
        camera.position.lerp(camPosDesired, Math.min(1, dt * 6));
        camera.lookAt(sim.aerialTarget);

        sunLight.position.set(sim.aerialTarget.x + 90, 130, sim.aerialTarget.z + 65);
        sunLight.target.position.copy(sim.aerialTarget);

        playerX = sim.aerialTarget.x;
        playerZ = sim.aerialTarget.z;
        playerAltM = camera.position.y * 32;
        playerHeadingDeg = ((-THREE.MathUtils.radToDeg(sim.aerialYaw)) % 360 + 360) % 360;
      }

      renderer.render(scene, camera);

      // Throttled 2D floating mast labels & corridor badges sync (~25 Hz)
      if (now - lastUiSync > 38) {
        lastUiSync = now;
        const width = container.clientWidth;
        const height = container.clientHeight;
        const showLabels = layersRef.current.etiquetas;
        const visSet = visibleIdsRef.current;
        const sel = selectedRef.current;
        const selId =
          sel?.kind === 'area'
            ? sel.feature.properties.id
            : sel?.kind === 'node'
              ? sel.feature.properties.id
              : null;

        const nextLabels: ProjectedLabel[] = [];
        const nextBadges: ProjectedCorridorBadge[] = [];

        if (showLabels) {
          for (const m of sites.markers) {
            if (!visSet.has(m.id)) continue;
            if (m.kind === 'area' && !layersRef.current.areas) continue;
            if (m.kind === 'node' && !layersRef.current.nodos) continue;

            projVec.copy(m.worldPos).project(camera);
            const inFront = projVec.z >= -1 && projVec.z <= 1;
            const sx = (projVec.x * 0.5 + 0.5) * width;
            const sy = (-projVec.y * 0.5 + 0.5) * height;
            const onScreen = inFront && sx > -60 && sx < width + 60 && sy > 54 && sy < height - 64;
            const camDist = camera.position.distanceTo(m.worldPos);
            const scale = Math.max(0.76, Math.min(1.06, 130 / Math.max(camDist, 50)));

            nextLabels.push({
              id: m.id,
              label: m.label,
              sublabel: m.sublabel,
              statusColor: m.statusColor,
              kind: m.kind,
              x: sx,
              y: sy,
              visible: onScreen,
              scale,
              isSelected: selId === m.id,
              marker: m,
            });
          }

          // Project clean corridor badges (OLEODUCTO VMOS, GASODUCTO SAN MATÍAS, RN 22, RED 132 kV)
          for (const b of corridors.badges) {
            if (b.type === 'ducto' && !layersRef.current.ductos) continue;
            if (b.type === 'ruta' && !layersRef.current.rutas) continue;
            if (b.type === 'electricidad' && !layersRef.current.electricidad) continue;

            const camDist = camera.position.distanceTo(b.worldPos);
            if (camDist > 260) continue;

            projVec.copy(b.worldPos).project(camera);
            const inFront = projVec.z >= -1 && projVec.z <= 1;
            const sx = (projVec.x * 0.5 + 0.5) * width;
            const sy = (-projVec.y * 0.5 + 0.5) * height;
            if (inFront && sx > 40 && sx < width - 40 && sy > 60 && sy < height - 70) {
              nextBadges.push({
                id: b.id,
                label: b.label,
                color: b.color,
                x: sx,
                y: sy,
              });
            }
          }
        }
        setLabels(nextLabels);
        setCorridorBadges(nextBadges);

        const { lon, lat } = worldToLonLat(playerX, playerZ);
        const nearest = findNearestCity(lon, lat, nodesData.features);
        onTelemetryRef.current(
          {
            headingDeg: playerHeadingDeg,
            pitchDeg: -20,
            altitudeM: playerAltM,
            altitudeFt: playerAltM * 3.28084,
            cameraLon: lon,
            cameraLat: lat,
            cursorLon: null,
            cursorLat: null,
            nearestCity: nearest.name,
            nearestCityDistanceKm: nearest.distanceKm,
          },
          speedKmh
        );

        let proxNode: NodeFeature | null = null;
        let proxDistKm = Number.POSITIVE_INFINITY;
        for (const node of nodesData.features) {
          if (!node.properties.operativo || !node.properties.telemetry) continue;
          const [nLon, nLat] = node.geometry.coordinates;
          const { x: nx, z: nz } = getSiteWorldPosition(node.properties.id, nLon, nLat);
          const worldDist = Math.hypot(playerX - nx, playerZ - nz);
          if (worldDist < 42) {
            const realDist = haversineDistanceKm(lon, lat, nLon, nLat);
            if (realDist < proxDistKm) {
              proxDistKm = realDist;
              proxNode = node;
            }
          }
        }
        onProximityRef.current(proxNode, Number.isFinite(proxDistKm) ? proxDistKm : 0);
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      worldHandleRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [worldHandleRef]);

  const handleLabelClick = (item: ProjectedLabel) => {
    if (item.marker.kind === 'area' && item.marker.area) {
      onSelectRef.current({ kind: 'area', feature: item.marker.area as AreaFeature });
    } else if (item.marker.kind === 'node' && item.marker.node) {
      onSelectRef.current({ kind: 'node', feature: item.marker.node as NodeFeature });
    }
    worldHandleRef.current?.focusSite(item.id);
  };

  return (
    <div className="fixed inset-0 h-full w-full overflow-hidden bg-[#070d1c]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Subtle 3D Corridor Floating Tags (OLEODUCTO VMOS, GASODUCTO SAN MATÍAS, RN 22, RED 132 kV) */}
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {corridorBadges.map((b) => (
          <div
            key={b.id}
            style={{
              transform: `translate(-50%, -100%) translate3d(${b.x}px, ${b.y}px, 0)`,
            }}
            className="absolute left-0 top-0 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0c1224]/75 px-2.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-slate-100 backdrop-blur-sm"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: b.color }}
            />
            <span>{b.label}</span>
          </div>
        ))}

        {/* Clickable 3D Floating Site Mast Labels */}
        {labels.map(
          (item) =>
            item.visible && (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLabelClick(item)}
                style={{
                  transform: `translate(-50%, -100%) translate3d(${item.x}px, ${item.y}px, 0) scale(${
                    item.isSelected ? 1.12 : item.scale
                  })`,
                }}
                className={`pointer-events-auto absolute left-0 top-0 flex items-stretch overflow-hidden rounded-lg border text-left shadow-xl transition-colors duration-150 ${
                  item.isSelected
                    ? 'border-white/60 bg-[#151238]/95 ring-2 ring-cyan-400/50'
                    : 'border-white/15 bg-[#161736]/88 hover:border-white/45 hover:bg-[#1e1d4a]/95'
                }`}
              >
                <span
                  className="w-1.5 shrink-0"
                  style={{ backgroundColor: item.statusColor }}
                />
                <div className="px-2.5 py-1.5 leading-tight">
                  <div className="whitespace-nowrap text-xs font-bold tracking-tight text-white">
                    {item.label}
                  </div>
                  {item.isSelected && (
                    <div
                      className="mt-0.5 text-[10px] font-semibold"
                      style={{ color: item.statusColor }}
                    >
                      {item.sublabel}
                    </div>
                  )}
                </div>
              </button>
            )
        )}
      </div>
    </div>
  );
};
