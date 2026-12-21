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
 * Builds a beveled, tapered, truly curved 3D forged spoke using ExtrudeGeometry
 * with subdivided side rails so vertices sweep along a real concave bowl curve
 * (diving inward toward the center hub and leveling smoothly into the outer lip)
 * plus optional aero blade twist for turbine/star designs.
 */
function makeConcaveSpokeGeometry(
  baseWidth: number,
  tipWidth: number,
  length: number,
  depth: number,
  concavity = 0.095,
  bevelSize = 0.011,
  twistRad = 0,
): ExtrudeGeometry {
  const s = new Shape();
  const bw = baseWidth / 2;
  const tw = tipWidth / 2;
  const segs = 8;

  s.moveTo(-bw, 0);
  s.lineTo(bw, 0);
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const hw = bw + (tw - bw) * t;
    s.lineTo(hw, length * t);
  }
  for (let i = segs - 1; i >= 0; i--) {
    const t = i / segs;
    const hw = bw + (tw - bw) * t;
    s.lineTo(-hw, length * t);
  }
  s.closePath();

  const geo = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevelSize * 1.15,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 1,
    steps: 1,
  });
  geo.translate(0, 0, -depth / 2);

  // Bend every vertex along Z (concave forged dish) and optionally twist around Y.
  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      const vy = pos.getY(i);
      let vz = pos.getZ(i);
      const u = Math.max(0, Math.min(1, vy / Math.max(0.001, length)));

      // Smooth concave sweep: dives sharply toward hub bowl, levels into outer lip.
      const sweep = concavity * (1 - Math.pow(1 - u, 1.75));
      // Subtle forged crown stiffness along center of spoke.
      const crown = 0.008 * Math.sin(u * Math.PI);
      vz += sweep + crown;

      if (twistRad !== 0) {
        const a = twistRad * u;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const nx = vx * ca - vz * sa;
        const nz = vx * sa + vz * ca;
        vx = nx;
        vz = nz;
      }

      pos.setXYZ(i, vx, vy, vz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a thin CNC diamond-cut front highlight strip that hugs the exact same
 * concave curve as its parent spoke (tagged 'lip' so machined-black and
 * machined-bronze show authentic two-tone brushed silver faces).
 */
function makeDiamondFaceStrip(
  baseWidth: number,
  tipWidth: number,
  length: number,
  concavity: number,
  frontOffset: number,
  twistRad = 0,
): ExtrudeGeometry {
  const geo = makeConcaveSpokeGeometry(baseWidth, tipWidth, length, 0.008, concavity, 0.0025, twistRad);
  geo.translate(0, 0, frontOffset);
  return geo;
}

/**
 * Builds a squared low-profile performance tire via LatheGeometry revolved
 * around Z: flat tread crown, crisp angular sport shoulders, subtle sidewall
 * bulge, and integrated rim-protector bead lip hugging the stepped barrel.
 */
function makeSportTireGeometry(): LatheGeometry {
  const pts = [
    new Vector2(0.736, -0.175), // rear inner bead seat
    new Vector2(0.750, -0.205), // rear bead flange
    new Vector2(0.805, -0.226), // rear lower sidewall
    new Vector2(0.885, -0.242), // rear sidewall bulge
    new Vector2(0.946, -0.238), // rear shoulder turn
    new Vector2(0.972, -0.218), // rear angular sport shoulder
    new Vector2(0.980, -0.175), // rear tread outer edge
    new Vector2(0.983, -0.060), // tread crown rear
    new Vector2(0.983, 0.060),  // tread crown front
    new Vector2(0.980, 0.175),  // front tread outer edge
    new Vector2(0.972, 0.218),  // front angular sport shoulder
    new Vector2(0.946, 0.238),  // front shoulder turn
    new Vector2(0.885, 0.242),  // front sidewall bulge
    new Vector2(0.805, 0.226),  // front lower sidewall
    new Vector2(0.760, 0.210),  // rim-protector ridge peak
    new Vector2(0.750, 0.194),  // rim-protector step
    new Vector2(0.738, 0.170),  // front bead seat tuck
    new Vector2(0.730, 0.120),  // inner cavity front
    new Vector2(0.730, -0.120), // inner cavity rear
    new Vector2(0.736, -0.175), // close loop
  ];
  const geo = new LatheGeometry(pts, 72);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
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

  // --- Squared low-profile sport tire (LatheGeometry) ---
  const tireOuter = tag(new Mesh(makeSportTireGeometry()), 'tire');
  spinGroup.add(tireOuter);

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

  // --- Bespoke curved concave forged spokes per style ---
  if (style === 'sport') {
    const armGeo = makeConcaveSpokeGeometry(0.118, 0.08, 0.568, 0.056, 0.1, 0.014);
    const faceGeo = makeDiamondFaceStrip(0.064, 0.04, 0.545, 0.1, 0.036);
    for (let i = 0; i < 5; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 5) * Math.PI * 2;

      const arm = tag(new Mesh(armGeo), 'rim');
      arm.position.set(0, 0.12, 0.018);
      spoke.add(arm);

      const face = tag(new Mesh(faceGeo), 'lip');
      face.position.set(0, 0.132, 0.018);
      spoke.add(face);

      spinGroup.add(spoke);
    }
  } else if (style === 'mesh') {
    // 10-spoke split Y motorsport forged wheel with deep concave curve
    const mainGeo = makeConcaveSpokeGeometry(0.054, 0.038, 0.245, 0.052, 0.055, 0.009);
    const mainFace = makeDiamondFaceStrip(0.028, 0.02, 0.23, 0.055, 0.03);
    const forkGeo = makeConcaveSpokeGeometry(0.042, 0.031, 0.37, 0.046, 0.062, 0.008);
    const forkFace = makeDiamondFaceStrip(0.021, 0.015, 0.355, 0.062, 0.027);
    for (let i = 0; i < 5; i++) {
      const pair = new Group();
      pair.rotation.z = (i / 5) * Math.PI * 2;

      const stem = tag(new Mesh(mainGeo), 'rim');
      stem.position.set(0, 0.125, 0.006);
      pair.add(stem);

      const stemStrip = tag(new Mesh(mainFace), 'lip');
      stemStrip.position.set(0, 0.132, 0.006);
      pair.add(stemStrip);

      const leftFork = tag(new Mesh(forkGeo), 'rim');
      leftFork.position.set(-0.02, 0.335, 0.06);
      leftFork.rotation.z = 0.34;
      pair.add(leftFork);

      const leftStrip = tag(new Mesh(forkFace), 'lip');
      leftStrip.position.set(-0.02, 0.342, 0.06);
      leftStrip.rotation.z = 0.34;
      pair.add(leftStrip);

      const rightFork = tag(new Mesh(forkGeo), 'rim');
      rightFork.position.set(0.02, 0.335, 0.06);
      rightFork.rotation.z = -0.34;
      pair.add(rightFork);

      const rightStrip = tag(new Mesh(forkFace), 'lip');
      rightStrip.position.set(0.02, 0.342, 0.06);
      rightStrip.rotation.z = -0.34;
      pair.add(rightStrip);

      // Secondary inner bridge Y-bar
      const leftBridge = tag(new Mesh(forkGeo), 'lip');
      leftBridge.scale.set(0.74, 0.94, 0.7);
      leftBridge.position.set(-0.145, 0.335, 0.052);
      leftBridge.rotation.z = 0.62;
      pair.add(leftBridge);

      const rightBridge = tag(new Mesh(forkGeo), 'lip');
      rightBridge.scale.set(0.74, 0.94, 0.7);
      rightBridge.position.set(0.145, 0.335, 0.052);
      rightBridge.rotation.z = -0.62;
      pair.add(rightBridge);

      spinGroup.add(pair);
    }
  } else if (style === 'concave') {
    // Deep-dish 6-spoke forged JDM wheel with aggressive curved sweep + lip bolts
    const bladeGeo = makeConcaveSpokeGeometry(0.142, 0.106, 0.568, 0.066, 0.145, 0.014);
    const bladeFace = makeDiamondFaceStrip(0.092, 0.068, 0.54, 0.145, 0.041);
    for (let i = 0; i < 6; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 6) * Math.PI * 2;
      const blade = tag(new Mesh(bladeGeo), 'rim');
      blade.position.set(0, 0.12, -0.022);
      spoke.add(blade);

      const strip = tag(new Mesh(bladeFace), 'lip');
      strip.position.set(0, 0.132, -0.022);
      spoke.add(strip);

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
    // 12 directional twisted aero turbine blades
    const vaneGeo = makeConcaveSpokeGeometry(0.072, 0.044, 0.565, 0.038, 0.088, 0.009, 0.24);
    const vaneFace = makeDiamondFaceStrip(0.034, 0.02, 0.54, 0.088, 0.023, 0.24);
    for (let i = 0; i < 12; i++) {
      const vane = new Group();
      vane.rotation.z = (i / 12) * Math.PI * 2;
      const blade = tag(new Mesh(vaneGeo), 'rim');
      blade.position.set(0.055, 0.135, 0.032);
      blade.rotation.z = -0.32;
      vane.add(blade);

      const strip = tag(new Mesh(vaneFace), 'lip');
      strip.position.set(0.055, 0.145, 0.032);
      strip.rotation.z = -0.32;
      vane.add(strip);

      spinGroup.add(vane);
    }
    const aeroRing = tag(new Mesh(new TorusGeometry(0.47, 0.015, 10, 56)), 'darkHub');
    aeroRing.position.z = 0.11;
    spinGroup.add(aeroRing);
  } else if (style === 'classic') {
    // Retro BBS honeycomb lattice (16 curved beveled crisscrossing spokes + 24 lip bolts)
    const latticeGeo = makeConcaveSpokeGeometry(0.033, 0.026, 0.558, 0.038, 0.085, 0.006);
    for (let i = 0; i < 8; i++) {
      const cluster = new Group();
      cluster.rotation.z = (i / 8) * Math.PI * 2;

      const a = tag(new Mesh(latticeGeo), 'rim');
      a.position.set(-0.04, 0.135, 0.028);
      a.rotation.z = 0.36;
      cluster.add(a);

      const b = tag(new Mesh(latticeGeo), 'rim');
      b.position.set(0.04, 0.135, 0.028);
      b.rotation.z = -0.36;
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
    // 5 sculpted twisted concave star blades with recessed inner channels
    const mainBladeGeo = makeConcaveSpokeGeometry(0.148, 0.09, 0.568, 0.056, 0.118, 0.015, 0.14);
    const pocketGeo = makeConcaveSpokeGeometry(0.05, 0.026, 0.44, 0.02, 0.105, 0.005, 0.14);
    const finGeo = makeDiamondFaceStrip(0.032, 0.02, 0.51, 0.118, 0.036, 0.14);
    for (let i = 0; i < 5; i++) {
      const bladeGroup = new Group();
      bladeGroup.rotation.z = (i / 5) * Math.PI * 2;

      const blade = tag(new Mesh(mainBladeGeo), 'rim');
      blade.position.set(0, 0.125, 0.004);
      blade.rotation.z = -0.08;
      bladeGroup.add(blade);

      const recess = tag(new Mesh(pocketGeo), 'darkHub');
      recess.position.set(0.006, 0.17, 0.042);
      recess.rotation.z = -0.08;
      bladeGroup.add(recess);

      const leftEdge = tag(new Mesh(finGeo), 'lip');
      leftEdge.position.set(-0.042, 0.152, 0.008);
      leftEdge.rotation.z = -0.12;
      bladeGroup.add(leftEdge);

      spinGroup.add(bladeGroup);
    }
    const accentRing = tag(new Mesh(new TorusGeometry(0.662, 0.012, 10, 64)), 'lip');
    accentRing.position.z = 0.148;
    spinGroup.add(accentRing);
  } else if (style === 'rally') {
    // 15 crisp WRC multi-spokes with subtle concave curve & center collar ring
    const spokeGeo = makeConcaveSpokeGeometry(0.036, 0.028, 0.568, 0.044, 0.068, 0.007);
    const spokeFace = makeDiamondFaceStrip(0.018, 0.014, 0.54, 0.068, 0.026);
    for (let i = 0; i < 15; i++) {
      const spoke = new Group();
      spoke.rotation.z = (i / 15) * Math.PI * 2;
      const bar = tag(new Mesh(spokeGeo), 'rim');
      bar.position.set(0, 0.125, 0.044);
      spoke.add(bar);

      const strip = tag(new Mesh(spokeFace), 'lip');
      strip.position.set(0, 0.135, 0.044);
      spoke.add(strip);

      spinGroup.add(spoke);
    }
    const collar = tag(new Mesh(new TorusGeometry(0.245, 0.018, 12, 48)), 'lip');
    collar.position.z = 0.072;
    spinGroup.add(collar);
  } else if (style === 'beadlock') {
    // 8 rugged armored concave spokes + heavy outer beadlock ring with 16 hex bolts
    const armGeo = makeConcaveSpokeGeometry(0.114, 0.094, 0.535, 0.074, 0.098, 0.013);
    const ribGeo = makeConcaveSpokeGeometry(0.034, 0.028, 0.42, 0.026, 0.085, 0.005);
    const faceGeo = makeDiamondFaceStrip(0.076, 0.06, 0.495, 0.098, 0.042);
    for (let i = 0; i < 8; i++) {
      const armGroup = new Group();
      armGroup.rotation.z = (i / 8) * Math.PI * 2;
      const arm = tag(new Mesh(armGeo), 'rim');
      arm.position.set(0, 0.12, -0.004);
      armGroup.add(arm);

      const face = tag(new Mesh(faceGeo), 'lip');
      face.position.set(0, 0.132, -0.004);
      armGroup.add(face);

      const rib = tag(new Mesh(ribGeo), 'darkHub');
      rib.position.set(0, 0.165, 0.048);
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

    const ventGeo = makeConcaveSpokeGeometry(0.042, 0.026, 0.145, 0.022, 0, 0.004);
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
    // split — 5 bold asymmetric twin-blade curved forged supercar spokes
    const primaryGeo = makeConcaveSpokeGeometry(0.064, 0.046, 0.572, 0.056, 0.105, 0.011);
    const primaryFace = makeDiamondFaceStrip(0.036, 0.024, 0.548, 0.105, 0.034);
    const accentGeo = makeConcaveSpokeGeometry(0.042, 0.03, 0.572, 0.05, 0.105, 0.009);
    for (let i = 0; i < 5; i++) {
      const twin = new Group();
      twin.rotation.z = (i / 5) * Math.PI * 2;

      const b1 = tag(new Mesh(primaryGeo), 'rim');
      b1.position.set(-0.052, 0.12, 0.016);
      b1.rotation.z = 0.12;
      twin.add(b1);

      const f1 = tag(new Mesh(primaryFace), 'lip');
      f1.position.set(-0.052, 0.132, 0.016);
      f1.rotation.z = 0.12;
      twin.add(f1);

      const b2 = tag(new Mesh(accentGeo), 'lip');
      b2.position.set(0.056, 0.12, 0.014);
      b2.rotation.z = -0.14;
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
