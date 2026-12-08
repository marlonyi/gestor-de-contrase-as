import { describe, expect, it } from 'vitest';
import { decodeBase32, generateTotpCode, parseTotpInput } from '../src/core/totp';

describe('TOTP 2FA Engine (RFC 6238)', () => {
  // Official RFC 6238 SHA-1 test vector: ASCII "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
  const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

  it('matches official RFC 6238 test vectors', () => {
    const uri8 = `otpauth://totp/Test:user@example.com?secret=${RFC_SECRET}&digits=8&period=30&algorithm=SHA1`;
    expect(generateTotpCode(uri8, 59_000).code).toBe('94287082');
    expect(generateTotpCode(uri8, 1_111_111_109_000).code).toBe('07081804');

    // 6-digit default
    const res6 = generateTotpCode(RFC_SECRET, 59_000);
    expect(res6.code).toBe('287082');
    expect(res6.period).toBe(30);
    expect(res6.remainingSeconds).toBe(1);
  });

  it('parses raw Base32 (with spaces/lowercase) and otpauth:// URIs', () => {
    const parsedRaw = parseTotpInput('jbsw y3dp ehpk 3pxp');
    expect(parsedRaw.secret).toBe('JBSWY3DPEHPK3PXP');
    expect(parsedRaw.digits).toBe(6);

    const parsedUri = parseTotpInput(
      'otpauth://totp/GitHub:dev@example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&algorithm=SHA256&digits=6&period=30'
    );
    expect(parsedUri.issuer).toBe('GitHub');
    expect(parsedUri.algorithm).toBe('SHA256');
    expect(decodeBase32(parsedUri.secret).length).toBeGreaterThan(0);

    expect(() => parseTotpInput('NOT_VALID_BASE32_!@#')).toThrow();
  });
});
