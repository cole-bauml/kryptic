import { createHmac, randomInt, timingSafeEqual, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export function issueCode() { return String(randomInt(0, 100_000_000)).padStart(8, '0'); }
export function hashCode(code) {
  return createHmac('sha256', process.env.AUTH_CODE_SECRET).update(code).digest('hex');
}
export function equalHash(a, b) {
  const left = Buffer.from(a || '', 'hex'); const right = Buffer.from(b || '', 'hex');
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}
export function seal(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(process.env.TOTP_ENCRYPTION_KEY, 'base64'), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return `${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${encrypted.toString('base64url')}`;
}
export function unseal(value) {
  const [iv, tag, body] = value.split('.');
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(process.env.TOTP_ENCRYPTION_KEY, 'base64'), Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
}
