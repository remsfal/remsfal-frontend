import { describe, it, expect, beforeAll, vi } from 'vitest';
import { createHash, webcrypto } from 'node:crypto';
import { createNonce, sha256Hex } from '@/helper/nonce';

describe('nonce helper', () => {
  beforeAll(() => {
    // jsdom may not provide WebCrypto (crypto.subtle) - fall back to the Node implementation
    if (!globalThis.crypto?.subtle) {
      vi.stubGlobal('crypto', webcrypto);
    }
  });

  it('creates a 32 byte nonce encoded as base64url without padding', () => {
    const nonce = createNonce();
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('creates a different nonce for every sign-in', () => {
    const nonces = new Set(Array.from({ length: 20 }, () => createNonce()));
    expect(nonces.size).toBe(20);
  });

  it('hashes with SHA-256 as lowercase hex (test vector "abc")', async () => {
    await expect(sha256Hex('abc')).resolves.toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('produces the same hash as the backend (SHA-256 of the UTF-8 bytes, hex)', async () => {
    const nonce = createNonce();
    const expected = createHash('sha256').update(nonce, 'utf8').digest('hex');
    await expect(sha256Hex(nonce)).resolves.toBe(expected);
  });
});
