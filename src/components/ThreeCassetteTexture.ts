import * as THREE from 'three';
import { getCassetteSkin } from '../audio/cassetteSkins';
import type { Track } from '../types/music';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export interface CassetteTextureSet {
  frontTexture: THREE.CanvasTexture;
  backTexture: THREE.CanvasTexture;
  dispose: () => void;
}

export function createCassetteTextures(
  track: Track | null,
  fallbackIndex = 0
): CassetteTextureSet {
  const skin = getCassetteSkin(track?.cassetteSkin, fallbackIndex);
  const title = track?.title || 'Kaset Siap Muat';
  const artist = track?.artist || 'Cari Katalog atau Impor Audio';
  const album = track?.album || 'ALUN Studio Pressing';
  const sideLabel = track?.sideLabel || 'SIDE A';

  const frontCanvas = document.createElement('canvas');
  frontCanvas.width = 1024;
  frontCanvas.height = 640;
  const fCtx = frontCanvas.getContext('2d')!;

  const backCanvas = document.createElement('canvas');
  backCanvas.width = 1024;
  backCanvas.height = 640;
  const bCtx = backCanvas.getContext('2d')!;

  const frontTexture = new THREE.CanvasTexture(frontCanvas);
  frontTexture.colorSpace = THREE.SRGBColorSpace;
  frontTexture.anisotropy = 4;

  const backTexture = new THREE.CanvasTexture(backCanvas);
  backTexture.colorSpace = THREE.SRGBColorSpace;
  backTexture.anisotropy = 4;

  const paintLabels = (coverImg: HTMLImageElement | null, customSkinImg: HTMLImageElement | null) => {
    // 1. Front Label (Side A artwork)
    fCtx.clearRect(0, 0, 1024, 640);
    fCtx.fillStyle = skin.labelBg;
    drawRoundedRect(fCtx, 0, 0, 1024, 640, 26);
    fCtx.fill();

    if (customSkinImg) {
      fCtx.save();
      drawRoundedRect(fCtx, 0, 0, 1024, 640, 26);
      fCtx.clip();
      const scale = Math.max(1024 / customSkinImg.width, 640 / customSkinImg.height);
      const dw = customSkinImg.width * scale;
      const dh = customSkinImg.height * scale;
      fCtx.drawImage(customSkinImg, (1024 - dw) / 2, (640 - dh) / 2, dw, dh);
      fCtx.restore();
    } else if (coverImg) {
      fCtx.save();
      drawRoundedRect(fCtx, 0, 0, 1024, 640, 26);
      fCtx.clip();
      const scale = Math.max(1024 / coverImg.width, 640 / coverImg.height);
      const dw = coverImg.width * scale;
      const dh = coverImg.height * scale;
      fCtx.drawImage(coverImg, (1024 - dw) / 2, (640 - dh) / 2, dw, dh);
      fCtx.restore();

      // Top & bottom contrast scrims for crisp typographic legibility
      const topGrad = fCtx.createLinearGradient(0, 0, 0, 185);
      topGrad.addColorStop(0, 'rgba(12, 14, 18, 0.88)');
      topGrad.addColorStop(1, 'rgba(12, 14, 18, 0.12)');
      fCtx.fillStyle = topGrad;
      fCtx.fillRect(0, 0, 1024, 195);

      const botGrad = fCtx.createLinearGradient(0, 440, 0, 640);
      botGrad.addColorStop(0, 'rgba(12, 14, 18, 0.12)');
      botGrad.addColorStop(1, 'rgba(12, 14, 18, 0.90)');
      fCtx.fillStyle = botGrad;
      fCtx.fillRect(0, 430, 1024, 210);
    } else {
      // Editorial multi-band cassette artwork when no cover image is present
      fCtx.fillStyle = skin.stripeA;
      fCtx.fillRect(0, 0, 165, 640);
      fCtx.fillStyle = skin.stripeB;
      fCtx.beginPath();
      fCtx.moveTo(165, 0);
      fCtx.lineTo(255, 0);
      fCtx.lineTo(140, 640);
      fCtx.lineTo(52, 640);
      fCtx.closePath();
      fCtx.fill();

      fCtx.fillStyle = skin.stripeB;
      fCtx.fillRect(0, 565, 1024, 75);
    }

    // Ruled header line
    const fgText = coverImg ? '#F5F2EC' : skin.labelInk;
    const badgeBg = coverImg ? '#D86A3B' : skin.shellBg;
    const badgeFg = coverImg ? '#141517' : '#F2EFE9';

    fCtx.strokeStyle = coverImg ? 'rgba(255,255,255,0.28)' : 'rgba(20,22,26,0.22)';
    fCtx.lineWidth = 3;
    fCtx.beginPath();
    fCtx.moveTo(48, 144);
    fCtx.lineTo(976, 144);
    fCtx.stroke();

    // Side badge
    fCtx.fillStyle = badgeBg;
    drawRoundedRect(fCtx, 48, 38, 118, 66, 12);
    fCtx.fill();
    fCtx.fillStyle = badgeFg;
    fCtx.font = '700 32px "JetBrains Mono", monospace';
    fCtx.textAlign = 'center';
    fCtx.textBaseline = 'middle';
    fCtx.fillText(sideLabel.replace('SIDE ', ''), 107, 72);

    // Track title (bounded width so it never collides with Side badge or CrO2 label)
    const shortTitle = title.length > 20 ? `${title.slice(0, 19)}...` : title;
    fCtx.fillStyle = fgText;
    fCtx.font = '700 40px "Newsreader", Georgia, serif';
    fCtx.textAlign = 'center';
    fCtx.fillText(shortTitle, 468, 74, 535);

    // Format mark
    fCtx.font = '700 26px "JetBrains Mono", monospace';
    fCtx.textAlign = 'right';
    fCtx.fillStyle = fgText;
    fCtx.fillText('CrO2 · C-90', 972, 74);

    // Tape window cutout punch so real 3D magnetic spools shine through front & back
    fCtx.save();
    fCtx.globalCompositeOperation = 'destination-out';
    fCtx.fillStyle = '#000';
    drawRoundedRect(fCtx, 184, 174, 656, 206, 22);
    fCtx.fill();
    fCtx.restore();

    fCtx.strokeStyle = 'rgba(20, 24, 30, 0.72)';
    fCtx.lineWidth = 6;
    drawRoundedRect(fCtx, 184, 174, 656, 206, 22);
    fCtx.stroke();

    // Bottom artist band below window cutout
    const shortArtist = artist.length > 34 ? `${artist.slice(0, 33)}...` : artist;
    fCtx.fillStyle = coverImg ? '#F2EFE9' : '#181A1F';
    fCtx.font = '700 30px "JetBrains Mono", monospace';
    fCtx.textAlign = 'center';
    fCtx.fillText(shortArtist.toUpperCase(), 512, 545);

    // 2. Back Label (Side B / Technical Liner Specification)
    bCtx.clearRect(0, 0, 1024, 640);
    bCtx.fillStyle = '#EAE4D8';
    drawRoundedRect(bCtx, 0, 0, 1024, 640, 26);
    bCtx.fill();

    bCtx.fillStyle = '#23272E';
    bCtx.fillRect(0, 0, 1024, 118);
    bCtx.fillStyle = '#D86A3B';
    bCtx.fillRect(0, 112, 1024, 10);

    bCtx.fillStyle = '#F2EFE9';
    bCtx.font = '700 32px "JetBrains Mono", monospace';
    bCtx.textAlign = 'left';
    bCtx.fillText('ALUN CHROME PRO · HIGH BIAS 70µs', 48, 66);

    bCtx.fillStyle = '#181A1F';
    bCtx.font = '700 38px "Newsreader", Georgia, serif';
    bCtx.fillText(title.length > 32 ? `${title.slice(0, 31)}...` : title, 48, 195);

    bCtx.fillStyle = '#4B525C';
    bCtx.font = '600 24px "DM Sans", sans-serif';
    bCtx.fillText(`${artist}  •  ${album}`, 48, 245);

    // Ruled liner notes lines
    bCtx.strokeStyle = 'rgba(24, 27, 32, 0.16)';
    bCtx.lineWidth = 2;
    for (let row = 0; row < 4; row += 1) {
      const y = 325 + row * 62;
      bCtx.beginPath();
      bCtx.moveTo(48, y);
      bCtx.lineTo(976, y);
      bCtx.stroke();
    }

    bCtx.fillStyle = '#313640';
    bCtx.font = '500 22px "JetBrains Mono", monospace';
    bCtx.fillText(`SKIN PRESET : ${skin.name.toUpperCase()}`, 48, 310);
    bCtx.fillText(`NR SYSTEM   : DOLBY B COMPANDER OFF / ANALOG`, 48, 372);
    bCtx.fillText(`DECK TARGET : ALUN 3D DESKTOP WALKMAN`, 48, 434);
    bCtx.fillText(`ARCHIVE REF : ${track?.id?.slice(0, 18).toUpperCase() || 'READY-SLOT'}`, 48, 496);

    frontTexture.needsUpdate = true;
    backTexture.needsUpdate = true;
  };

  paintLabels(null, null);

  let cancelled = false;
  Promise.all([
    track?.coverUrl ? loadCorsImage(track.coverUrl) : Promise.resolve(null),
    track?.customSkinImage ? loadCorsImage(track.customSkinImage) : Promise.resolve(null),
  ]).then(([coverImg, skinImg]) => {
    if (!cancelled && (coverImg || skinImg)) {
      paintLabels(coverImg, skinImg);
    }
  });

  return {
    frontTexture,
    backTexture,
    dispose: () => {
      cancelled = true;
      frontTexture.dispose();
      backTexture.dispose();
    },
  };
}
