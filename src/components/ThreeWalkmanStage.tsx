import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import type { ThemeMode, Track } from '../types/music';
import { buildCassetteAssembly, type CassetteAssembly } from './ThreeCassetteMesh';
import { createCassetteTextures } from './ThreeCassetteTexture';

type WalkmanControlId = 'play' | 'stop' | 'prev' | 'next' | 'eject';

interface ThreeWalkmanStageProps {
  track: Track | null;
  trackIndex: number;
  isPlaying: boolean;
  progress: number;
  theme: ThemeMode;
  doorEjecting?: boolean;
  hasTracks?: boolean;
  onTogglePlay: () => void;
  onStop: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onInspect3D: () => void;
}

function addRoundedRectPath(
  path: THREE.Path,
  cx: number,
  cy: number,
  w: number,
  h: number,
  r: number
) {
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw, hh);
  path.moveTo(cx - hw + cr, cy - hh);
  path.lineTo(cx + hw - cr, cy - hh);
  path.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + cr);
  path.lineTo(cx + hw, cy + hh - cr);
  path.quadraticCurveTo(cx + hw, cy + hh, cx + hw - cr, cy + hh);
  path.lineTo(cx - hw + cr, cy + hh);
  path.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - cr);
  path.lineTo(cx - hw, cy - hh + cr);
  path.quadraticCurveTo(cx - hw, cy - hh, cx - hw + cr, cy - hh);
}

