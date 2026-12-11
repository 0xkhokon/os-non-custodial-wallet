// Encrypted vault: BIP39 mnemonic encrypted with a user password.
// WebCrypto AES-GCM-256 + PBKDF2-HMAC-SHA256 (600,000 iterations, random salt + IV).
// The ciphertext is the only thing ever stored (localStorage). The mnemonic and
// password never leave the device, are never logged, and are never sent anywhere.
// Argon2id note: WebCrypto has no Argon2; adding a WASM Argon2 dependency
// would grow the trusted code base and supply-chain surface. PBKDF2 at
// OWASP's recommended 600k iterations is kept instead, with a strong
// passphrase and unlock lockout (src/security.js) as the other layers.
// Revisit if WebCrypto ships a memory-hard KDF.

const ITERATIONS = 600_000;
const VAULT_KEY = "os-noncustodial-wallet:vault:v1";

const enc = new TextEncoder();
const dec = new TextDecoder();

function toB64(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

async function deriveKey(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptVault(mnemonic, password) {
  if (!password || password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const plain = enc.encode(mnemonic);
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  plain.fill(0); // best-effort wipe; JS strings themselves cannot be wiped
  return {
    version: 1,
    kdf: "PBKDF2-HMAC-SHA256",
    iterations: ITERATIONS,
    cipher: "AES-GCM-256",
    salt: toB64(salt),
    iv: toB64(iv),
    ciphertext: toB64(new Uint8Array(ciphertext)),
  };
}

export async function decryptVault(vault, password) {
  try {
    const key = await deriveKey(password, fromB64(vault.salt));
    const plaintext = new Uint8Array(await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(vault.iv) }, key, fromB64(vault.ciphertext)
    ));
    const phrase = dec.decode(plaintext);
    plaintext.fill(0); // best-effort wipe of the decrypted bytes
    return phrase;
  } catch {
    // AES-GCM authentication failure = wrong password (or corrupted vault).
    throw new Error("Wrong password. Please try again.");
  }
}

export function saveVault(vault) {
  localStorage.setItem(VAULT_KEY, JSON.stringify(vault));
}
export function loadVault() {
  try {
    const raw = localStorage.getItem(VAULT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
export function hasVault() {
  return loadVault() !== null;
}
// Note: there is intentionally no "remove wallet from this device"
// action in the UI. Auto-lock (src/autolock.js) clears keys from memory
// whenever the user leaves; the encrypted vault stays here until the
// user clears this site's browser storage themselves.
