/** Código 2FA (RFC 6238) con WebCrypto. */
import { decodeBase32Bytes, parseTotpInput } from '../core/totpParse';

export async function totpCode(
  secretOrUri: string,
  timestampMs = Date.now()
): Promise<{ code: string; remainingSeconds: number }> {
  const config = parseTotpInput(secretOrUri);
  const period = config.period ?? 30;
  const digits = config.digits ?? 6;
  const hash = (config.algorithm ?? 'SHA1').replace('SHA', 'SHA-');
  const seconds = Math.floor(timestampMs / 1000);

  const counter = new Uint8Array(8);
  new DataView(counter.buffer).setBigUint64(0, BigInt(Math.floor(seconds / period)));

  const key = await crypto.subtle.importKey(
    'raw',
    new Uint8Array(decodeBase32Bytes(config.secret)),
    { name: 'HMAC', hash },
    false,
    ['sign']
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter));
  const offset = mac[mac.length - 1] & 0x0f;
  const binary = new DataView(mac.buffer).getUint32(offset) & 0x7fffffff;

  return {
    code: String(binary % 10 ** digits).padStart(digits, '0'),
    remainingSeconds: period - (seconds % period),
  };
}
