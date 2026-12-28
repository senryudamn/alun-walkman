import * as THREE from 'three';
import type { CassetteSkin } from '../audio/cassetteSkins';

export interface CassetteAssembly {
  group: THREE.Group;
  leftReel: THREE.Group;
  rightReel: THREE.Group;
  leftTapePack: THREE.Mesh;
  rightTapePack: THREE.Mesh;
  frontLabelMat: THREE.MeshStandardMaterial;
  backLabelMat: THREE.MeshStandardMaterial;
  shellMat: THREE.MeshStandardMaterial;
  setProgress: (progress: number) => void;
  setRotationSpin: (deltaRad: number) => void;
  dispose: () => void;
}

function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.025
): THREE.ExtrudeGeometry {
  const w = width / 2 - radius;
  const h = height / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-w, -height / 2);
  shape.lineTo(w, -height / 2);
  shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -h);
  shape.lineTo(width / 2, h);
  shape.quadraticCurveTo(width / 2, height / 2, w, height / 2);
  shape.lineTo(-w, height / 2);
  shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, h);
  shape.lineTo(-width / 2, -h);
  shape.quadraticCurveTo(-width / 2, -height / 2, -w, -height / 2);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
  geom.translate(0, 0, -depth / 2);
  return geom;
}

function createSpoolWheel(
  wheelMat: THREE.Material,
  teethMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): THREE.Group {
  const reel = new THREE.Group();

  const hubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.09, 28);
  hubGeo.rotateX(Math.PI / 2);
  geometries.push(hubGeo);
  reel.add(new THREE.Mesh(hubGeo, wheelMat));

  const boreGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.11, 20);
  boreGeo.rotateX(Math.PI / 2);
  geometries.push(boreGeo);
  reel.add(new THREE.Mesh(boreGeo, teethMat));

  const toothGeo = new THREE.BoxGeometry(0.036, 0.075, 0.115);
  geometries.push(toothGeo);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i * Math.PI) / 3;
    const tooth = new THREE.Mesh(toothGeo, teethMat);
    tooth.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0);
    tooth.rotation.z = angle + Math.PI / 2;
    reel.add(tooth);
  }

  return reel;
}

