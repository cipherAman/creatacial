// ─── Cryptographic Utilities ────────────────────────────
// Token encryption, password hashing, and secure random generation

import { createCipheriv, createDecipheriv, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const SALT_LENGTH = 32;
const DEV_FALLBACK_KEY = "creatacial-default-key-change-in-production!!";

let cachedSecret: string | undefined;
let cachedKeyPromise: Promise<Buffer> | null = null;
let warnedFallback = false;

function getEncryptionSecret(): string {
  const envKey = process.env.ENCRYPTION_KEY;
  if (envKey) return envKey;

  if (process.env.NODE_ENV === "production") {
    throw new Error("ENCRYPTION_KEY environment variable is required in production");
  }

  if (!warnedFallback) {
    warnedFallback = true;
    console.warn("[Crypto] ENCRYPTION_KEY is not set; using insecure development fallback key.");
  }
  return DEV_FALLBACK_KEY;
}

// ─── Password Hashing (scrypt) ──────────────────────────

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  const [saltHex, keyHex] = hash.split(":");
  if (!saltHex || !keyHex) return false;

  const salt = Buffer.from(saltHex, "hex");
  const storedKey = Buffer.from(keyHex, "hex");
  const derivedKey = (await scryptAsync(password, salt, 64)) as Buffer;

  if (derivedKey.length !== storedKey.length) return false;
  return timingSafeEqual(derivedKey, storedKey);
}

// ─── Token Encryption (AES-256-GCM) ────────────────────

async function getEncryptionKey(): Promise<Buffer> {
  const secret = getEncryptionSecret();
  if (!cachedKeyPromise || cachedSecret !== secret) {
    cachedSecret = secret;
    cachedKeyPromise = (scryptAsync(secret, "creatacial-salt", 32) as Promise<Buffer>).catch(
      (err) => {
        cachedKeyPromise = null;
        throw err;
      }
    );
  }
  return cachedKeyPromise;
}

export async function encrypt(plaintext: string): Promise<string> {
  const key = await getEncryptionKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();

  // Format: iv:authTag:encrypted
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted}`;
}

export async function decrypt(ciphertext: string): Promise<string> {
  const key = await getEncryptionKey();
  const [ivHex, authTagHex, encrypted] = ciphertext.split(":");

  if (!ivHex || !authTagHex || !encrypted) {
    throw new Error("Invalid ciphertext format");
  }

  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(authTagHex, "hex");
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
}

// ─── Token Generation ───────────────────────────────────

export function generateToken(length: number = 48): string {
  return randomBytes(length).toString("base64url");
}

export function generateId(): string {
  return randomBytes(16).toString("hex");
}
