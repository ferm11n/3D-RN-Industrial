import * as THREE from 'three';

export interface HelicopterRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  spotlight: THREE.SpotLight;
  spotTarget: THREE.Object3D;
  updateRotors: (dt: number) => void;
}

export interface Pickup4x4Rig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightLeft: THREE.SpotLight;
  headlightRight: THREE.SpotLight;
  headlightTarget: THREE.Object3D;
  headlightCones: THREE.Mesh[];
  dustPuffs: THREE.Mesh[];
}

export function createHelicopter(): HelicopterRig {
  const group = new THREE.Group();
  group.name = 'edhipsa-helicopter';

  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.3, metalness: 0.2 });
  const navyMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.35, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.1,
    metalness: 0.85,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4, metalness: 0.7 });
  const orangeTipMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.4 });

  // Fuselage main body (elongated rounded pod facing -Z forward)
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1.15, 18, 14), whiteMat);
  hull.scale.set(0.95, 0.92, 1.85);
  hull.position.set(0, 1.15, 0);
  hull.castShadow = true;
  group.add(hull);

  // Navy lower belly stripe (just like the reference helicopter!)
  const belly = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.8), navyMat);
  belly.position.set(0, 0.78, 0.1);
  belly.castShadow = true;
  group.add(belly);

  // Tinted cockpit canopy front
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.98, 14, 10), glassMat);
  canopy.scale.set(0.9, 0.72, 1.05);
  canopy.position.set(0, 1.25, -0.95);
  group.add(canopy);

  // Tail boom extending +Z backward
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.38, 3.6, 10), navyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.18, 2.8);
  tailBoom.castShadow = true;
  group.add(tailBoom);

  // Vertical tail fin
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.25, 0.7), navyMat);
  tailFin.position.set(0, 1.5, 4.55);
  tailFin.castShadow = true;
  group.add(tailFin);

  // Horizontal tail stabilizer
  const tailStab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.35), whiteMat);
  tailStab.position.set(0, 1.18, 4.15);
  group.add(tailStab);

  // Landing skids
  [-0.95, 0.95].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.1, -0.1);
    skid.castShadow = true;
    group.add(skid);

    [-0.75, 0.65].forEach((sz) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.75, 6), metalMat);
      strut.position.set(sx * 0.82, 0.45, sz);
      strut.rotation.z = sx > 0 ? 0.32 : -0.32;
      group.add(strut);
    });
  });

  // Navigation lights (red port, green starboard)
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#ef4444', emissiveIntensity: 2 })
  );
  navRed.position.set(-1.05, 1.0, 0);
  group.add(navRed);

  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 2 })
  );
  navGreen.position.set(1.05, 1.0, 0);
  group.add(navGreen);

  // Rotor mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.65, 8), metalMat);
  mast.position.set(0, 2.25, 0);
  group.add(mast);

  // Spinning Main Rotor (4 blades with orange tips + translucent motion blur disc)
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.55, 0);
  const bladeGeo = new THREE.BoxGeometry(0.24, 0.04, 6.4);
  const bladeMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4, metalness: 0.5 });

  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.castShadow = true;
    mainRotor.add(blade);

    [-3.05, 3.05].forEach((tipPos) => {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.045, 0.45), orangeTipMat);
      if (i === 0) {
        tip.position.set(0, 0, tipPos);
      } else {
        tip.rotation.y = Math.PI / 2;
        tip.position.set(tipPos, 0, 0);
      }
      mainRotor.add(tip);
    });
  }

  // Translucent spinning rotor blur disc (signature look from the reference screenshot!)
  const blurDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 3.25, 0.02, 32),
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      transparent: true,
      opacity: 0.18,
      roughness: 0.2,
      depthWrite: false,
    })
  );
  mainRotor.add(blurDisc);
  group.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.2, 1.55, 4.65);
  const tBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.14), bladeMat);
  const tBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 1.15), bladeMat);
  tailRotor.add(tBlade1, tBlade2);
  group.add(tailRotor);

  // Night Searchlight pointing down-forward
  const spotlight = new THREE.SpotLight('#fef08a', 0, 75, Math.PI / 5, 0.5, 1.2);
  spotlight.position.set(0, 0.7, -1.6);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -14, -20);
  group.add(spotlight, spotTarget);
  spotlight.target = spotTarget;

  return {
    group,
    mainRotor,
    tailRotor,
    spotlight,
    spotTarget,
    updateRotors: (dt) => {
      mainRotor.rotation.y += dt * 24;
      tailRotor.rotation.x += dt * 32;
    },
  };
}

export function createPickup4x4(): Pickup4x4Rig {
  const group = new THREE.Group();
  group.name = 'edhipsa-pickup-4x4';

  const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15, metalness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.92 });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#f59e0b',
    emissiveIntensity: 1.5,
  });

  // Main chassis facing -Z forward
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 4.1), bodyMat);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  group.add(chassis);

  // Side accent stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 3.9), new THREE.MeshStandardMaterial({ color: '#0284c7' }));
  stripe.position.set(0, 0.66, 0);
  group.add(stripe);

  // Cab
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.65, 1.7), glassMat);
  cab.position.set(0, 1.32, -0.25);
  cab.castShadow = true;
  group.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 1.6), bodyMat);
  cabRoof.position.set(0, 1.66, -0.25);
  group.add(cabRoof);

  // Safety rollbar & amber beacon
  const rollbar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.12), trimMat);
  rollbar.position.set(0, 1.35, 0.72);
  group.add(rollbar);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.18, 10), strobeMat);
  beacon.position.set(0, 1.78, -0.25);
  group.add(beacon);

  // 4 off-road wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  [
    [-0.92, 0.42, -1.25],
    [0.92, 0.42, -1.25],
    [-0.92, 0.42, 1.25],
    [0.92, 0.42, 1.25],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  });

  // Night headlights + volumetric light cones
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, 0.3, -18);
  group.add(headlightTarget);

  const headlightLeft = new THREE.SpotLight('#fef08a', 0, 42, Math.PI / 5, 0.5);
  headlightLeft.position.set(-0.6, 0.8, -2.05);
  headlightLeft.target = headlightTarget;
  group.add(headlightLeft);

  const headlightRight = new THREE.SpotLight('#fef08a', 0, 42, Math.PI / 5, 0.5);
  headlightRight.position.set(0.6, 0.8, -2.05);
  headlightRight.target = headlightTarget;
  group.add(headlightRight);

  const coneGeo = new THREE.ConeGeometry(2.1, 12, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  const coneMat = new THREE.MeshBasicMaterial({
    color: '#fef08a',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightCones: THREE.Mesh[] = [];
  [-0.58, 0.58].forEach((hx) => {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(hx, 0.72, -8.1);
    cone.visible = false;
    group.add(cone);
    headlightCones.push(cone);
  });

  // 4 subtle dust puffs trailing behind the rear wheels
  const dustPuffs: THREE.Mesh[] = [];
  const dustMat = new THREE.MeshStandardMaterial({
    color: '#d6bc98',
    transparent: true,
    opacity: 0.35,
    roughness: 1,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.45 + i * 0.25, 8, 8), dustMat);
    puff.position.set((i % 2 === 0 ? -0.55 : 0.55), 0.5 + i * 0.22, 2.5 + i * 1.15);
    puff.visible = false;
    group.add(puff);
    dustPuffs.push(puff);
  }

  return {
    group,
    wheels,
    headlightLeft,
    headlightRight,
    headlightTarget,
    headlightCones,
    dustPuffs,
  };
}
