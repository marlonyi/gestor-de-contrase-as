import { describe, expect, it } from 'vitest';
import { randomBytes } from '../src/core/crypto';
import {
  combineShares,
  decodeShareString,
  encodeShareString,
  gfDiv,
  gfMul,
  splitSecret,
} from '../src/core/shamir';
import { SHARE_PREFIX } from '../src/core/types';

describe('Shamir Secret Sharing GF(2^8)', () => {
  it('satisfies multiplicative inverse across all non-zero elements in GF(2^8)', () => {
    for (let a = 1; a <= 255; a++) {
      const inv = gfDiv(1, a);
      expect(gfMul(a, inv)).toBe(1);
    }
  });

  it('reconstructs exact 32-byte secret from any K-of-N subset (2-of-3 and 3-of-5)', () => {
    const secret = randomBytes(32);

    // 2 of 3
    const shares2of3 = splitSecret(secret, 3, 2);
    expect(combineShares([shares2of3[0], shares2of3[1]]).equals(secret)).toBe(true);
    expect(combineShares([shares2of3[0], shares2of3[2]]).equals(secret)).toBe(true);
    expect(combineShares([shares2of3[1], shares2of3[2]]).equals(secret)).toBe(true);

    // 3 of 5 — test multiple distinct combinations
    const shares3of5 = splitSecret(secret, 5, 3);
    const combos = [
      [0, 1, 2],
      [0, 2, 4],
      [1, 3, 4],
      [2, 3, 4],
      [4, 0, 1], // out of order
    ];
    for (const [a, b, c] of combos) {
      const recovered = combineShares([shares3of5[a], shares3of5[b], shares3of5[c]]);
      expect(recovered.equals(secret)).toBe(true);
    }

    // Fewer than K shares (2 of 3-of-5) must NOT reconstruct the secret
    const wrong = combineShares([shares3of5[0], shares3of5[1]]);
    expect(wrong.equals(secret)).toBe(false);
  });

  it('encodes and decodes share strings with checksum integrity protection', () => {
    const payload = {
      format: SHARE_PREFIX,
      vaultId: 'vault-123',
      vaultName: 'Personal',
      recoveryVersion: 2,
      threshold: 2,
      totalShares: 3,
      index: 1,
      data: randomBytes(32).toString('base64'),
    };

    const encoded = encodeShareString(payload);
    expect(encoded.startsWith(`${SHARE_PREFIX}:`)).toBe(true);

    const decoded = decodeShareString(encoded);
    expect(decoded).toEqual(payload);

    // Tamper 1 character in encoded string
    const tampered = encoded.slice(0, -1) + (encoded.endsWith('a') ? 'b' : 'a');
    expect(() => decodeShareString(tampered)).toThrow(/corrupto|checksum/i);
  });
});
