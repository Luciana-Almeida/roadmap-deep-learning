import fs from 'fs';
import zlib from 'zlib';

function createRasterPng(width, height, isMaskable = false) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData.writeUInt8(8, 8); // bit depth 8
  ihdrData.writeUInt8(6, 9); // RGBA
  ihdrData.writeUInt8(0, 10);
  ihdrData.writeUInt8(0, 11);
  ihdrData.writeUInt8(0, 12);

  const ihdr = makeChunk('IHDR', ihdrData);

  const rowSize = 1 + width * 4;
  const rawData = Buffer.alloc(rowSize * height);

  // Background colors: #0e1e2d -> #0a1520
  const bgR = 14, bgG = 30, bgB = 45;
  const cyanR = 62, cyanG = 166, cyanB = 214;
  const lightCyanR = 88, lightCyanG = 196, lightCyanB = 245;

  const centerX = width / 2;
  const centerY = height * 0.44;
  const nodeRadius = width * 0.042;
  const orbitRadius = width * 0.20;

  // 6 outer nodes angles
  const angles = [
    -Math.PI / 2,        // Top
    -Math.PI / 6,        // Top-Right
    Math.PI / 6,         // Bottom-Right
    Math.PI / 2,         // Bottom
    (5 * Math.PI) / 6,   // Bottom-Left
    (-5 * Math.PI) / 6,  // Top-Left
  ];

  const nodes = angles.map((a) => ({
    x: centerX + Math.cos(a) * orbitRadius,
    y: centerY + Math.sin(a) * orbitRadius,
  }));

  const lineWidth = Math.max(2, width * 0.018);

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter None

    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + 1 + x * 4;

      // Base background color
      const vertFactor = y / height;
      let r = Math.floor(bgR * (1 - vertFactor * 0.3));
      let g = Math.floor(bgG * (1 - vertFactor * 0.3));
      let b = Math.floor(bgB * (1 - vertFactor * 0.3));
      let a = 255;

      // Check corner rounding if not maskable
      if (!isMaskable) {
        const cornerR = width * 0.22;
        const inLeft = x < cornerR;
        const inRight = x > width - cornerR;
        const inTop = y < cornerR;
        const inBottom = y > height - cornerR;

        let cornerDist = 0;
        if (inLeft && inTop) cornerDist = Math.hypot(x - cornerR, y - cornerR);
        else if (inRight && inTop) cornerDist = Math.hypot(x - (width - cornerR), y - cornerR);
        else if (inLeft && inBottom) cornerDist = Math.hypot(x - cornerR, y - (height - cornerR));
        else if (inRight && inBottom) cornerDist = Math.hypot(x - (width - cornerR), y - (height - cornerR));

        if (cornerDist > cornerR) {
          // Transparent outside corner
          rawData[pxOffset] = 0;
          rawData[pxOffset + 1] = 0;
          rawData[pxOffset + 2] = 0;
          rawData[pxOffset + 3] = 0;
          continue;
        }
      }

      // Check distance to center node
      const distCenter = Math.hypot(x - centerX, y - centerY);
      if (distCenter <= nodeRadius * 0.95) {
        rawData[pxOffset] = lightCyanR;
        rawData[pxOffset + 1] = lightCyanG;
        rawData[pxOffset + 2] = lightCyanB;
        rawData[pxOffset + 3] = 255;
        continue;
      }

      // Check distance to outer nodes
      let onNode = false;
      for (const n of nodes) {
        if (Math.hypot(x - n.x, y - n.y) <= nodeRadius) {
          onNode = true;
          break;
        }
      }

      if (onNode) {
        rawData[pxOffset] = cyanR;
        rawData[pxOffset + 1] = cyanG;
        rawData[pxOffset + 2] = cyanB;
        rawData[pxOffset + 3] = 255;
        continue;
      }

      // Check connecting spokes from center to each outer node
      let onLine = false;
      for (const n of nodes) {
        // Distance from point (x,y) to segment (centerX, centerY) -> (n.x, n.y)
        const dx = n.x - centerX;
        const dy = n.y - centerY;
        const lenSq = dx * dx + dy * dy;
        const t = Math.max(0, Math.min(1, ((x - centerX) * dx + (y - centerY) * dy) / lenSq));
        const projX = centerX + t * dx;
        const projY = centerY + t * dy;
        if (Math.hypot(x - projX, y - projY) <= lineWidth) {
          onLine = true;
          break;
        }
      }

      if (onLine) {
        rawData[pxOffset] = cyanR;
        rawData[pxOffset + 1] = cyanG;
        rawData[pxOffset + 2] = cyanB;
        rawData[pxOffset + 3] = 255;
        continue;
      }

      // Bottom text glow/accent area ~ height * 0.75
      if (y > height * 0.72 && y < height * 0.78 && Math.abs(x - centerX) < width * 0.32) {
        // Subtle cyan text horizontal bar simulation
        const textDist = Math.abs(y - height * 0.75);
        if (textDist < width * 0.008) {
          r = Math.min(255, r + 70);
          g = Math.min(255, g + 130);
          b = Math.min(255, b + 160);
        }
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idat = makeChunk('IDAT', compressed);
  const iend = makeChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);

  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);

  const crc = crc32(body);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);

  return Buffer.concat([len, body, crcBuf]);
}

const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    if (c & 1) c = 0xedb88320 ^ (c >>> 1);
    else c = c >>> 1;
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Generate PWA and iOS icons
fs.writeFileSync('public/pwa-192x192.png', createRasterPng(192, 192, false));
fs.writeFileSync('public/pwa-512x512.png', createRasterPng(512, 512, false));
fs.writeFileSync('public/pwa-maskable-512x512.png', createRasterPng(512, 512, true));
fs.writeFileSync('public/apple-touch-icon.png', createRasterPng(180, 180, false));
fs.writeFileSync('public/favicon.ico', createRasterPng(64, 64, false));

console.log('Successfully generated high-resolution ML Learn branded PNG & PWA icons!');
