import crypto from 'node:crypto';

export interface TotpConfig {
  secret: string; // Base32 string
  digits?: number; // default 6
  period?: number; // default 30 seconds
  algorithm?: 'SHA1' | 'SHA256' | 'SHA512'; // default SHA1
  label?: string;
  issuer?: string;
}

export interface TotpCodeResult {
  code: string;
  remainingSeconds: number;
  period: number;
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decodes an RFC 4648 Base32 string (case-insensitive, ignores spaces/hyphens/padding).
 */
export function decodeBase32(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[\s=-]+/g, '');
  if (!cleaned) {
    throw new Error('El secreto TOTP Base32 está vacío.');
  }

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) {
      throw new Error(`Carácter Base32 inválido en el secreto TOTP: "${cleaned[i]}"`);
    }
    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  if (output.length === 0) {
    throw new Error('El secreto TOTP es demasiado corto.');
  }

  return Buffer.from(output);
}

/**
 * Parses either a raw Base32 secret or a standard `otpauth://totp/...` URI.
 */
export function parseTotpInput(rawInput: string): TotpConfig {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Secreto TOTP vacío.');
  }

  if (trimmed.toLowerCase().startsWith('otpauth://')) {
    const url = new URL(trimmed);
    if (url.host.toLowerCase() !== 'totp') {
      throw new Error('Solo se soportan URIs otpauth://totp/...');
    }
    const secret = url.searchParams.get('secret');
    if (!secret) {
      throw new Error('La URI otpauth:// no contiene el parámetro "secret".');
    }
    // Validate base32 immediately
    decodeBase32(secret);

    const digitsParam = Number(url.searchParams.get('digits') || '6');
    const periodParam = Number(url.searchParams.get('period') || '30');
    const algoParam = (url.searchParams.get('algorithm') || 'SHA1').toUpperCase();
    const algorithm: 'SHA1' | 'SHA256' | 'SHA512' =
      algoParam === 'SHA256' || algoParam === 'SHA512' ? algoParam : 'SHA1';

    return {
      secret: secret.toUpperCase().replace(/[\s-]+/g, ''),
      digits: digitsParam === 8 ? 8 : 6,
      period: Number.isFinite(periodParam) && periodParam >= 10 ? periodParam : 30,
      algorithm,
      issuer: url.searchParams.get('issuer') || undefined,
      label: decodeURIComponent(url.pathname.replace(/^\/+/, '')) || undefined,
    };
  }

  // Raw Base32 secret
  decodeBase32(trimmed);
  return {
    secret: trimmed.toUpperCase().replace(/[\s-]+/g, ''),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  };
}

/**
 * Generates an RFC 6238 TOTP code for the given secret/URI and timestamp (defaults to Date.now()).
 */
export function generateTotpCode(secretOrUri: string, timestampMs = Date.now()): TotpCodeResult {
  const config = parseTotpInput(secretOrUri);
  const period = config.period ?? 30;
  const digits = config.digits ?? 6;
  const algorithm = (config.algorithm ?? 'SHA1').toLowerCase();

  const key = decodeBase32(config.secret);
  const epochSeconds = Math.floor(timestampMs / 1000);
  const counter = Math.floor(epochSeconds / period);
  const remainingSeconds = period - (epochSeconds % period);

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);

  const hmac = crypto.createHmac(algorithm, key).update(counterBuf).digest();
  key.fill(0);

  // RFC 4226 dynamic truncation
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const modulo = 10 ** digits;
  const code = String(binaryCode % modulo).padStart(digits, '0');

  return {
    code,
    remainingSeconds,
    period,
  };
}