function createExtrudedPanel(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.032
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  addRoundedRectPath(shape, 0, 0, width, height, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Single continuous beveled Walkman door plate WITH a punched window hole,
 * eliminating corner Z-fighting & overlap bars.
 */
function createWindowedDoorGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  winX: number,
  winY: number,
  winW: number,
  winH: number,
  winR: number
): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  addRoundedRectPath(outer, 0, 0, width, height, radius);

  // Clockwise hole path for cutout window
  const hole = new THREE.Path();
  const hw = winW / 2;
  const hh = winH / 2;
  const cr = Math.min(winR, hw, hh);
  hole.moveTo(winX - hw + cr, winY + hh);
  hole.lineTo(winX + hw - cr, winY + hh);
  hole.quadraticCurveTo(winX + hw, winY + hh, winX + hw, winY + hh - cr);
  hole.lineTo(winX + hw, winY - hh + cr);
  hole.quadraticCurveTo(winX + hw, winY - hh, winX + hw - cr, winY - hh);
  hole.lineTo(winX - hw + cr, winY - hh);
  hole.quadraticCurveTo(winX - hw, winY - hh, winX - hw, winY - hh + cr);
  hole.lineTo(winX - hw, winY + hh - cr);
  hole.quadraticCurveTo(winX - hw, winY + hh, winX - hw + cr, winY + hh);

  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.018,
    bevelThickness: 0.018,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function createWindowFrameRingGeometry(
  winW: number,
  winH: number,
  rimThickness: number,
  depth: number,
  winR: number
): THREE.ExtrudeGeometry {
  return createWindowedDoorGeometry(
    winW + rimThickness * 2,
    winH + rimThickness * 2,
    depth,
    winR + rimThickness * 0.6,
    0,
    0,
    winW,
    winH,
    winR
  );
}

function createBrushedMetalBump(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 1) {
    const shade = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createFrontFasciaTexture(
  isDark: boolean,
  wUnits: number,
  hUnits: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;

  // Base cobalt blue metallic finish (Sony TPS-L2 heritage)
  const bg = ctx.createLinearGradient(0, 0, 1024, 720);
  bg.addColorStop(0, isDark ? '#1D375E' : '#244675');
  bg.addColorStop(0.55, isDark ? '#162C4C' : '#1D3A64');
  bg.addColorStop(1, isDark ? '#11223B' : '#162F52');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 720);

  // Subtle metallic micro-sheen & perimeter edge seam
  ctx.strokeStyle = 'rgba(220, 232, 248, 0.25)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 692);

  // Crisp left diagonal tri-stripe motif printed inside the door fascia (never overlaps frame)
  ctx.save();
  ctx.beginPath();
  ctx.rect(24, 118, 220, 560);
  ctx.clip();
  const stripes = [
    { x: 56, color: '#6E94CC' },
    { x: 84, color: '#DB8BB2' },
    { x: 112, color: '#6CC2B9' },
  ];
  for (const s of stripes) {
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(s.x + 28, 128);
    ctx.lineTo(s.x + 48, 128);
    ctx.lineTo(s.x - 16, 668);
    ctx.lineTo(s.x - 36, 668);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Top dark nameplate bar inside door top header
  ctx.fillStyle = 'rgba(13, 16, 22, 0.85)';
  ctx.fillRect(280, 28, 704, 82);
  ctx.fillStyle = '#D86A3B';
  ctx.fillRect(280, 104, 704, 6);

  ctx.fillStyle = '#F2EFE9';
  ctx.font = '700 42px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ALUN · WALK-MAN', 306, 62);

  ctx.fillStyle = '#D7E0EC';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('TPS-L2 ARCHIVE', 964, 62);

  // Bottom directional arrow & stereo silk-screen legend
  ctx.fillStyle = '#D9E1EC';
  ctx.textAlign = 'left';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText('STEREO CASSETTE PLAYER', 274, 664);

  ctx.textAlign = 'right';
  ctx.fillText('AUTO-STOP ◂', 980, 664);

  // Micro BATT / OPR label near LED cutout
  ctx.textAlign = 'left';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#C9D4E2';
  ctx.fillText('OPR / BATT', 72, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Map ExtrudeGeometry world UV coordinates (units -> 0..1)
  tex.repeat.set(1 / wUnits, 1 / hUnits);
  tex.offset.set(0.5, 0.5);
  return tex;
}

function createKeyCapTexture(
  symbol: string,
  sub: string,
  bgHex: string,
  fgHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 180;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 180, 180);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 160, 160);

  ctx.fillStyle = fgHex;
  ctx.font = '700 62px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 90, 72);

  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.fillText(sub, 90, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const ThreeWalkmanStage: React.FC<ThreeWalkmanStageProps> = ({
  track,
  trackIndex,
  isPlaying,
  progress,
  theme,
  doorEjecting = false,
  hasTracks = false,
  onTogglePlay,
  onStop,
  onPrevTrack,
  onNextTrack,
  onInspect3D,
}) => {
  const { locale, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isPlayingRef = useRef(isPlaying);
  const progressRef = useRef(progress);
  const doorEjectRef = useRef(doorEjecting);
  const callbacksRef = useRef({
    onTogglePlay,
    onStop,
    onPrevTrack,
    onNextTrack,
    onInspect3D,
  });

  isPlayingRef.current = isPlaying;
  progressRef.current = progress;
  doorEjectRef.current = doorEjecting;
  callbacksRef.current = {
    onTogglePlay,
    onStop,
    onPrevTrack,
    onNextTrack,
    onInspect3D,
  };

  // Classic TPS-L2 3/4 view showing front blue fascia, side brushed rail, and top jacks
  const targetAnglesRef = useRef({ yaw: -0.34, pitch: 0.16 });
  const currentAnglesRef = useRef({ yaw: -0.34, pitch: 0.16 });
  const isDraggingRef = useRef(false);
  const pointerTravelRef = useRef(0);
  const pointerLastRef = useRef({ x: 0, y: 0 });
  const hoverOffsetRef = useRef({ yaw: 0, pitch: 0 });
  const hoveredControlRef = useRef<WalkmanControlId | null>(null);

  const pressPulsesRef = useRef<Record<WalkmanControlId, number>>({
    play: 0,
    stop: 0,
    prev: 0,
    next: 0,
    eject: 0,
  });

  const cassetteRef = useRef<CassetteAssembly | null>(null);
  const cassetteSlotRef = useRef<THREE.Group | null>(null);
  const silverSpineMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const doorFasciaMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const activeTexDisposeRef = useRef<(() => void) | null>(null);
  const interactiveMeshesRef = useRef<THREE.Object3D[]>([]);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [hoveredBtnLabel, setHoveredBtnLabel] = useState<string | null>(null);
  const [angleTick, setAngleTick] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();

    // Real studio softbox reflections via PMREM + RoomEnvironment (crucial for brushed aluminum & acrylic)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(29, 16 / 10, 0.1, 45);
    camera.position.set(0, 0.14, 8.6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    keyLight.position.set(4.8, 5.6, 5.4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ac2ff, 0.95);
    rimLight.position.set(-5.4, 2.5, 3.6);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const brushedBump = createBrushedMetalBump();
    disposables.push(brushedBump);

    const walkmanRoot = new THREE.Group();
    scene.add(walkmanRoot);

    const silverSpineMat = new THREE.MeshStandardMaterial({
      color: theme === 'dark' ? 0xc0c7d1 : 0xdde2e8,
      roughness: 0.28,
      metalness: 0.86,
      bumpMap: brushedBump,
      bumpScale: 0.007,
    });
    silverSpineMatRef.current = silverSpineMat;

    const bezelDarkMat = new THREE.MeshStandardMaterial({
      color: 0x15181e,
      roughness: 0.55,
      metalness: 0.28,
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xd0d6df,
      roughness: 0.18,
      metalness: 0.94,
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9aa5b,
      roughness: 0.24,
      metalness: 0.9,
    });

    const darkRubberMat = new THREE.MeshStandardMaterial({
      color: 0x17191d,
      roughness: 0.88,
      metalness: 0.05,
    });

    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x621111,
      emissive: new THREE.Color(0xff2a1a),
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });

    const doorGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdde8f5,
      transparent: true,
      opacity: 0.14,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      reflectivity: 0.9,
      depthWrite: false,
    });

    const doorW = 3.92;
    const doorH = 2.86;
    const fasciaTex = createFrontFasciaTexture(theme === 'dark', doorW, doorH);
    const doorFasciaMat = new THREE.MeshStandardMaterial({
      map: fasciaTex,
      roughness: 0.34,
      metalness: 0.58,
      bumpMap: brushedBump,
      bumpScale: 0.005,
    });
    doorFasciaMatRef.current = doorFasciaMat;

    disposables.push(
      silverSpineMat,
      bezelDarkMat,
      chromeMat,
      brassMat,
      darkRubberMat,
      ledMat,
      doorGlassMat,
      fasciaTex,
      doorFasciaMat
    );

    // 1. RIGHT BRUSHED-SILVER CHASSIS SPINE (~22% TPS-L2 iconic split housing)
    const silverSpineGeo = createExtrudedPanel(1.02, 2.88, 0.92, 0.12, 0.032);
    disposables.push(silverSpineGeo);
    const silverSpine = new THREE.Mesh(silverSpineGeo, silverSpineMat);
    silverSpine.position.set(1.94, 0, -0.2);
    walkmanRoot.add(silverSpine);

    // Dark recessed keybed trough embedded cleanly into silver side spine
    const keyTroughGeo = new THREE.BoxGeometry(0.32, 2.46, 0.58);
    disposables.push(keyTroughGeo);
    const keyTrough = new THREE.Mesh(keyTroughGeo, bezelDarkMat);
    keyTrough.position.set(2.34, -0.02, -0.18);
    walkmanRoot.add(keyTrough);

    // 2. BLUE ANODIZED REAR CASSETTE BAY TUB (~78% left housing behind hinged door)
    const blueBodyMat = new THREE.MeshStandardMaterial({
      color: 0x162b4a,
      roughness: 0.38,
      metalness: 0.55,
      bumpMap: brushedBump,
      bumpScale: 0.005,
    });
    disposables.push(blueBodyMat);

    const bayTubGeo = createExtrudedPanel(3.92, 2.88, 0.72, 0.12, 0.03);
    disposables.push(bayTubGeo);
    const bayTub = new THREE.Mesh(bayTubGeo, blueBodyMat);
    bayTub.position.set(-0.46, 0, -0.32);
    walkmanRoot.add(bayTub);

    // Dark inner tape pocket recess + Capstan, Pinch Roller & Magnetic Head at foot
    const innerPocketGeo = new THREE.BoxGeometry(3.48, 2.24, 0.12);
    const capstanGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.36, 16);
    capstanGeo.rotateX(Math.PI / 2);
    const pinchGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.24, 20);
    pinchGeo.rotateX(Math.PI / 2);
    const headGeo = new THREE.BoxGeometry(0.44, 0.22, 0.26);
    disposables.push(innerPocketGeo, capstanGeo, pinchGeo, headGeo);

    const innerPocket = new THREE.Mesh(innerPocketGeo, bezelDarkMat);
    innerPocket.position.set(-0.34, -0.05, 0.05);
    const capstanPin = new THREE.Mesh(capstanGeo, chromeMat);
    capstanPin.position.set(0.68, -0.95, 0.22);
    const pinchRoller = new THREE.Mesh(pinchGeo, darkRubberMat);
    pinchRoller.position.set(0.46, -0.95, 0.22);
    const magHead = new THREE.Mesh(headGeo, brassMat);
    magHead.position.set(-0.34, -0.97, 0.22);
    walkmanRoot.add(innerPocket, capstanPin, pinchRoller, magHead);

    // 3. HINGED UNIFIED COBALT-BLUE DOOR LID WITH PUNCHED CUTOUT WINDOW
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.46, -1.43, 0.32);
    walkmanRoot.add(doorPivot);

    // Window positioned over cassette label & spool bay inside door local space
    const winLocalX = 0.18;
    const winLocalY = 1.44;
    const winW = 2.74;
    const winH = 1.38;
    const winR = 0.09;

    const doorLidGeo = createWindowedDoorGeometry(
      doorW,
      doorH,
      0.08,
      0.11,
      winLocalX,
      winLocalY - 1.43,
      winW,
      winH,
      winR
    );
    const winTrimGeo = createWindowFrameRingGeometry(winW, winH, 0.045, 0.095, winR);
    const winGlassGeo = createExtrudedPanel(winW - 0.01, winH - 0.01, 0.012, winR, 0.002);
    disposables.push(doorLidGeo, winTrimGeo, winGlassGeo);

    const doorLidMesh = new THREE.Mesh(doorLidGeo, doorFasciaMat);
    doorLidMesh.position.set(0, 1.43, 0);
    doorPivot.add(doorLidMesh);

    const windowTrimRing = new THREE.Mesh(winTrimGeo, bezelDarkMat);
    windowTrimRing.position.set(winLocalX, winLocalY, 0.008);
    doorPivot.add(windowTrimRing);

    const windowAcrylic = new THREE.Mesh(winGlassGeo, doorGlassMat);
    windowAcrylic.position.set(winLocalX, winLocalY, 0.025);
    doorPivot.add(windowAcrylic);

    // Door corner slotted Philips micro-screws
    const screwCapGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.024, 16);
    screwCapGeo.rotateX(Math.PI / 2);
    const screwSlotA = new THREE.BoxGeometry(0.052, 0.012, 0.032);
    const screwSlotB = new THREE.BoxGeometry(0.012, 0.052, 0.032);
    disposables.push(screwCapGeo, screwSlotA, screwSlotB);
    [
      [-1.82, 2.71, 0.052],
      [1.82, 2.71, 0.052],
      [-1.82, 0.14, 0.052],
      [1.82, 0.14, 0.052],
    ].forEach(([sx, sy, sz]) => {
      const cap = new THREE.Mesh(screwCapGeo, chromeMat);
      cap.position.set(sx, sy, sz);
      const sA = new THREE.Mesh(screwSlotA, bezelDarkMat);
      sA.position.set(sx, sy, sz + 0.004);
      const sB = new THREE.Mesh(screwSlotB, bezelDarkMat);
      sB.position.set(sx, sy, sz + 0.004);
      doorPivot.add(cap, sA, sB);
    });

    // OPR/BATT Glowing Red LED mounted cleanly inside top-left header of door
    const ledCollarGeo = new THREE.CylinderGeometry(0.062, 0.068, 0.038, 16);
    ledCollarGeo.rotateX(Math.PI / 2);
    const ledBulbGeo = new THREE.SphereGeometry(0.042, 16, 16);
    disposables.push(ledCollarGeo, ledBulbGeo);
    const ledBezel = new THREE.Mesh(ledCollarGeo, chromeMat);
    ledBezel.position.set(-1.32, 2.48, 0.056);
    const ledBulb = new THREE.Mesh(ledBulbGeo, ledMat);
    ledBulb.position.set(-1.32, 2.48, 0.072);
    doorPivot.add(ledBezel, ledBulb);

    // 4. TOP HARDWARE: Dual Brass/Silver 3.5mm PHONES Jacks & Metallic Belt Clip
    const jackCollarGeo = new THREE.CylinderGeometry(0.115, 0.132, 0.12, 24);
    const jackRingGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.126, 20);
    const jackHoleGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.134, 16);
    disposables.push(jackCollarGeo, jackRingGeo, jackHoleGeo);
    [-1.42, -1.06].forEach((jx) => {
      const collar = new THREE.Mesh(jackCollarGeo, chromeMat);
      collar.position.set(jx, 1.48, -0.2);
      const ring = new THREE.Mesh(jackRingGeo, brassMat);
      ring.position.set(jx, 1.483, -0.2);
      const bore = new THREE.Mesh(jackHoleGeo, bezelDarkMat);
      bore.position.set(jx, 1.486, -0.2);
      walkmanRoot.add(collar, ring, bore);
    });

    // Knurled Rotary VOLUME Wheel recessed on left side
    const volGroup = new THREE.Group();
    volGroup.position.set(-2.46, 0.42, -0.22);
    const volCoreGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 24);
    volCoreGeo.rotateZ(Math.PI / 2);
    const volToothGeo = new THREE.BoxGeometry(0.17, 0.036, 0.036);
    disposables.push(volCoreGeo, volToothGeo);
    volGroup.add(new THREE.Mesh(volCoreGeo, chromeMat));
    for (let i = 0; i < 18; i += 1) {
      const a = (i * Math.PI) / 9;
      const ridge = new THREE.Mesh(volToothGeo, bezelDarkMat);
      ridge.position.set(0, Math.cos(a) * 0.32, Math.sin(a) * 0.32);
      ridge.rotation.x = a;
      volGroup.add(ridge);
    }
    walkmanRoot.add(volGroup);

    // Belt clip along rear shell
    const clipGeo = createExtrudedPanel(0.46, 1.82, 0.06, 0.08, 0.012);
    disposables.push(clipGeo);
    const beltClip = new THREE.Mesh(clipGeo, chromeMat);
    beltClip.position.set(0.25, -0.05, -0.74);
    walkmanRoot.add(beltClip);

    // 5. CLICKABLE SCULPTED HARDWARE TRANSPORT KEYS (Flush inside right brushed rail, crisp unclipped labels)
    const interactiveMeshes: THREE.Object3D[] = [];
    const controlButtons: Array<{
      id: WalkmanControlId;
      label: string;
      group: THREE.Group;
      mat: THREE.MeshStandardMaterial;
      basePos: THREE.Vector3;
      pressAxis: 'x' | 'y';
      pressDir: number;
      currentTravel: number;
    }> = [];

    const addTransportKey = (
      id: WalkmanControlId,
      label: string,
      symbol: string,
      sub: string,
      yPos: number,
      height: number,
      baseColor: number,
      capBgHex: string,
      capFgHex: string
    ) => {
      const btnGroup = new THREE.Group();
      const basePos = new THREE.Vector3(2.53, yPos, -0.14);
      btnGroup.position.copy(basePos);

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.28,
        metalness: 0.42,
        emissive: new THREE.Color(0xd86a3b),
        emissiveIntensity: 0,
      });

      const bodyGeo = createExtrudedPanel(0.32, height, 0.44, 0.05, 0.016);
      const collarGeo = new THREE.BoxGeometry(0.18, height * 0.88, 0.38);
      const capTex = createKeyCapTexture(symbol, sub, capBgHex, capFgHex);
      const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.3 });
      const capGeo = new THREE.PlaneGeometry(0.28, Math.min(0.38, height * 0.78));
      disposables.push(mat, bodyGeo, collarGeo, capTex, capMat, capGeo);

      const plunger = new THREE.Mesh(bodyGeo, mat);
      const collar = new THREE.Mesh(collarGeo, bezelDarkMat);
      collar.position.set(-0.1, 0, 0);

      // Front icon plate sits cleanly proud (+Z) in front of body bevel; side plate sits on +X face
      const frontCap = new THREE.Mesh(capGeo, capMat);
      frontCap.position.set(0.02, 0, 0.242);
      const sideCap = new THREE.Mesh(capGeo, capMat);
      sideCap.position.set(0.182, 0, 0);
      sideCap.rotation.y = Math.PI / 2;

      btnGroup.add(plunger, collar, frontCap, sideCap);
      btnGroup.traverse((child) => {
        child.userData.walkmanControl = id;
        child.userData.walkmanLabel = label;
      });
      interactiveMeshes.push(btnGroup);
      walkmanRoot.add(btnGroup);

      controlButtons.push({
        id,
        label,
        group: btnGroup,
        mat,
        basePos,
        pressAxis: 'x',
        pressDir: -1,
        currentTravel: 0,
      });
    };

    addTransportKey('play', 'Putar / Jeda', '▸', 'PLAY', 0.84, 0.54, 0xd86a3b, '#1D2026', '#F2EFE9');
    addTransportKey('stop', 'Hentikan Pita', '■', 'STOP', 0.26, 0.44, 0x9aa3b0, '#1D2026', '#F2EFE9');
    addTransportKey('prev', 'Trek Sebelumnya', '◂◂', 'REW', -0.28, 0.44, 0x9aa3b0, '#1D2026', '#F2EFE9');
    addTransportKey('next', 'Trek Berikutnya', '▸▸', 'FF', -0.82, 0.44, 0x9aa3b0, '#1D2026', '#F2EFE9');

    // Top-left Iconic Rectangular Chamfered Orange HOTLINE Button (Inspect 3D / Eject)
    const hotGroup = new THREE.Group();
    const hotBasePos = new THREE.Vector3(-1.92, 1.48, -0.14);
    hotGroup.position.copy(hotBasePos);
    const hotMat = new THREE.MeshStandardMaterial({
      color: 0xd86a3b,
      roughness: 0.26,
      metalness: 0.22,
      emissive: new THREE.Color(0xff7733),
      emissiveIntensity: 0.08,
    });
    const hotGeo = createExtrudedPanel(0.46, 0.16, 0.34, 0.04, 0.015);
    const hotBezelGeo = new THREE.BoxGeometry(0.54, 0.05, 0.4);
    disposables.push(hotMat, hotGeo, hotBezelGeo);
    const hotPlunger = new THREE.Mesh(hotGeo, hotMat);
    const hotBezel = new THREE.Mesh(hotBezelGeo, bezelDarkMat);
    hotBezel.position.set(0, -0.08, 0);
    hotGroup.add(hotPlunger, hotBezel);
    hotGroup.traverse((child) => {
      child.userData.walkmanControl = 'eject';
      child.userData.walkmanLabel = 'Inspeksi Kaset 3D (Hotline)';
    });
    interactiveMeshes.push(hotGroup);
    walkmanRoot.add(hotGroup);
    controlButtons.push({
      id: 'eject',
      label: 'Inspeksi Kaset 3D (Hotline)',
      group: hotGroup,
      mat: hotMat,
      basePos: hotBasePos,
      pressAxis: 'y',
      pressDir: -1,
      currentTravel: 0,
    });

    interactiveMeshesRef.current = interactiveMeshes;

    // 6. Cassette Slot Aligned Precisely Behind the Door Cutout Window
    const cassetteSlot = new THREE.Group();
    cassetteSlot.position.set(-0.28, -0.02, 0.14);
    cassetteSlot.scale.setScalar(0.95);
    walkmanRoot.add(cassetteSlot);
    cassetteSlotRef.current = cassetteSlot;

    let resizeRaf = 0;
    const resize = () => {
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(190, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = camera.aspect < 1.3 ? 9.5 : 8.55;
      camera.updateProjectionMatrix();
    };

    const resizeObs = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    resizeObs.observe(container);
    resize();

    let visible = true;
    const interObs = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.05 }
    );
    interObs.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let doorOpenAmt = 0;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (visible) {
        const smooth = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
        const targetYaw = targetAnglesRef.current.yaw + hoverOffsetRef.current.yaw;
        const targetPitch = targetAnglesRef.current.pitch + hoverOffsetRef.current.pitch;

        currentAnglesRef.current.yaw += (targetYaw - currentAnglesRef.current.yaw) * smooth;
        currentAnglesRef.current.pitch += (targetPitch - currentAnglesRef.current.pitch) * smooth;

        walkmanRoot.rotation.y = currentAnglesRef.current.yaw;
        walkmanRoot.rotation.x = currentAnglesRef.current.pitch;

        const desiredDoor = doorEjectRef.current || pressPulsesRef.current.eject > 0.05 ? 0.34 : 0;
        doorOpenAmt += (desiredDoor - doorOpenAmt) * (reducedMotion ? 1 : 1 - Math.exp(-11 * dt));
        doorPivot.rotation.x = doorOpenAmt;
        cassetteSlot.position.z = 0.14 + doorOpenAmt * 0.42;

        const ledPulse = isPlayingRef.current
          ? 1.05 + Math.sin(now * 0.005) * 0.24
          : 0.06;
        ledMat.emissiveIntensity += (ledPulse - ledMat.emissiveIntensity) * (reducedMotion ? 1 : 0.16);

        const btnSmooth = reducedMotion ? 1 : 1 - Math.exp(-18 * dt);
        for (const btn of controlButtons) {
          const pulse = pressPulsesRef.current[btn.id] || 0;
          if (pulse > 0) {
            pressPulsesRef.current[btn.id] = Math.max(0, pulse - dt * 4.5);
          }

          const latchOffset = btn.id === 'play' && isPlayingRef.current ? 0.075 : 0;
          const impactOffset = pulse > 0 ? Math.sin(pulse * Math.PI) * 0.1 : 0;
          const desiredTravel = latchOffset + impactOffset;
          btn.currentTravel += (desiredTravel - btn.currentTravel) * btnSmooth;

          btn.group.position.copy(btn.basePos);
          if (btn.pressAxis === 'x') {
            btn.group.position.x += btn.pressDir * btn.currentTravel;
          } else {
            btn.group.position.y += btn.pressDir * btn.currentTravel;
          }

          const isHovered = hoveredControlRef.current === btn.id;
          const desiredEmissive = isHovered ? 0.38 : pulse > 0 ? 0.28 : btn.id === 'eject' ? 0.06 : 0;
          btn.mat.emissiveIntensity += (desiredEmissive - btn.mat.emissiveIntensity) * 0.2;
        }

        if (cassetteRef.current) {
          cassetteRef.current.setProgress(progressRef.current);
          if (isPlayingRef.current && !reducedMotion) {
            cassetteRef.current.setRotationSpin(dt * 2.2);
            capstanPin.rotation.z -= dt * 8.0;
            pinchRoller.rotation.z += dt * 4.2;
          }
        }

        renderer.render(scene, camera);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    if (reducedMotion) {
      renderFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      resizeObs.disconnect();
      interObs.disconnect();
      if (cassetteRef.current) {
        cassetteSlot.remove(cassetteRef.current.group);
        cassetteRef.current.dispose();
        cassetteRef.current = null;
      }
      if (activeTexDisposeRef.current) {
        activeTexDisposeRef.current();
        activeTexDisposeRef.current = null;
      }
      for (const d of disposables) d.dispose();
      renderer.dispose();
    };
  }, []);

  useEffect(() => {
    const isDark = theme === 'dark';
    if (silverSpineMatRef.current) {
      silverSpineMatRef.current.color.setHex(isDark ? 0xc0c7d1 : 0xdde2e8);
    }
    if (doorFasciaMatRef.current) {
      const nextTex = createFrontFasciaTexture(isDark, 3.92, 2.86);
      const oldTex = doorFasciaMatRef.current.map;
      doorFasciaMatRef.current.map = nextTex;
      doorFasciaMatRef.current.needsUpdate = true;
      oldTex?.dispose();
    }
  }, [theme]);

  useEffect(() => {
    const slot = cassetteSlotRef.current;
    if (!slot) return;

    if (cassetteRef.current) {
      slot.remove(cassetteRef.current.group);
      cassetteRef.current.dispose();
      cassetteRef.current = null;
    }
    if (activeTexDisposeRef.current) {
      activeTexDisposeRef.current();
      activeTexDisposeRef.current = null;
    }

    const skin = getCassetteSkin(track?.cassetteSkin, trackIndex);
    const texSet = createCassetteTextures(track, trackIndex);
    activeTexDisposeRef.current = texSet.dispose;

    const assembly = buildCassetteAssembly(skin, texSet.frontTexture, texSet.backTexture);
    slot.add(assembly.group);
    cassetteRef.current = assembly;
  }, [
    track?.id,
    track?.title,
    track?.artist,
    track?.coverUrl,
    track?.cassetteSkin,
    track?.customSkinImage,
    track?.sideLabel,
    trackIndex,
  ]);

  const hitTestControl = (clientX: number, clientY: number): { id: WalkmanControlId; label: string } | null => {
    const canvas = canvasRef.current;
    const camera = cameraRef.current;
    if (!canvas || !camera || interactiveMeshesRef.current.length === 0) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(interactiveMeshesRef.current, true);
    if (hits.length === 0) return null;

    const obj = hits[0].object;
    const id = obj.userData.walkmanControl as WalkmanControlId | undefined;
    const label = obj.userData.walkmanLabel as string | undefined;
    return id && label ? { id, label } : null;
  };

  const triggerWalkmanControl = (id: WalkmanControlId) => {
    pressPulsesRef.current[id] = 1.0;
    if (id === 'play') {
      callbacksRef.current.onTogglePlay();
    } else if (id === 'stop') {
      callbacksRef.current.onStop();
    } else if (id === 'prev') {
      if (hasTracks) callbacksRef.current.onPrevTrack();
    } else if (id === 'next') {
      if (hasTracks) callbacksRef.current.onNextTrack();
    } else if (id === 'eject') {
      callbacksRef.current.onInspect3D();
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement | null)?.closest('button, .walkman-3d-actions')) {
      return;
    }
    isDraggingRef.current = true;
    pointerTravelRef.current = 0;
    pointerLastRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (isDraggingRef.current) {
      const dx = e.clientX - pointerLastRef.current.x;
      const dy = e.clientY - pointerLastRef.current.y;
      pointerTravelRef.current += Math.hypot(dx, dy);
      pointerLastRef.current = { x: e.clientX, y: e.clientY };

      if (pointerTravelRef.current >= 5) {
        targetAnglesRef.current.yaw = Math.max(
          -0.95,
          Math.min(0.95, targetAnglesRef.current.yaw + dx * 0.008)
        );
        targetAnglesRef.current.pitch = Math.max(
          -0.42,
          Math.min(0.42, targetAnglesRef.current.pitch + dy * 0.006)
        );
      }
      return;
    }

    const hit = hitTestControl(e.clientX, e.clientY);
    hoveredControlRef.current = hit?.id ?? null;
    setHoveredBtnLabel(hit?.label ?? null);

    if (rect.width > 0 && rect.height > 0) {
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      hoverOffsetRef.current = {
        yaw: nx * 0.16,
        pitch: ny * 0.09,
      };
    }
  };

  const handlePointerUpOrLeave = (e?: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingRef.current && e) {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (pointerTravelRef.current < 5 && e.type === 'pointerup') {
        const hit = hitTestControl(e.clientX, e.clientY);
        if (hit) {
          triggerWalkmanControl(hit.id);
        }
      }
    }
    isDraggingRef.current = false;
    if (!e || e.type === 'pointerleave') {
      hoveredControlRef.current = null;
      setHoveredBtnLabel(null);
      hoverOffsetRef.current = { yaw: 0, pitch: 0 };
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      targetAnglesRef.current.yaw = Math.max(-0.95, targetAnglesRef.current.yaw - 0.18);
      setAngleTick((v) => v + 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      targetAnglesRef.current.yaw = Math.min(0.95, targetAnglesRef.current.yaw + 0.18);
      setAngleTick((v) => v + 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      targetAnglesRef.current = { yaw: -0.34, pitch: 0.16 };
      setAngleTick((v) => v + 1);
    }
  };

  return (
    <div
      className={`walkman-3d-stage ${hoveredBtnLabel ? 'is-hover-key' : ''}`}
      ref={containerRef}
      tabIndex={0}
      role="region"
      aria-label={t.walkman3d.aria}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrLeave}
      onPointerCancel={handlePointerUpOrLeave}
      onPointerLeave={handlePointerUpOrLeave}
      data-angle-tick={angleTick}
    >
      <canvas ref={canvasRef} className="walkman-3d-canvas" />
      <div className="walkman-3d-hud">
        <span className={`walkman-3d-badge ${hoveredBtnLabel ? 'is-key-tip' : ''}`}>
          {hoveredBtnLabel
            ? `${t.walkman3d.hoverPrefix} ${hoveredBtnLabel.toUpperCase()}`
            : isPlaying
              ? t.walkman3d.activePrompt
              : t.walkman3d.idlePrompt}
        </span>
        <div className="walkman-3d-actions">
          <button
            type="button"
            className="walkman-3d-btn"
            onClick={(ev) => {
              ev.stopPropagation();
              targetAnglesRef.current = { yaw: -0.34, pitch: 0.16 };
              hoverOffsetRef.current = { yaw: 0, pitch: 0 };
            }}
            title={t.walkman3d.resetViewTitle}
          >
            {locale === 'id' ? 'Reset Sudut' : 'Reset View'}
          </button>
          <button
            type="button"
            className="walkman-3d-btn accent"
            onClick={(ev) => {
              ev.stopPropagation();
              triggerWalkmanControl('eject');
            }}
            title={t.walkman3d.inspectTitle}
          >
            {t.walkman3d.inspectBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
