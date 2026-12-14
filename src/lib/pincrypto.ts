// Hash PIN dengan PBKDF2-SHA256 (WebCrypto). Butuh konteks aman (HTTPS atau localhost).
const ITERATIONS = 150_000;

const toHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

export const cryptoSupported = () => typeof globalThis.crypto !== "undefined" && !!globalThis.crypto.subtle;

export function newSalt(): string {
  const s = new Uint8Array(16);
  globalThis.crypto.getRandomValues(s);
  return toHex(s);
}

export async function hashPin(pin: string, saltHex: string): Promise<string> {
  const salt = new Uint8Array((saltHex.match(/../g) ?? []).map((h) => parseInt(h, 16)));
  const key = await globalThis.crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS }, key, 256);
  return toHex(new Uint8Array(bits));
}

/** Perbandingan string dengan waktu tetap. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
