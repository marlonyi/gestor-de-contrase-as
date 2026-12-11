/** Lectura de secretos TOTP (Base32 u otpauth://). Sin dependencias de Node. */
export interface TotpConfig {
  secret: string; // Base32 string
  digits?: number; // default 6
  period?: number; // default 30 seconds
  algorithm?: 'SHA1' | 'SHA256' | 'SHA512'; // default SHA1
  label?: string;
  issuer?: string;
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/**
 * Decodes an RFC 4648 Base32 string (case-insensitive, ignores spaces/hyphens/padding).
 */
export function decodeBase32Bytes(input: string): Uint8Array {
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

  return new Uint8Array(output);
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
      throw new Error('Solo se admiten direcciones otpauth://totp/...');
    }
    const secret = url.searchParams.get('secret');
    if (!secret) {
      throw new Error('La dirección otpauth:// no contiene el parámetro "secret".');
    }
    // Validate base32 immediately
    decodeBase32Bytes(secret);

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
  decodeBase32Bytes(trimmed);
  return {
    secret: trimmed.toUpperCase().replace(/[\s-]+/g, ''),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
  };
}
