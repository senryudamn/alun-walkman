import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CASSETTE_SKINS, getCassetteSkin } from '../audio/cassetteSkins';
import { useI18n } from '../i18n/I18nContext';
import type { CassetteSkinId, CustomCassetteSkin, Track } from '../types/music';
import { buildCassetteAssembly } from './ThreeCassetteMesh';
import { createCassetteTextures } from './ThreeCassetteTexture';

interface ThreeCassetteInspectorModalProps {
  open: boolean;
  track: Track | null;
  trackIndex: number;
  isPlaying: boolean;
  progress: number;
  customSkins: CustomCassetteSkin[];
  onClose: () => void;
  onChangeTrackSkin: (trackId: string, skin: CassetteSkinId) => void;
  onApplyCustomSkinToTrack: (trackId: string, customSkin: CustomCassetteSkin) => void;
  onUploadCustomSkinFile: (file: File) => Promise<void>;
}

function shortestDelta(current: number, target: number): number {
  const diff = target - current;
  return Math.atan2(Math.sin(diff), Math.cos(diff));
}

export const ThreeCassetteInspectorModal: React.FC<ThreeCassetteInspectorModalProps> = ({
  open,
  track,
  trackIndex,
  isPlaying,
  progress,
  customSkins,
  onClose,
  onChangeTrackSkin,
  onApplyCustomSkinToTrack,
  onUploadCustomSkinFile,
}) => {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skinInputRef = useRef<HTMLInputElement | null>(null);

  const targetAnglesRef = useRef({ yaw: -0.32, pitch: 0.14 });
  const currentAnglesRef = useRef({ yaw: -0.32, pitch: 0.14 });
  const draggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const isPlayingRef = useRef(isPlaying);
  const progressRef = useRef(progress);
  isPlayingRef.current = isPlaying;
  progressRef.current = progress;

  const [showingBack, setShowingBack] = useState(false);

  useEffect(() => {
    if (!open) return;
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
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(31, 16 / 10, 0.1, 30);
    camera.position.set(0, 0.05, 5.4);
    camera.lookAt(0, 0, 0);

    // Fixed reflection cues per inspect-game-cartridges: broad cool window, thin amber strip, dark wall
    scene.add(new THREE.AmbientLight(0xf6f3ec, 0.85));
    const windowLight = new THREE.DirectionalLight(0xdbe8ff, 1.75);
    windowLight.position.set(-4.2, 3.8, 4.6);
    scene.add(windowLight);

    const amberStrip = new THREE.DirectionalLight(0xffb477, 1.35);
    amberStrip.position.set(4.5, 2.2, 3.8);
    scene.add(amberStrip);

    const rearFill = new THREE.DirectionalLight(0x889ec4, 0.85);
    rearFill.position.set(0.6, -2.5, -4.5);
    scene.add(rearFill);

    const inspectGroup = new THREE.Group();
    scene.add(inspectGroup);

    const skin = getCassetteSkin(track?.cassetteSkin, trackIndex);
    const texSet = createCassetteTextures(track, trackIndex);
    const assembly = buildCassetteAssembly(skin, texSet.frontTexture, texSet.backTexture);
    inspectGroup.add(assembly.group);

    // Ease pickup entrance
    inspectGroup.scale.setScalar(reducedMotion ? 1 : 0.88);
    let entryScale = reducedMotion ? 1 : 0.88;

    let resizeRaf = 0;
    const resize = () => {
      const w = Math.max(260, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const dist = camera.aspect < 1.15 ? 6.4 : 5.3;
      camera.position.z = dist;
      camera.updateProjectionMatrix();
    };

    const resizeObs = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(resize);
    });
    resizeObs.observe(container);
    resize();

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const smooth = reducedMotion ? 1 : 1 - Math.exp(-10 * dt);
      currentAnglesRef.current.yaw +=
        shortestDelta(currentAnglesRef.current.yaw, targetAnglesRef.current.yaw) * smooth;
      currentAnglesRef.current.pitch +=
        (targetAnglesRef.current.pitch - currentAnglesRef.current.pitch) * smooth;

      entryScale += (1 - entryScale) * (reducedMotion ? 1 : 1 - Math.exp(-12 * dt));
      inspectGroup.scale.setScalar(entryScale);
      inspectGroup.rotation.y = currentAnglesRef.current.yaw;
      inspectGroup.rotation.x = currentAnglesRef.current.pitch;

      assembly.setProgress(progressRef.current);
      if (isPlayingRef.current && !reducedMotion) {
        assembly.setRotationSpin(dt * 2.2);
      }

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
      inspectGroup.remove(assembly.group);
      assembly.dispose();
      texSet.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [
    open,
    track?.id,
    track?.title,
    track?.artist,
    track?.coverUrl,
    track?.cassetteSkin,
    track?.customSkinImage,
    trackIndex,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft') {
        targetAnglesRef.current.yaw -= Math.PI / 6;
      } else if (e.key === 'ArrowRight') {
        targetAnglesRef.current.yaw += Math.PI / 6;
      } else if (e.key === 'ArrowUp') {
        targetAnglesRef.current.pitch = Math.max(-0.85, targetAnglesRef.current.pitch - 0.16);
      } else if (e.key === 'ArrowDown') {
        targetAnglesRef.current.pitch = Math.min(0.85, targetAnglesRef.current.pitch + 0.16);
      } else if (e.key === 'Home') {
        targetAnglesRef.current = { yaw: -0.32, pitch: 0.14 };
        setShowingBack(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const flipSide = () => {
    const nextBack = !showingBack;
    setShowingBack(nextBack);
    targetAnglesRef.current = {
      yaw: nextBack ? Math.PI - 0.28 : -0.32,
      pitch: 0.1,
    };
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Inspeksi Kaset 3D 360 Derajat"
      onClick={onClose}
    >
      <div className="modal-card inspector-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <p className="panel-eyebrow">
              {showingBack ? t.inspectorModal.eyebrowBack : t.inspectorModal.eyebrowFront}
            </p>
            <h2 className="modal-title">{track?.title || t.inspectorModal.emptyTitle}</h2>
            <p className="panel-muted">{track?.artist || t.inspectorModal.emptySub}</p>
          </div>
          <button type="button" className="chip-btn" onClick={onClose}>
            {t.common.closeEsc}
          </button>
        </div>

        <div
          className="inspector-canvas-wrap"
          ref={containerRef}
          onPointerDown={(e) => {
            draggingRef.current = true;
            lastPointerRef.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            const dx = e.clientX - lastPointerRef.current.x;
            const dy = e.clientY - lastPointerRef.current.y;
            lastPointerRef.current = { x: e.clientX, y: e.clientY };
            targetAnglesRef.current.yaw += dx * 0.011;
            targetAnglesRef.current.pitch = Math.max(
              -1.1,
              Math.min(1.1, targetAnglesRef.current.pitch + dy * 0.009)
            );
          }}
          onPointerUp={(e) => {
            draggingRef.current = false;
            if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }}
          onPointerCancel={() => {
            draggingRef.current = false;
          }}
        >
          <canvas ref={canvasRef} className="inspector-canvas" />
          <p className="inspector-hint">{t.inspectorModal.dragHint}</p>
        </div>

        <div className="inspector-toolbar">
          <div className="inspector-btn-row">
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                targetAnglesRef.current.yaw -= Math.PI / 4;
              }}
            >
              {t.inspectorModal.rotLeft}
            </button>
            <button
              type="button"
              className="chip-btn active"
              onClick={flipSide}
            >
              {showingBack ? t.inspectorModal.flipFront : t.inspectorModal.flipBack}
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                targetAnglesRef.current.yaw += Math.PI / 4;
              }}
            >
              {t.inspectorModal.rotRight}
            </button>
            <button
              type="button"
              className="chip-btn"
              onClick={() => {
                targetAnglesRef.current = { yaw: -0.32, pitch: 0.14 };
                setShowingBack(false);
              }}
            >
              {t.inspectorModal.resetHome}
            </button>
          </div>

          {track && (
            <div className="skin-importer-row">
              <div className="swatch-row">
                {CASSETTE_SKINS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`skin-swatch ${track.cassetteSkin === s.id && !track.customSkinImage ? 'active' : ''}`}
                    style={{ background: s.shellBg, borderColor: s.stripeA }}
                    onClick={() => onChangeTrackSkin(track.id, s.id)}
                    title={s.name}
                    aria-label={`Skin ${s.name}`}
                  />
                ))}
                {customSkins.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    className={`skin-swatch custom-thumb ${track.customSkinId === cs.id ? 'active' : ''}`}
                    style={{ backgroundImage: `url(${cs.imageDataUrl})` }}
                    onClick={() => onApplyCustomSkinToTrack(track.id, cs)}
                    title={cs.name}
                    aria-label={cs.name}
                  />
                ))}
              </div>
              <button
                type="button"
                className="chip-btn"
                onClick={() => skinInputRef.current?.click()}
              >
                {t.inspectorModal.importCustomSkin}
              </button>
              <input
                ref={skinInputRef}
                type="file"
                accept=".svg,.png,.jpg,.jpeg,.webp"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    await onUploadCustomSkinFile(file);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
