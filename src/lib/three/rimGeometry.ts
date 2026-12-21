import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  Shape,
  TorusGeometry,
  Vector2,
  type Material,
} from 'three';
import type { RimStyle } from '@/lib/rims/catalog';

export type WheelMaterials = {
  rim: Material;
  lip: Material;
  tire: Material;
  rotor: Material;
  caliper: Material;
  darkHub: Material;
};

/**
 * Builds a beveled, tapered forged spoke using ExtrudeGeometry so studio lights
 * catch crisp chamfered highlights along every edge instead of flat box faces.
 */
function makeTaperedSpokeGeometry(
  baseWidth: number,
  tipWidth: number,
  length: number,
  depth: number,
  bevelSize = 0.011,
): ExtrudeGeometry {
  const s = new Shape();
  const bw = baseWidth / 2;
  const tw = tipWidth / 2;
  s.moveTo(-bw, 0);
  s.lineTo(bw, 0);
  s.lineTo(tw, length);
  s.lineTo(-tw, length);
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize * 1.15,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 1,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Builds a realistic multi-stepped forged wheel barrel & outer bead lip profile
 * revolved around Z via LatheGeometry (authentic cross-section at 3/4 angles).
 */
function makeSteppedBarrelGeometry(): LatheGeometry {
  const pts = [
    new Vector2(0.715, -0.21), // rear flange outer
    new Vector2(0.745, -0.195), // rear bead seat
    new Vector2(0.72, -0.16),
    new Vector2(0.675, -0.13), // inner barrel drop
    new Vector2(0.675, 0.04),
    new Vector2(0.70, 0.085), // stepped mid lip
    new Vector2(0.705, 0.13),
    new Vector2(0.728, 0.155), // outer machined step
    new Vector2(0.742, 0.175), // outer flange top
    new Vector2(0.718, 0.19), // outer lip rounded edge
    new Vector2(0.692, 0.175),
    new Vector2(0.68, 0.135), // spoke pocket shelf
    new Vector2(0.66, 0.05),
    new Vector2(0.66, -0.14),
    new Vector2(0.705, -0.195),
    new Vector2(0.715, -0.21),
  ];
  const geo = new LatheGeometry(pts, 64);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Sculpted curved 6-piston monoblock brake caliper extruded with rounded bevels.
 */
function makeCaliperGeometry(): ExtrudeGeometry {
  const s = new Shape();
  s.absarc(0, 0, 0.48, -0.52, 0.56, false);
  s.absarc(0, 0, 0.32, 0.54, -0.5, true);
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.0625);
  return geo;
}

/**
 * Builds a complete multi-part 3D forged wheel (low-profile tire, stepped Lathe
 * barrel & lip, drilled/slotted brake rotor, sculpted 6-piston caliper, dark
 * inner well backing, hub, lug nuts, valve stem, and beveled style-specific spokes).
 */
export function buildWheelAssembly(style: RimStyle, mats: WheelMaterials): Group {
  const root = new Group();
  root.name = `wheel-${style}`;

  const spinGroup = new Group();
  spinGroup.name = 'spin-group';
  root.add(spinGroup);

  const tag = (mesh: Mesh, part: keyof WheelMaterials) => {
    mesh.userData.part = part;
    mesh.material = mats[part];
    return mesh;
  };

  // --- Low-profile performance tire ---
  const tireOuter = tag(new Mesh(new TorusGeometry(0.84, 0.145, 28, 72)), 'tire');
  tireOuter.scale.set(1, 1, 1.9);
  spinGroup.add(tireOuter);

  // Inner tire sidewall band for solid silhouette at steep 3/4 angles
  const sidewall = tag(
    new Mesh(new CylinderGeometry(0.955, 0.955, 0.47, 72, 1, true)),
    'tire',
  );
  sidewall.rotation.x = Math.PI / 2;
  spinGroup.add(sidewall);

  // Subtle rim-protector rubber bead right where tire meets lip
  const beadRing = tag(new Mesh(new TorusGeometry(0.742, 0.024, 12, 64)), 'tire');
  beadRing.position.z = 0.17;
  spinGroup.add(beadRing);

  // --- Stepped forged outer lip & inner barrel (LatheGeometry) ---
  const barrel = tag(new Mesh(makeSteppedBarrelGeometry()), 'lip');
  spinGroup.add(barrel);

  // Inner machined accent ring behind spoke tips
  const rimFaceBezel = tag(new Mesh(new TorusGeometry(0.672, 0.024, 14, 64)), 'rim');
  rimFaceBezel.position.z = 0.118;
  spinGroup.add(rimFaceBezel);

  // Dark inner wheel-well backing disc (prevents background bleed at high yaw)
  const wellBack = tag(new Mesh(new CylinderGeometry(0.665, 0.665, 0.03, 40)), 'darkHub');
  wellBack.rotation.x = Math.PI / 2;
  wellBack.position.z = -0.15;
  spinGroup.add(wellBack);

  // --- Brake rotor (drilled/slotted texture applied via mats.rotor) ---
  const rotor = tag(new Mesh(new CylinderGeometry(0.495, 0.495, 0.036, 48)), 'rotor');
  rotor.rotation.x = Math.PI / 2;
  rotor.position.z = -0.072;
  spinGroup.add(rotor);

  // Rotor center hat bell with chamfered lip
  const rotorHat = tag(new Mesh(new CylinderGeometry(0.225, 0.265, 0.085, 32)), 'darkHub');
  rotorHat.rotation.x = Math.PI / 2;
  rotorHat.position.z = -0.042;
  spinGroup.add(rotorHat);

  // Machined aluminum valve stem on outer lip
  const valveStem = tag(new Mesh(new CylinderGeometry(0.011, 0.014, 0.068, 10)), 'lip');
  valveStem.position.set(0, -0.665, 0.142);
  valveStem.rotation.x = Math.PI / 9;
  spinGroup.add(valveStem);

  // --- Fixed sculpted 6-piston monoblock brake caliper (does NOT spin) ---
  const caliperGroup = new Group();
  caliperGroup.name = 'caliper-group';
  const caliperBody = tag(new Mesh(makeCaliperGeometry()), 'caliper');
  caliperBody.position.set(0, 0, -0.048);
  caliperBody.rotation.z = 0.22;
  caliperGroup.add(caliperBody);

  // Machined bridge pins on caliper face
  const pinGeo = new CylinderGeometry(0.014, 0.014, 0.16, 10);
  for (const ang of [-0.15, 0.2, 0.52]) {
    const pin = tag(new Mesh(pinGeo), 'lip');
    pin.rotation.x = Math.PI / 2;
    pin.position.set(Math.cos(ang) * 0.415, Math.sin(ang) * 0.415, -0.038);
    caliperGroup.add(pin);
  }
  root.add(caliperGroup);

  // --- Center hub, recess bowl & lug nuts ---
  const hubRadius = style === 'classic' ? 0.17 : 0.16;
  const hub = tag(new Mesh(new CylinderGeometry(hubRadius, hubRadius + 0.03, 0.15, 36)), 'rim');
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.025;
  spinGroup.add(hub);

  if (style === 'classic') {
    // Classic forged centerlock hex nut + outer collar
    const collar = tag(new Mesh(new TorusGeometry(0.11, 0.016, 12, 32)), 'lip');
    collar.position.z = 0.098;
    spinGroup.add(collar);
    const centerLock = tag(new Mesh(new CylinderGeometry(0.082, 0.092, 0.125, 6)), 'lip');
    centerLock.rotation.x = Math.PI / 2;
    centerLock.position.z = 0.095;
    spinGroup.add(centerLock);
  } else {
    const cap = tag(new Mesh(new CylinderGeometry(0.068, 0.072, 0.095, 28)), 'darkHub');
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.075;
    spinGroup.add(cap);

    const capTrim = tag(new Mesh(new TorusGeometry(0.068, 0.008, 10, 32)), 'lip');
    capTrim.position.z = 0.122;
    spinGroup.add(capTrim);

    // 5 recessed lug seats + machined hex lug nuts
    const lugGeo = new CylinderGeometry(0.021, 0.021, 0.064, 6);
    const seatGeo = new CylinderGeometry(0.032, 0.032, 0.03, 12);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const seat = tag(new Mesh(seatGeo), 'darkHub');
      seat.rotation.x = Math.PI / 2;
      seat.position.set(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.075);
      spinGroup.add(seat);

      const lug = tag(new Mesh(lugGeo), 'lip');
      lug.rotation.x = Math.PI / 2;
      lug.position.set(Math.cos(a) * 0.118, Math.sin(a) * 0.118, 0.092);
      spinGroup.add(lug);
    }
  }

  // --- Bespoke beveled & concave forged spokes per style ---
  if (style === 'sport') {
    const armGeo = makeTaperedSpokeGeometry(0.115, 0.078, 0.565, 0.056, 0.014);
    const ridgeGeo = makeTaperedSpokeGeometry(0.034, 0.02, 0.48, 0.022, 0.006);
    for (let i = 0; i < 5; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 5) * Math.PI * 2;

      const arm = tag(new Mesh(armGeo), 'rim');
      arm.position.set(0, 0.12, 0.026);
      arm.rotation.x = 0.16; // Concave sweep out to outer lip
      spoke.add(arm);

      const ridge = tag(new Mesh(ridgeGeo), 'lip');
      ridge.position.set(0, 0.15, 0.068);
      ridge.rotation.x = 0.16;
      spoke.add(ridge);

      spinGroup.add(spoke);
    }
  } else if (style === 'mesh') {
    // 10-spoke split Y motorsport forged wheel with deep concave curve
    const mainGeo = makeTaperedSpokeGeometry(0.052, 0.036, 0.25, 0.05, 0.009);
    const forkGeo = makeTaperedSpokeGeometry(0.04, 0.03, 0.36, 0.046, 0.008);
    for (let i = 0; i < 5; i++) {
      const pair = new Group();
      pair.rotation.z = (i / 5) * Math.PI * 2;

      const stem = tag(new Mesh(mainGeo), 'rim');
      stem.position.set(0, 0.13, 0.018);
      stem.rotation.x = 0.18;
      pair.add(stem);

      const leftFork = tag(new Mesh(forkGeo), 'rim');
      leftFork.position.set(-0.022, 0.34, 0.062);
      leftFork.rotation.z = 0.34;
      leftFork.rotation.x = 0.15;
      pair.add(leftFork);

      const rightFork = tag(new Mesh(forkGeo), 'rim');
      rightFork.position.set(0.022, 0.34, 0.062);
      rightFork.rotation.z = -0.34;
      rightFork.rotation.x = 0.15;
      pair.add(rightFork);

      // Secondary inner bridge Y-bar
      const leftBridge = tag(new Mesh(forkGeo), 'lip');
      leftBridge.scale.set(0.75, 0.96, 0.72);
      leftBridge.position.set(-0.145, 0.34, 0.055);
      leftBridge.rotation.z = 0.62;
      leftBridge.rotation.x = 0.12;
      pair.add(leftBridge);

      const rightBridge = tag(new Mesh(forkGeo), 'lip');
      rightBridge.scale.set(0.75, 0.96, 0.72);
      rightBridge.position.set(0.145, 0.34, 0.055);
      rightBridge.rotation.z = -0.62;
      rightBridge.rotation.x = 0.12;
      pair.add(rightBridge);

      spinGroup.add(pair);
    }
  } else if (style === 'concave') {
    // Deep-dish 6-spoke forged JDM wheel + perimeter machined bolts
    const bladeGeo = makeTaperedSpokeGeometry(0.14, 0.105, 0.56, 0.066, 0.014);
    for (let i = 0; i < 6; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 6) * Math.PI * 2;
      const blade = tag(new Mesh(bladeGeo), 'rim');
      blade.position.set(0, 0.12, -0.005);
      blade.rotation.x = 0.24; // Aggressive concave profile
      spoke.add(blade);
      spinGroup.add(spoke);
    }
    const boltGeo = new CylinderGeometry(0.013, 0.013, 0.032, 8);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const bolt = tag(new Mesh(boltGeo), 'lip');
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(Math.cos(a) * 0.658, Math.sin(a) * 0.658, 0.155);
      spinGroup.add(bolt);
    }
  } else if (style === 'turbine') {
    // 12 directional sculpted aero turbine blades
    const vaneGeo = makeTaperedSpokeGeometry(0.072, 0.044, 0.56, 0.038, 0.009);
    for (let i = 0; i < 12; i++) {
      const vane = new Group();
      vane.rotation.z = (i / 12) * Math.PI * 2;
      const blade = tag(new Mesh(vaneGeo), 'rim');
      blade.position.set(0.06, 0.14, 0.045);
      blade.rotation.z = -0.34;
      blade.rotation.y = 0.22;
      blade.rotation.x = 0.14;
      vane.add(blade);
      spinGroup.add(vane);
    }
    const aeroRing = tag(new Mesh(new TorusGeometry(0.47, 0.015, 10, 56)), 'darkHub');
    aeroRing.position.z = 0.1;
    spinGroup.add(aeroRing);
  } else if (style === 'classic') {
    // Retro BBS honeycomb lattice (16 beveled crisscrossing spokes + 24 lip bolts)
    const latticeGeo = makeTaperedSpokeGeometry(0.032, 0.026, 0.555, 0.038, 0.006);
    for (let i = 0; i < 8; i++) {
      const cluster = new Group();
      cluster.rotation.z = (i / 8) * Math.PI * 2;

      const a = tag(new Mesh(latticeGeo), 'rim');
      a.position.set(-0.04, 0.135, 0.025);
      a.rotation.z = 0.36;
      a.rotation.x = 0.14;
      cluster.add(a);

      const b = tag(new Mesh(latticeGeo), 'rim');
      b.position.set(0.04, 0.135, 0.025);
      b.rotation.z = -0.36;
      b.rotation.x = 0.14;
      cluster.add(b);
      spinGroup.add(cluster);
    }
    const meshBoltGeo = new CylinderGeometry(0.011, 0.011, 0.026, 6);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const bolt = tag(new Mesh(meshBoltGeo), 'lip');
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(Math.cos(a) * 0.652, Math.sin(a) * 0.652, 0.155);
      spinGroup.add(bolt);
    }
  } else if (style === 'star') {
    // 5 sculpted twisted star blades with recessed inner channels
    const mainBladeGeo = makeTaperedSpokeGeometry(0.145, 0.088, 0.565, 0.056, 0.015);
    const pocketGeo = makeTaperedSpokeGeometry(0.05, 0.026, 0.44, 0.022, 0.005);
    const finGeo = makeTaperedSpokeGeometry(0.028, 0.018, 0.48, 0.026, 0.005);
    for (let i = 0; i < 5; i++) {
      const bladeGroup = new Group();
      bladeGroup.rotation.z = (i / 5) * Math.PI * 2;

      const blade = tag(new Mesh(mainBladeGeo), 'rim');
      blade.position.set(0, 0.125, 0.015);
      blade.rotation.x = 0.2;
      blade.rotation.z = -0.09;
      bladeGroup.add(blade);

      const recess = tag(new Mesh(pocketGeo), 'darkHub');
      recess.position.set(0.006, 0.175, 0.058);
      recess.rotation.x = 0.2;
      recess.rotation.z = -0.09;
      bladeGroup.add(recess);

      const leftEdge = tag(new Mesh(finGeo), 'lip');
      leftEdge.position.set(-0.04, 0.16, 0.06);
      leftEdge.rotation.x = 0.2;
      leftEdge.rotation.z = -0.14;
      bladeGroup.add(leftEdge);

      spinGroup.add(bladeGroup);
    }
    const accentRing = tag(new Mesh(new TorusGeometry(0.662, 0.012, 10, 64)), 'lip');
    accentRing.position.z = 0.148;
    spinGroup.add(accentRing);
  } else if (style === 'rally') {
    // 15 crisp WRC multi-spokes with machined center collar ring
    const spokeGeo = makeTaperedSpokeGeometry(0.036, 0.028, 0.565, 0.044, 0.007);
    for (let i = 0; i < 15; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 15) * Math.PI * 2;
      const bar = tag(new Mesh(spokeGeo), 'rim');
      bar.position.set(0, 0.125, 0.04);
      bar.rotation.x = 0.1;
      spoke.add(bar);
      spinGroup.add(spoke);
    }
    const collar = tag(new Mesh(new TorusGeometry(0.245, 0.018, 12, 48)), 'lip');
    collar.position.z = 0.072;
    spinGroup.add(collar);
  } else if (style === 'beadlock') {
    // 8 rugged armored spokes + heavy outer beadlock ring with 16 hex bolts
    const armGeo = makeTaperedSpokeGeometry(0.112, 0.092, 0.53, 0.074, 0.013);
    const ribGeo = makeTaperedSpokeGeometry(0.034, 0.028, 0.42, 0.028, 0.005);
    for (let i = 0; i < 8; i++) {
      const armGroup = new Group();
      armGroup.rotation.z = (i / 8) * Math.PI * 2;
      const arm = tag(new Mesh(armGeo), 'rim');
      arm.position.set(0, 0.12, -0.004);
      arm.rotation.x = 0.16;
      armGroup.add(arm);

      const rib = tag(new Mesh(ribGeo), 'darkHub');
      rib.position.set(0, 0.165, 0.048);
      rib.rotation.x = 0.16;
      armGroup.add(rib);

      spinGroup.add(armGroup);
    }
    const lockRing = tag(new Mesh(new TorusGeometry(0.662, 0.046, 12, 48)), 'lip');
    lockRing.position.z = 0.16;
    spinGroup.add(lockRing);

    const boltGeo = new CylinderGeometry(0.022, 0.022, 0.038, 6);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const bolt = tag(new Mesh(boltGeo), 'darkHub');
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(Math.cos(a) * 0.662, Math.sin(a) * 0.662, 0.194);
      spinGroup.add(bolt);
    }
  } else if (style === 'monodisc') {
    // Iconic DTM / turbofan aero solid disc with 16 radial cooling vents & perimeter rivets
    const disc = tag(new Mesh(new CylinderGeometry(0.665, 0.665, 0.048, 64)), 'rim');
    disc.rotation.x = Math.PI / 2;
    disc.position.z = 0.092;
    spinGroup.add(disc);

    const dishRing = tag(new Mesh(new TorusGeometry(0.56, 0.026, 12, 64)), 'lip');
    dishRing.position.z = 0.116;
    spinGroup.add(dishRing);

    const ventGeo = makeTaperedSpokeGeometry(0.042, 0.026, 0.145, 0.022, 0.004);
    for (let i = 0; i < 16; i++) {
      const ventGroup = new Group();
      ventGroup.rotation.z = (i / 16) * Math.PI * 2;
      const slot = tag(new Mesh(ventGeo), 'darkHub');
      slot.position.set(0, 0.455, 0.114);
      slot.rotation.z = -0.18;
      ventGroup.add(slot);
      spinGroup.add(ventGroup);
    }

    const finRing = tag(new Mesh(new TorusGeometry(0.28, 0.016, 12, 48)), 'lip');
    finRing.position.z = 0.118;
    spinGroup.add(finRing);

    const rivetGeo = new CylinderGeometry(0.012, 0.012, 0.028, 8);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rivet = tag(new Mesh(rivetGeo), 'lip');
      rivet.rotation.x = Math.PI / 2;
      rivet.position.set(Math.cos(a) * 0.628, Math.sin(a) * 0.628, 0.12);
      spinGroup.add(rivet);
    }
  } else {
    // split — 5 bold asymmetric twin-blade forged supercar spokes
    const primaryGeo = makeTaperedSpokeGeometry(0.062, 0.044, 0.575, 0.056, 0.011);
    const accentGeo = makeTaperedSpokeGeometry(0.042, 0.03, 0.575, 0.05, 0.009);
    for (let i = 0; i < 5; i++) {
      const twin = new Group();
      twin.rotation.z = (i / 5) * Math.PI * 2;

      const b1 = tag(new Mesh(primaryGeo), 'rim');
      b1.position.set(-0.052, 0.12, 0.03);
      b1.rotation.z = 0.12;
      b1.rotation.x = 0.16;
      twin.add(b1);

      const b2 = tag(new Mesh(accentGeo), 'lip');
      b2.position.set(0.056, 0.12, 0.028);
      b2.rotation.z = -0.14;
      b2.rotation.x = 0.16;
      twin.add(b2);
      spinGroup.add(twin);
    }
  }

  return root;
}

export function disposeWheelAssembly(group: Group) {
  const disposed = new Set<string>();
  group.traverse((obj) => {
    const mesh = obj as Mesh;
    if (mesh.isMesh && mesh.geometry && !disposed.has(mesh.geometry.uuid)) {
      disposed.add(mesh.geometry.uuid);
      mesh.geometry.dispose();
    }
  });
}
