import crypto from 'node:crypto';
import zlib from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const STEGO_MAGIC = Buffer.from('AGST', 'ascii'); // 4 bytes

// Precomputed CRC32 table for PNG chunk integrity
const CRC_TABLE = new Uint32Array(256);
(function initCrcTable() {
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[n] = c >>> 0;
  }
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

interface DecodedPng {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number; // 2 = RGB, 6 = RGBA
  channels: number; // 3 or 4
  pixels: Buffer; // raw unfiltered RGB/RGBA bytes
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePng(pngBuffer: Buffer): DecodedPng {
  if (pngBuffer.length < 8 || !pngBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('El archivo seleccionado no es una imagen PNG válida.');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks: Buffer[] = [];

  while (offset + 12 <= pngBuffer.length) {
    const length = pngBuffer.readUInt32BE(offset);
    const type = pngBuffer.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > pngBuffer.length) {
      throw new Error('Estructura PNG truncada o corrupta.');
    }
    const data = pngBuffer.subarray(dataStart, dataEnd);

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (width === 0 || height === 0 || idatChunks.length === 0) {
    throw new Error('Imagen PNG incompleta (falta IHDR o IDAT).');
  }
  if (bitDepth !== 8 || (colorType !== 2 && colorType !== 6) || interlace !== 0) {
    throw new Error(
      'Solo se admiten imágenes PNG de 8 bits RGB o RGBA no entrelazadas. También puedes generar una imagen portadora automática.'
    );
  }

  const channels = colorType === 6 ? 4 : 3;
  const stride = width * channels;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const pixels = Buffer.alloc(height * stride);

  let inPos = 0;
  for (let y = 0; y < height; y++) {
    const filterType = inflated[inPos++];
    const rowStart = y * stride;

    for (let x = 0; x < stride; x++) {
      const rawByte = inflated[inPos++];
      const a = x >= channels ? pixels[rowStart + x - channels] : 0;
      const b = y > 0 ? pixels[rowStart - stride + x] : 0;
      const c = x >= channels && y > 0 ? pixels[rowStart - stride + x - channels] : 0;

      let recon: number;
      switch (filterType) {
        case 0:
          recon = rawByte;
          break;
        case 1:
          recon = (rawByte + a) & 0xff;
          break;
        case 2:
          recon = (rawByte + b) & 0xff;
          break;
        case 3:
          recon = (rawByte + ((a + b) >>> 1)) & 0xff;
          break;
        case 4:
          recon = (rawByte + paethPredictor(a, b, c)) & 0xff;
          break;
        default:
          throw new Error(`Filtro PNG no compatible: ${filterType}`);
      }
      pixels[rowStart + x] = recon;
    }
  }

  return { width, height, bitDepth, colorType, channels, pixels };
}

function encodePng(img: DecodedPng): Buffer {
  const stride = img.width * img.channels;
  const rawWithFilters = Buffer.alloc(img.height * (stride + 1));

  for (let y = 0; y < img.height; y++) {
    const outRowStart = y * (stride + 1);
    rawWithFilters[outRowStart] = 0; // Filter type 0 (None)
    img.pixels.copy(rawWithFilters, outRowStart + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.width, 0);
  ihdr.writeUInt32BE(img.height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = img.colorType;
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idatData = zlib.deflateSync(rawWithFilters, { level: 6 });

  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idatData),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * Generates a clean, natural-looking abstract gradient PNG carrier offline
 * with sufficient pixel capacity to hide the vault backup.
 */
export function generateCarrierPng(width = 800, height = 600): Buffer {
  const channels = 3;
  const pixels = Buffer.alloc(width * height * channels);
  const seed = crypto.randomBytes(6);
  const r0 = 15 + (seed[0] % 45);
  const g0 = 35 + (seed[1] % 60);
  const b0 = 55 + (seed[2] % 80);
  const r1 = 80 + (seed[3] % 90);
  const g1 = 110 + (seed[4] % 90);
  const b1 = 120 + (seed[5] % 100);

  for (let y = 0; y < height; y++) {
    const ty = y / height;
    for (let x = 0; x < width; x++) {
      const tx = x / width;
      const wave = Math.sin(tx * 6.0 + ty * 4.0) * 14;
      const idx = (y * width + x) * channels;
      pixels[idx] = Math.max(0, Math.min(255, Math.round(r0 + (r1 - r0) * tx + wave)));
      pixels[idx + 1] = Math.max(0, Math.min(255, Math.round(g0 + (g1 - g0) * ty - wave * 0.5)));
      pixels[idx + 2] = Math.max(0, Math.min(255, Math.round(b0 + (b1 - b0) * ((tx + ty) / 2))));
    }
  }

  return encodePng({
    width,
    height,
    bitDepth: 8,
    colorType: 2,
    channels,
    pixels,
  });
}

/**
 * Embeds an encrypted `.aegis` vault buffer inside the least significant bits (LSB)
 * of a PNG image's RGB channels.
 */
export function embedVaultInPng(carrierPng: Buffer, vaultBytes: Buffer): Buffer {
  const img = decodePng(carrierPng);
  const compressed = zlib.deflateSync(vaultBytes, { level: 9 });
  const checksum = crypto.createHash('sha256').update(compressed).digest().subarray(0, 4);

  const lengthBuf = Buffer.alloc(4);
  lengthBuf.writeUInt32BE(compressed.length, 0);

  // Packet: [AGST (4B)] [length (4B)] [sha256_4B (4B)] [compressedVault]
  const packet = Buffer.concat([STEGO_MAGIC, lengthBuf, checksum, compressed]);
  const totalBitsNeeded = packet.length * 8;

  // Use only RGB channels (skip alpha channel if RGBA to avoid transparency artifacts)
  const usableChannels = img.width * img.height * 3;
  if (totalBitsNeeded > usableChannels) {
    const maxBytes = Math.floor(usableChannels / 8) - 12;
    throw new Error(
      `La imagen PNG es demasiado pequeña para ocultar esta bóveda (capacidad: ${maxBytes} bytes, requerido: ${compressed.length} bytes). Usa una imagen más grande o genera una portadora automática.`
    );
  }

  let bitIdx = 0;
  for (let pixelIdx = 0; pixelIdx < img.width * img.height && bitIdx < totalBitsNeeded; pixelIdx++) {
    const base = pixelIdx * img.channels;
    for (let ch = 0; ch < 3 && bitIdx < totalBitsNeeded; ch++) {
      const bytePos = bitIdx >>> 3;
      const bitPos = 7 - (bitIdx & 7);
      const bit = (packet[bytePos] >>> bitPos) & 1;
      img.pixels[base + ch] = (img.pixels[base + ch] & 0xfe) | bit;
      bitIdx++;
    }
  }

  return encodePng(img);
}

/**
 * Extracts a hidden `.aegis` vault buffer from a steganographic PNG image.
 */
export function extractVaultFromPng(stegoPng: Buffer): Buffer {
  const img = decodePng(stegoPng);
  const totalPixels = img.width * img.height;

  const readBytes = (byteCount: number, startBit: number): Buffer => {
    const out = Buffer.alloc(byteCount);
    let bitIdx = startBit;
    for (let b = 0; b < byteCount; b++) {
      let val = 0;
      for (let bit = 0; bit < 8; bit++) {
        const channelIndex = bitIdx;
        const pixelIdx = Math.floor(channelIndex / 3);
        const ch = channelIndex % 3;
        if (pixelIdx >= totalPixels) {
          throw new Error('La imagen PNG no contiene una bóveda oculta completa.');
        }
        const lsb = img.pixels[pixelIdx * img.channels + ch] & 1;
        val = (val << 1) | lsb;
        bitIdx++;
      }
      out[b] = val;
    }
    return out;
  };

  const header = readBytes(12, 0);
  if (!header.subarray(0, 4).equals(STEGO_MAGIC)) {
    throw new Error('No se detectó ninguna bóveda AegisVault oculta en esta imagen PNG.');
  }

  const compressedLen = header.readUInt32BE(4);
  const expectedChecksum = header.subarray(8, 12);
  const maxPossibleBytes = Math.floor((totalPixels * 3) / 8) - 12;

  if (compressedLen === 0 || compressedLen > maxPossibleBytes) {
    throw new Error('Encabezado esteganográfico inválido o imagen modificada.');
  }

  const compressed = readBytes(compressedLen, 12 * 8);
  const actualChecksum = crypto.createHash('sha256').update(compressed).digest().subarray(0, 4);
  if (!crypto.timingSafeEqual(expectedChecksum, actualChecksum)) {
    throw new Error('La bóveda oculta en la imagen está dañada (posible recompresión de la imagen).');
  }

  return zlib.inflateSync(compressed);
}
