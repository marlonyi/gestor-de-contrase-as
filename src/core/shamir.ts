import crypto from 'node:crypto';
import { zeroize } from './crypto';
import { SHARE_PREFIX, type DecodedShamirShare } from './types';

/**
 * Galois Field GF(2^8) with AES irreducible polynomial x^8 + x^4 + x^3 + x + 1 (0x11b)
 * and primitive generator 0x03 (order 255).
 */
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(function initGaloisFieldTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    // Multiply x by 3 (0x03 = x + 1) in GF(2^8) modulo 0x11b
    const xTimes2 = (x << 1) ^ (x & 0x80 ? 0x11b : 0);
    x = (xTimes2 ^ x) & 0xff;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

export function gfDiv(a: number, b: number): number {
  if (b === 0) {
    throw new Error('División por cero en GF(2^8)');
  }
  if (a === 0) return 0;
  return GF_EXP[GF_LOG[a] + 255 - GF_LOG[b]];
}

export interface RawShare {
  index: number; // 1..255
  data: Buffer;
}

/**
 * Splits a secret buffer into `totalShares` shares requiring `threshold` shares to reconstruct.
 */
export function splitSecret(
  secret: Uint8Array | Buffer,
  totalShares: number,
  threshold: number
): RawShare[] {
  if (secret.length === 0) {
    throw new Error('El secreto no puede estar vacío');
  }
  if (!Number.isInteger(totalShares) || !Number.isInteger(threshold)) {
    throw new Error('El total de fragmentos y el mínimo deben ser números enteros');
  }
  if (threshold < 2) {
    throw new Error('El mínimo debe ser al menos 2');
  }
  if (totalShares < threshold) {
    throw new Error('El total de fragmentos debe ser igual o mayor que el mínimo');
  }
  if (totalShares > 255) {
    throw new Error('El total de fragmentos no puede superar 255');
  }

  const shares: RawShare[] = Array.from({ length: totalShares }, (_, idx) => ({
    index: idx + 1,
    data: Buffer.alloc(secret.length),
  }));

  const coeffs = Buffer.alloc(threshold - 1);
  try {
    for (let byteIdx = 0; byteIdx < secret.length; byteIdx++) {
      // Constant term is secret[byteIdx]; higher terms are cryptographically random
      crypto.randomFillSync(coeffs);

      for (let s = 0; s < totalShares; s++) {
        const x = shares[s].index;
        // Horner's method: evaluate polynomial from highest degree down to constant term
        let y = 0;
        for (let deg = threshold - 2; deg >= 0; deg--) {
          y = gfMul(y, x) ^ coeffs[deg];
        }
        y = gfMul(y, x) ^ secret[byteIdx];
        shares[s].data[byteIdx] = y;
      }
    }
  } finally {
    zeroize(coeffs);
  }

  return shares;
}

/**
 * Reconstructs the secret from K or more shares via Lagrange interpolation at x = 0 in GF(2^8).
 */
export function combineShares(shares: RawShare[]): Buffer {
  if (shares.length < 2) {
    throw new Error('Se necesitan al menos 2 fragmentos para reconstruir el secreto');
  }

  const secretLength = shares[0].data.length;
  if (secretLength === 0) {
    throw new Error('Los datos del fragmento no pueden estar vacíos');
  }

  const seenIndices = new Set<number>();
  for (const share of shares) {
    if (!Number.isInteger(share.index) || share.index < 1 || share.index > 255) {
      throw new Error(`Número de fragmento inválido: ${share.index}`);
    }
    if (seenIndices.has(share.index)) {
      throw new Error(`Hay un fragmento repetido: ${share.index}`);
    }
    if (share.data.length !== secretLength) {
      throw new Error('Todos los fragmentos deben tener el mismo tamaño');
    }
    seenIndices.add(share.index);
  }

  // Precompute Lagrange basis polynomials L_j(0) for each share j
  const lagrangeAtZero = new Uint8Array(shares.length);
  for (let j = 0; j < shares.length; j++) {
    let numerator = 1;
    let denominator = 1;
    const xj = shares[j].index;

    for (let m = 0; m < shares.length; m++) {
      if (m === j) continue;
      const xm = shares[m].index;
      // At x = 0: (0 - xm) / (xj - xm) = xm / (xj ^ xm) in GF(2^8)
      numerator = gfMul(numerator, xm);
      denominator = gfMul(denominator, xj ^ xm);
    }

    lagrangeAtZero[j] = gfDiv(numerator, denominator);
  }

  const result = Buffer.alloc(secretLength);
  for (let byteIdx = 0; byteIdx < secretLength; byteIdx++) {
    let acc = 0;
    for (let j = 0; j < shares.length; j++) {
      acc ^= gfMul(shares[j].data[byteIdx], lagrangeAtZero[j]);
    }
    result[byteIdx] = acc;
  }

  return result;
}

function computeShareChecksum(payloadB64Url: string): string {
  return crypto
    .createHash('sha256')
    .update(`${SHARE_PREFIX}:${payloadB64Url}`)
    .digest('hex')
    .slice(0, 16);
}

/**
 * Encodes a Shamir share with vault metadata and a SHA-256 integrity checksum
 * into a compact string suitable for QR codes or `.share` files.
 */
export function encodeShareString(share: DecodedShamirShare): string {
  const payloadB64Url = Buffer.from(JSON.stringify(share), 'utf8').toString('base64url');
  const checksum = computeShareChecksum(payloadB64Url);
  return `${SHARE_PREFIX}:${payloadB64Url}:${checksum}`;
}

/**
 * Parses and validates the checksum of an encoded Shamir share string.
 */
export function decodeShareString(rawInput: string): DecodedShamirShare {
  const trimmed = rawInput.trim();
  const parts = trimmed.split(':');
  if (parts.length !== 3 || parts[0] !== SHARE_PREFIX) {
    throw new Error('Formato de fragmento inválido. Debe comenzar con AEGIS-SHARE-V1.');
  }

  const [, payloadB64Url, providedChecksum] = parts;
  const expectedChecksum = computeShareChecksum(payloadB64Url);
  const providedBuf = Buffer.from(providedChecksum, 'utf8');
  const expectedBuf = Buffer.from(expectedChecksum, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    throw new Error('El fragmento está corrupto o incompleto (la suma de verificación no coincide).');
  }

  const parsed = JSON.parse(Buffer.from(payloadB64Url, 'base64url').toString('utf8')) as DecodedShamirShare;
  if (
    parsed.format !== SHARE_PREFIX ||
    !parsed.vaultId ||
    typeof parsed.index !== 'number' ||
    typeof parsed.threshold !== 'number' ||
    typeof parsed.totalShares !== 'number' ||
    typeof parsed.recoveryVersion !== 'number' ||
    !parsed.data
  ) {
    throw new Error('Metadatos de fragmento inválidos.');
  }

  return parsed;
}
