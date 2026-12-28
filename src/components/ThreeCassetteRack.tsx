import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import type { Track } from '../types/music';
import { buildCassetteAssembly, type CassetteAssembly } from './ThreeCassetteMesh';
import { createCassetteTextures } from './ThreeCassetteTexture';

interface ThreeCassetteRackProps {
  tracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onSelectTrack: (track: Track) => void;
  onInspectTrack: (track: Track) => void;
}

export const ThreeCassetteRack: React.FC<ThreeCassetteRackProps> = ({
  tracks,
  currentTrackId,
  isPlaying,
  onSelectTrack,
  onInspectTrack,
}) => {
  const { t } = useI18n();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const currentIdRef = useRef(currentTrackId);
  const isPlayingRef = useRef(isPlaying);
  const onSelectRef = useRef(onSelectTrack);
  currentIdRef.current = currentTrackId;
  isPlayingRef.current = isPlaying;
  onSelectRef.current = onSelectTrack;

  const visibleTracks = tracks.slice(0, 9);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || visibleTracks.length === 0) return;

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

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.1, 50);
    camera.position.set(0, 2.2, 8.6);
    camera.lookAt(0, 0.25, 0);

    scene.add(new THREE.AmbientLight(0xf6f3ec, 0.9));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.75);
    key.position.set(4, 6, 6);
    scene.add(key);
    const cool = new THREE.DirectionalLight(0x95b6e8, 0.95);
    cool.position.set(-5, 3, 4);
    scene.add(cool);

    // Physical dark wood/anodized display plank beneath cassettes
    const shelfGeo = new THREE.BoxGeometry(10.8, 0.24, 3.2);
    const shelfMat = new THREE.MeshStandardMaterial({
      color: 0x201a16,
      roughness: 0.65,
      metalness: 0.15,
    });
    const shelfMesh = new THREE.Mesh(shelfGeo, shelfMat);
    shelfMesh.position.set(0, -1.05, 0);
    scene.add(shelfMesh);

    const railGeo = new THREE.BoxGeometry(10.8, 0.08, 0.12);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x8f9aa8,
      roughness: 0.28,
      metalness: 0.85,
    });
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.position.set(0, -0.89, 1.48);
    scene.add(railMesh);

    const entries: Array<{
      track: Track;
      slotGroup: THREE.Group;
      assembly: CassetteAssembly;
      disposeTex: () => void;
      basePos: THREE.Vector3;
    }> = [];

    const cols = Math.min(3, visibleTracks.length);
    const spacingX = 2.95;
    const spacingZ = 1.15;

    visibleTracks.forEach((track, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = (col - (cols - 1) / 2) * spacingX;
      const z = (row - 0.8) * -spacingZ;
      const y = row * 0.22 - 0.1;

      const slotGroup = new THREE.Group();
      slotGroup.position.set(x, y, z);
      slotGroup.rotation.set(-0.26, 0.08, 0);
      slotGroup.scale.setScalar(0.68);
      scene.add(slotGroup);

      const skin = getCassetteSkin(track.cassetteSkin, idx);
      const texSet = createCassetteTextures(track, idx);
      const assembly = buildCassetteAssembly(skin, texSet.frontTexture, texSet.backTexture);
      assembly.group.userData.trackIndex = idx;
      slotGroup.add(assembly.group);

      entries.push({
        track,
        slotGroup,
        assembly,
        disposeTex: texSet.dispose,
        basePos: new THREE.Vector3(x, y, z),
      });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hoveredIndex = -1;
    let camYaw = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      camYaw = pointer.x * 0.45;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(
        entries.map((ent) => ent.assembly.group),
        true
      );
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.userData.trackIndex === undefined) {
          obj = obj.parent;
        }
        hoveredIndex = typeof obj?.userData.trackIndex === 'number' ? obj.userData.trackIndex : -1;
        canvas.style.cursor = hoveredIndex >= 0 ? 'pointer' : 'default';
      } else {
        hoveredIndex = -1;
        canvas.style.cursor = 'default';
      }
    };

    const handleClick = () => {
      if (hoveredIndex >= 0 && entries[hoveredIndex]) {
        onSelectRef.current(entries[hoveredIndex].track);
      }
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('click', handleClick);

    let resizeRaf = 0;
    const resize = () => {
      const w = Math.max(240, wrap.clientWidth);
      const h = Math.max(220, wrap.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const resizeObs = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    resizeObs.observe(wrap);
    resize();

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const smooth = reducedMotion ? 1 : 1 - Math.exp(-9 * dt);

      camera.position.x += (camYaw * 1.4 - camera.position.x) * smooth;
      camera.lookAt(0, 0.1, 0);

      entries.forEach((ent, idx) => {
        const isSelected = ent.track.id === currentIdRef.current;
        const isHovered = hoveredIndex === idx;
        const liftY = isSelected ? 0.42 : isHovered ? 0.24 : 0;
        const pullZ = isSelected ? 0.88 : isHovered ? 0.45 : 0;
        const targetRotY = isSelected ? -0.18 : isHovered ? 0.14 : 0.08;

        ent.slotGroup.position.y += (ent.basePos.y + liftY - ent.slotGroup.position.y) * smooth;
        ent.slotGroup.position.z += (ent.basePos.z + pullZ - ent.slotGroup.position.z) * smooth;
        ent.slotGroup.rotation.y += (targetRotY - ent.slotGroup.rotation.y) * smooth;

        if (isSelected && isPlayingRef.current && !reducedMotion) {
          ent.assembly.setRotationSpin(dt * 2.1);
        }
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    if (reducedMotion) {
      animate(performance.now());
    } else {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resizeRaf);
      resizeObs.disconnect();
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      for (const ent of entries) {
        scene.remove(ent.slotGroup);
        ent.assembly.dispose();
        ent.disposeTex();
      }
      shelfGeo.dispose();
      shelfMat.dispose();
      railGeo.dispose();
      railMat.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [tracks.map((t) => `${t.id}:${t.cassetteSkin}:${t.customSkinId ?? ''}`).join('|')]);

  if (visibleTracks.length === 0) {
    return (
      <div className="empty-rack-card">
        <p>{t.rackPanel.empty3dTitle}</p>
        <p className="panel-muted">{t.rackPanel.empty3dSub}</p>
      </div>
    );
  }

  return (
    <div className="rack-3d-shell">
      <div className="rack-3d-canvas-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} className="rack-3d-canvas" />
      </div>
      <div className="rack-3d-caption-bar">
        <span className="panel-muted">
          {t.rackPanel.rack3dCaption} · {visibleTracks.length}
        </span>
        {currentTrackId && tracks.find((tr) => tr.id === currentTrackId) && (
          <button
            type="button"
            className="chip-btn"
            onClick={() => {
              const found = tracks.find((x) => x.id === currentTrackId);
              if (found) onInspectTrack(found);
            }}
          >
            {t.rackPanel.inspect360}
          </button>
        )}
      </div>
    </div>
  );
};
