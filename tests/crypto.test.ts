import { describe, expect, it } from 'vitest';
import {
  combinePasswordAndKeyfile,
  decryptAESGCM,
  deriveKEK,
  encryptAESGCM,
  generateKeyfileBytes,
  randomBytes,
  zeroize,
} from '../src/core/crypto';
import type { KdfParams } from '../src/core/types';

const TEST_KDF: KdfParams = {
  algorithm: 'argon2id',
  m: 1024, // fast for unit tests
  t: 1,
  p: 1,
  dkLen: 32,
};

describe('Crypto Core', () => {
  it('derives identical KEKs for same password + keyfile + salt, and different KEKs if keyfile changes by 1 bit', () => {
    const salt = randomBytes(32);
    const keyfile = generateKeyfileBytes();
    const alteredKeyfile = Buffer.from(keyfile);
    alteredKeyfile[0] ^= 0x01; // flip 1 bit

    const ikm1 = combinePasswordAndKeyfile('MiContraseñaSuperSegura!2026', keyfile);
    const ikm2 = combinePasswordAndKeyfile('MiContraseñaSuperSegura!2026', keyfile);
    const ikmAltered = combinePasswordAndKeyfile('MiContraseñaSuperSegura!2026', alteredKeyfile);
    const ikmNoKeyfile = combinePasswordAndKeyfile('MiContraseñaSuperSegura!2026', null);

    const kek1 = deriveKEK(ikm1, salt, TEST_KDF);
    const kek2 = deriveKEK(ikm2, salt, TEST_KDF);
    const kekAltered = deriveKEK(ikmAltered, salt, TEST_KDF);
    const kekNoKeyfile = deriveKEK(ikmNoKeyfile, salt, TEST_KDF);

    expect(kek1.equals(kek2)).toBe(true);
    expect(kek1.equals(kekAltered)).toBe(false);
    expect(kek1.equals(kekNoKeyfile)).toBe(false);
    expect(kek1.length).toBe(32);

    zeroize(ikm1, ikm2, ikmAltered, ikmNoKeyfile, kek1, kek2, kekAltered, kekNoKeyfile);
  });

  it('encrypts and decrypts with AES-256-GCM and rejects tampered ciphertext, authTag, or AAD', () => {
    const key = randomBytes(32);
    const plaintext = Buffer.from('secreto-ultraconfidencial-12345', 'utf8');
    const aad = Buffer.from('header-aad-v1', 'utf8');

    const { iv, ciphertext, authTag } = encryptAESGCM(key, plaintext, aad);
    expect(ciphertext.equals(plaintext)).toBe(false);

    const decrypted = decryptAESGCM(key, iv, ciphertext, authTag, aad);
    expect(decrypted.equals(plaintext)).toBe(true);

    // Tamper ciphertext
    const badCiphertext = Buffer.from(ciphertext);
    badCiphertext[0] ^= 0xff;
    expect(() => decryptAESGCM(key, iv, badCiphertext, authTag, aad)).toThrow();

    // Tamper AAD (prevents header/KDF downgrade attacks)
    const badAad = Buffer.from('header-aad-v2', 'utf8');
    expect(() => decryptAESGCM(key, iv, ciphertext, authTag, badAad)).toThrow();

    // Tamper authTag
    const badTag = Buffer.from(authTag);
    badTag[badTag.length - 1] ^= 0x01;
    expect(() => decryptAESGCM(key, iv, ciphertext, badTag, aad)).toThrow();
  });

  it('zeroizes sensitive buffers in place', () => {
    const buf = randomBytes(32);
    expect(buf.some((b) => b !== 0)).toBe(true);
    zeroize(buf);
    expect(buf.every((b) => b === 0)).toBe(true);
  });
});
