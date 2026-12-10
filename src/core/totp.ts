import crypto from 'node:crypto';
import { decodeBase32Bytes, parseTotpInput } from './totpParse';

export { parseTotpInput };
export type { TotpConfig } from './totpParse';

export interface TotpCodeResult {
  code: string;
  remainingSeconds: number;
  period: number;
}

export function decodeBase32(input: string): Buffer {
  return Buffer.from(decodeBase32Bytes(input));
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
