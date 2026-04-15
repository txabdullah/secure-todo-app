/**
 * AES-256-CBC encryption helpers for data-at-rest.
 *
 * Design notes:
 *  - Each call to `encrypt` generates a fresh 16-byte IV. This is essential:
 *    reusing an IV under CBC leaks information about plaintext equality.
 *  - The stored payload is `iv:ciphertext` (both hex). Keeping the IV with the
 *    ciphertext is standard practice — it is not a secret, only the key is.
 *  - The key is read once at module load from `ENCRYPTION_KEY` (hex, 32 bytes).
 *    Startup fails loudly on misconfiguration rather than silently using a weak
 *    default.
 *
 * Why CBC and not GCM?
 *    CBC satisfies the spec. In production I would prefer AES-256-GCM because
 *    it adds authenticity (tamper detection) for free. See README trade-offs.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-cbc";
const IV_LENGTH = 16;
const KEY_LENGTH = 32;

function loadKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    throw new Error("ENCRYPTION_KEY is not set");
  }
  const key = Buffer.from(raw, "hex");
  if (key.length !== KEY_LENGTH) {
    throw new Error(
      `ENCRYPTION_KEY must be ${KEY_LENGTH} bytes (${KEY_LENGTH * 2} hex chars); got ${key.length}`,
    );
  }
  return key;
}

const KEY = loadKey();

export function encrypt(plaintext: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  return `${iv.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decrypt(payload: string): string {
  const [ivHex, dataHex] = payload.split(":");
  if (!ivHex || !dataHex) {
    throw new Error("Malformed encrypted payload");
  }
  const iv = Buffer.from(ivHex, "hex");
  const data = Buffer.from(dataHex, "hex");
  const decipher = createDecipheriv(ALGORITHM, KEY, iv);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}
