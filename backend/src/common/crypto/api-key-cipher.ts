import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'crypto';

/**
 * Symmetric cipher for at-rest API keys. AES-256-GCM with a fresh 12-byte IV
 * per encryption. Storage format: base64( iv[12] || authTag[16] || ciphertext ).
 *
 * Self-describing — no key-version prefix. Rotation means: re-encrypt all
 * rows under the new key, swap the env var, restart. Not implemented; see
 * "Out of scope" in the BYOK plan.
 *
 * Reads `USER_API_KEY_ENC_KEY` from the environment on construction. The
 * key must decode to 32 bytes (base64). The constructor throws a clear
 * error if the env var is missing or the wrong size — we want the app to
 * fail at boot, not silently store plaintext.
 */
export class ApiKeyCipher {
  private readonly key: Buffer;

  constructor(envValue: string | undefined = process.env.USER_API_KEY_ENC_KEY) {
    if (!envValue) {
      throw new Error(
        'USER_API_KEY_ENC_KEY is not set. Generate one with: openssl rand -base64 32',
      );
    }
    const buf = Buffer.from(envValue, 'base64');
    if (buf.length !== 32) {
      throw new Error(
        `USER_API_KEY_ENC_KEY must decode to 32 bytes (got ${buf.length}). ` +
          'Generate one with: openssl rand -base64 32',
      );
    }
    this.key = buf;
  }

  encrypt(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const enc = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, enc]).toString('base64');
  }

  decrypt(payload: string): string {
    const buf = Buffer.from(payload, 'base64');
    if (buf.length < 12 + 16) {
      throw new Error('Ciphertext is too short');
    }
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const data = buf.subarray(28);
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(data),
      decipher.final(),
    ]).toString('utf8');
  }
}
