/**
 * Renders build/icon.svg via Electron Chromium offscreen canvas into:
 * - build/icon.png (512x512)
 * - build/icon.ico (multi-size 256, 128, 64, 48, 32, 16)
 * - public/icon-192.png & public/icon-512.png
 */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const SVG_PATH = path.join(ROOT, 'build', 'icon.svg');
const ICON_PNG = path.join(ROOT, 'build', 'icon.png');
const ICON_ICO = path.join(ROOT, 'build', 'icon.ico');
const PUB_192 = path.join(ROOT, 'public', 'icon-192.png');
const PUB_512 = path.join(ROOT, 'public', 'icon-512.png');

function packPngFramesToIco(frames) {
  // ICONDIR header (6 bytes)
  const count = frames.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (ICO)
  header.writeUInt16LE(count, 4);

  const dirSize = count * 16;
  const dir = Buffer.alloc(dirSize);
  let offset = 6 + dirSize;

  for (let i = 0; i < count; i += 1) {
    const { size, png } = frames[i];
    const dimByte = size >= 256 ? 0 : size;
    const base = i * 16;
    dir.writeUInt8(dimByte, base + 0); // width
    dir.writeUInt8(dimByte, base + 1); // height
    dir.writeUInt8(0, base + 2); // palette
    dir.writeUInt8(0, base + 3); // reserved
    dir.writeUInt16LE(1, base + 4); // planes
    dir.writeUInt16LE(32, base + 6); // bpp
    dir.writeUInt32LE(png.length, base + 8); // size
    dir.writeUInt32LE(offset, base + 12); // offset
    offset += png.length;
  }

  return Buffer.concat([header, dir, ...frames.map((f) => f.png)]);
}

async function generate() {
  await app.whenReady();
  const svgRaw = fs.readFileSync(SVG_PATH, 'utf8');
  const svgB64 = Buffer.from(svgRaw, 'utf8').toString('base64');

  const win = new BrowserWindow({
    width: 512,
    height: 512,
    show: false,
    webPreferences: { offscreen: false },
  });

  await win.loadURL('about:blank');

  const sizes = [512, 256, 192, 128, 64, 48, 32, 16];
  const pngBySize = new Map();

  for (const size of sizes) {
    const dataUrl = await win.webContents.executeJavaScript(`
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = ${size};
          canvas.height = ${size};
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, ${size}, ${size});
          ctx.drawImage(img, 0, 0, ${size}, ${size});
          resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = (e) => reject(new Error('SVG rasterize failed'));
        img.src = 'data:image/svg+xml;base64,${svgB64}';
      });
    `);
    const pngBuf = Buffer.from(dataUrl.split(',')[1], 'base64');
    pngBySize.set(size, pngBuf);
  }

  fs.writeFileSync(ICON_PNG, pngBySize.get(512));
  fs.writeFileSync(PUB_512, pngBySize.get(512));
  fs.writeFileSync(PUB_192, pngBySize.get(192));

  const icoFrames = [256, 128, 64, 48, 32, 16].map((size) => ({
    size,
    png: pngBySize.get(size),
  }));
  fs.writeFileSync(ICON_ICO, packPngFramesToIco(icoFrames));

  console.log('Generated ALUN icons:', ICON_PNG, ICON_ICO, PUB_192, PUB_512);
  app.quit();
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
