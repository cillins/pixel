import { randomBytes } from 'crypto';
import { ApiKeyCipher } from './api-key-cipher';

const TEST_KEY = randomBytes(32).toString('base64');

describe('ApiKeyCipher', () => {
  it('round-trips plaintext through encrypt/decrypt', () => {
    const cipher = new ApiKeyCipher(TEST_KEY);
    const cases = [
      'sk-fake-short',
      'a-much-longer-key-that-looks-like-anthropic-sk-ant-api03-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      'unicode-中文-key-测试',
      '',
    ];
    for (const pt of cases) {
      const ct = cipher.encrypt(pt);
      expect(ct).not.toBe(pt);
      expect(cipher.decrypt(ct)).toBe(pt);
    }
  });

  it('produces a different ciphertext each call (random IV)', () => {
    const cipher = new ApiKeyCipher(TEST_KEY);
    const a = cipher.encrypt('same-plaintext');
    const b = cipher.encrypt('same-plaintext');
    expect(a).not.toBe(b);
    expect(cipher.decrypt(a)).toBe('same-plaintext');
    expect(cipher.decrypt(b)).toBe('same-plaintext');
  });

  it('throws when constructed without a key', () => {
    const saved = process.env.USER_API_KEY_ENC_KEY;
    delete process.env.USER_API_KEY_ENC_KEY;
    try {
      expect(() => new ApiKeyCipher()).toThrow(/USER_API_KEY_ENC_KEY is not set/);
    } finally {
      if (saved !== undefined) process.env.USER_API_KEY_ENC_KEY = saved;
    }
  });

  it('throws when key decodes to the wrong length', () => {
    expect(() => new ApiKeyCipher(Buffer.from('short').toString('base64'))).toThrow(
      /must decode to 32 bytes/,
    );
    expect(() => new ApiKeyCipher(randomBytes(16).toString('base64'))).toThrow(
      /must decode to 32 bytes/,
    );
  });

  it('throws when decrypting with a different key', () => {
    const a = new ApiKeyCipher(TEST_KEY);
    const b = new ApiKeyCipher(randomBytes(32).toString('base64'));
    const ct = a.encrypt('secret');
    expect(() => b.decrypt(ct)).toThrow();
  });

  it('throws on tampered ciphertext (GCM auth tag mismatch)', () => {
    const cipher = new ApiKeyCipher(TEST_KEY);
    const ct = cipher.encrypt('secret');
    // Flip a bit in the middle (somewhere in the ciphertext portion).
    const buf = Buffer.from(ct, 'base64');
    buf[buf.length - 1] ^= 0x01;
    const tampered = buf.toString('base64');
    expect(() => cipher.decrypt(tampered)).toThrow();
  });

  it('throws on truncated ciphertext', () => {
    const cipher = new ApiKeyCipher(TEST_KEY);
    const ct = cipher.encrypt('secret');
    const buf = Buffer.from(ct, 'base64');
    const truncated = buf.subarray(0, 10).toString('base64');
    expect(() => cipher.decrypt(truncated)).toThrow(/too short/);
  });
});