export function buildCassetteAssembly(
  skin: CassetteSkin,
  frontTexture: THREE.Texture,
  backTexture: THREE.Texture
): CassetteAssembly {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(skin.shellBg),
    roughness: 0.42,
    metalness: 0.18,
  });
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0x0c0e12,
    roughness: 0.72,
    metalness: 0.08,
  });
  const metalScrewMat = new THREE.MeshStandardMaterial({
    color: 0x8e98a6,
    roughness: 0.28,
    metalness: 0.86,
  });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x10141a,
    transparent: true,
    opacity: 0.56,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.75,
  });
  const tapeMat = new THREE.MeshStandardMaterial({
    color: 0x45281c,
    roughness: 0.55,
    metalness: 0.15,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f1ede4'),
    roughness: 0.35,
    metalness: 0.1,
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0x181b21,
    roughness: 0.5,
    metalness: 0.15,
  });
  const frontLabelMat = new THREE.MeshStandardMaterial({
    map: frontTexture,
    transparent: true,
    alphaTest: 0.1,
    roughness: 0.48,
    metalness: 0.05,
  });
  const backLabelMat = new THREE.MeshStandardMaterial({
    map: backTexture,
    roughness: 0.52,
    metalness: 0.05,
  });

  materials.push(
    shellMat,
    seamMat,
    metalScrewMat,
    windowGlassMat,
    tapeMat,
    hubMat,
    teethMat,
    frontLabelMat,
    backLabelMat
  );

  // Two molded halves + sunken center seam (inspired by inspect-game-cartridges)
  const frontHalfGeo = createRoundedBoxGeometry(3.38, 2.12, 0.155, 0.11, 0.022);
  frontHalfGeo.translate(0, 0, 0.092);
  const rearHalfGeo = createRoundedBoxGeometry(3.38, 2.12, 0.155, 0.11, 0.022);
  rearHalfGeo.translate(0, 0, -0.092);
  const seamGeo = createRoundedBoxGeometry(3.41, 2.15, 0.042, 0.11, 0.005);
  geometries.push(frontHalfGeo, rearHalfGeo, seamGeo);

  group.add(new THREE.Mesh(frontHalfGeo, shellMat));
  group.add(new THREE.Mesh(rearHalfGeo, shellMat));
  group.add(new THREE.Mesh(seamGeo, seamMat));

  // Trapezoidal raised head-bridge lip along cassette foot (both sides for symmetry)
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-1.16, -1.07);
  bridgeShape.lineTo(1.16, -1.07);
  bridgeShape.lineTo(1.0, -0.56);
  bridgeShape.lineTo(-1.0, -0.56);
  bridgeShape.closePath();

  const bridgeGeo = new THREE.ExtrudeGeometry(bridgeShape, {
    depth: 0.41,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.014,
  });
  bridgeGeo.translate(0, 0, -0.205);
  geometries.push(bridgeGeo);
  group.add(new THREE.Mesh(bridgeGeo, shellMat));

  // Guide holes inside head bridge
  const pinHoleGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.45, 16);
  pinHoleGeo.rotateX(Math.PI / 2);
  geometries.push(pinHoleGeo);
  for (const x of [-0.72, -0.34, 0.34, 0.72]) {
    const hole = new THREE.Mesh(pinHoleGeo, seamMat);
    hole.position.set(x, -0.84, 0);
    group.add(hole);
  }

  // Front and Back recessed printed label panels with hairline gap around edges
  const labelGeo = new THREE.PlaneGeometry(2.86, 1.24);
  geometries.push(labelGeo);

  const frontLabel = new THREE.Mesh(labelGeo, frontLabelMat);
  frontLabel.position.set(0, 0.24, 0.194);
  group.add(frontLabel);

  const backLabel = new THREE.Mesh(labelGeo, backLabelMat);
  backLabel.position.set(0, 0.24, -0.194);
  backLabel.rotation.y = Math.PI;
  group.add(backLabel);

  // Dark inner spool well core behind the tape reels (sits back at z=0 so spools stay in front)
  const bayGeo = new THREE.BoxGeometry(1.94, 0.62, 0.04);
  geometries.push(bayGeo);
  const bayMesh = new THREE.Mesh(bayGeo, seamMat);
  bayMesh.position.set(0, 0.21, 0);
  group.add(bayMesh);

  // Translucent smoked-acrylic window shields with rounded corners matching cutout
  const windowGeo = createRoundedBoxGeometry(1.86, 0.56, 0.014, 0.06, 0.003);
  geometries.push(windowGeo);
  const frontWin = new THREE.Mesh(windowGeo, windowGlassMat);
  frontWin.position.set(0, 0.21, 0.203);
  group.add(frontWin);

  const backWin = new THREE.Mesh(windowGeo, windowGlassMat);
  backWin.position.set(0, 0.21, -0.203);
  group.add(backWin);

  // Tape pack cylinders + notched drive reels sitting proudly inside window cavity
  const packGeo = new THREE.CylinderGeometry(1, 1, 0.24, 32);
  packGeo.rotateX(Math.PI / 2);
  geometries.push(packGeo);

  const leftTapePack = new THREE.Mesh(packGeo, tapeMat);
  leftTapePack.position.set(-0.56, 0.21, 0);
  group.add(leftTapePack);

  const rightTapePack = new THREE.Mesh(packGeo, tapeMat);
  rightTapePack.position.set(0.56, 0.21, 0);
  group.add(rightTapePack);

  const leftReel = createSpoolWheel(hubMat, teethMat, geometries);
  leftReel.position.set(-0.56, 0.21, 0.145);
  group.add(leftReel);

  const rightReel = createSpoolWheel(hubMat, teethMat, geometries);
  rightReel.position.set(0.56, 0.21, 0.145);
  group.add(rightReel);

  const leftReelBack = createSpoolWheel(hubMat, teethMat, geometries);
  leftReelBack.position.set(-0.56, 0.21, -0.145);
  group.add(leftReelBack);

  const rightReelBack = createSpoolWheel(hubMat, teethMat, geometries);
  rightReelBack.position.set(0.56, 0.21, -0.145);
  group.add(rightReelBack);

  // Visible magnetic tape ribbon feeding along bottom rollers & bridge
  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x3b2217,
    roughness: 0.35,
    metalness: 0.32,
  });
  materials.push(ribbonMat);
  const ribbonGeo = new THREE.BoxGeometry(2.1, 0.14, 0.014);
  geometries.push(ribbonGeo);
  const bottomRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
  bottomRibbon.position.set(0, -1.045, 0);
  group.add(bottomRibbon);

  // Small white guide rollers inside lower left/right cassette corners
  const guideRollerGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.26, 16);
  guideRollerGeo.rotateX(Math.PI / 2);
  geometries.push(guideRollerGeo);
  const leftGuide = new THREE.Mesh(guideRollerGeo, hubMat);
  leftGuide.position.set(-1.32, -0.82, 0);
  const rightGuide = new THREE.Mesh(guideRollerGeo, hubMat);
  rightGuide.position.set(1.32, -0.82, 0);
  group.add(leftGuide, rightGuide);

  // Recessed Philips crosshead screws on front & rear shells
  const screwGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.4, 16);
  screwGeo.rotateX(Math.PI / 2);
  const slotBarGeo = new THREE.BoxGeometry(0.062, 0.014, 0.415);
  const slotCrossGeo = new THREE.BoxGeometry(0.014, 0.062, 0.415);
  geometries.push(screwGeo, slotBarGeo, slotCrossGeo);
  const screwCoords: Array<[number, number]> = [
    [-1.52, 0.89],
    [1.52, 0.89],
    [-1.52, -0.89],
    [1.52, -0.89],
    [0, -0.68],
  ];
  for (const [sx, sy] of screwCoords) {
    const sc = new THREE.Mesh(screwGeo, metalScrewMat);
    sc.position.set(sx, sy, 0);
    const s1 = new THREE.Mesh(slotBarGeo, seamMat);
    s1.position.set(sx, sy, 0);
    const s2 = new THREE.Mesh(slotCrossGeo, seamMat);
    s2.position.set(sx, sy, 0);
    group.add(sc, s1, s2);
  }

  const setProgress = (progress: number) => {
    const p = Math.max(0.06, Math.min(0.94, progress));
    const rLeft = 0.28 + (1 - p) * 0.16;
    const rRight = 0.28 + p * 0.16;
    leftTapePack.scale.set(rLeft, rLeft, 1);
    rightTapePack.scale.set(rRight, rRight, 1);
  };

  const setRotationSpin = (deltaRad: number) => {
    leftReel.rotation.z -= deltaRad;
    rightReel.rotation.z -= deltaRad * 1.15;
    leftReelBack.rotation.z -= deltaRad;
    rightReelBack.rotation.z -= deltaRad * 1.15;
  };

  setProgress(0.24);

  return {
    group,
    leftReel,
    rightReel,
    leftTapePack,
    rightTapePack,
    frontLabelMat,
    backLabelMat,
    shellMat,
    setProgress,
    setRotationSpin,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
