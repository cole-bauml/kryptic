const ITERATIONS = 600_000;
const encoder = new TextEncoder();
const toBase64Url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const fromBase64Url = (text) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - text.length % 4) % 4)), c => c.charCodeAt(0));

async function derive(passphrase, salt) {
  if (passphrase.length < 12 || passphrase.length > 256) throw new Error('Use a vault passphrase that is at least 12 characters long.');
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function encryptVault(entries, existingSalt) {
  const salt = existingSalt ? fromBase64Url(existingSalt) : crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derive(window.__krypticPassphrase, salt);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode('kryptic-vault-v1') }, key, encoder.encode(JSON.stringify(entries)));
  return { format: 'kryptic-aes-gcm-v1', salt: toBase64Url(salt), iv: toBase64Url(iv), ciphertext: toBase64Url(ciphertext), kdf: 'PBKDF2-SHA-256', iterations: ITERATIONS };
}

export async function decryptVault(envelope, passphrase) {
  const key = await derive(passphrase, fromBase64Url(envelope.salt));
  const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64Url(envelope.iv), additionalData: encoder.encode('kryptic-vault-v1') }, key, fromBase64Url(envelope.ciphertext));
  const parsed = JSON.parse(new TextDecoder().decode(plaintext));
  if (!Array.isArray(parsed) || parsed.length > 10_000) throw new Error('Vault data is not valid.');
  return parsed;
}

export function clearPassphrase() { window.__krypticPassphrase = ''; }
