import { Router } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User.js';
import { requireSession } from '../middleware/security.js';

const router = Router();
const hash = (token) => createHash('sha256').update(token).digest('hex');
const envelope = z.object({
  format: z.literal('kryptic-aes-gcm-v1'), salt: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
  iv: z.string().regex(/^[A-Za-z0-9_-]{16,32}$/), ciphertext: z.string().min(24).max(6_000_000),
  kdf: z.literal('PBKDF2-SHA-256'), iterations: z.literal(600000)
}).strict();

async function requireExtension(req, res, next) {
  const token = req.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return res.status(401).json({ error: 'Connect this extension to your Kryptic account.' });
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'kryptic-api', audience: 'kryptic-extension' });
    if (claims.scope !== 'vault:read-write' || typeof claims.jti !== 'string') return res.status(401).json({ error: 'Extension authorization is invalid.' });
    const user = await User.findById(claims.sub).select('+vault extensionSessions');
    const extension = user?.extensionSessions?.find(item => item.id === claims.jti && item.tokenHash === hash(token));
    if (!user || !extension) return res.status(401).json({ error: 'This extension session has been signed out.' });
    extension.lastUsedAt = new Date();
    await user.save();
    req.extensionUser = user;
    req.extensionId = claims.jti;
    next();
  } catch (error) {
    if (error?.name === 'JsonWebTokenError' || error?.name === 'TokenExpiredError') return res.status(401).json({ error: 'This extension session expired. Connect it again from the Kryptic website.' });
    next(error);
  }
}

router.get('/sessions', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub).select('extensionSessions');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  res.json({ extensions: (user.extensionSessions || []).map(item => ({ id: item.id, label: item.label, createdAt: item.createdAt, expiresAt: item.expiresAt, lastUsedAt: item.lastUsedAt })) });
});

router.post('/pair/code', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub).select('+extensionPairCodeHash +extensionPairCodeExpiresAt');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  const code = randomUUID() + randomUUID();
  user.extensionPairCodeHash = hash(code);
  user.extensionPairCodeExpiresAt = new Date(Date.now() + 2 * 60_000);
  await user.save();
  res.json({ code, expiresIn: 120 });
});

router.post('/pair/redeem', async (req, res) => {
  const parsed = z.object({ code: z.string().min(32).max(80), label: z.string().trim().min(1).max(80).default('Chromium browser') }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Pairing code is invalid.' });
  const user = await User.findOneAndUpdate(
    { extensionPairCodeHash: hash(parsed.data.code), extensionPairCodeExpiresAt: { $gt: new Date() } },
    { $unset: { extensionPairCodeHash: 1, extensionPairCodeExpiresAt: 1 } },
    { new: true }
  ).select('email extensionSessions');
  if (!user) return res.status(401).json({ error: 'Pairing code expired or already used. Start connection again from the Kryptic website.' });
  user.extensionSessions ||= [];
  if (user.extensionSessions.length >= 20) return res.status(409).json({ error: 'Remove an old extension session before adding another.' });
  const id = randomUUID();
  const token = jwt.sign({ sub: user.id, scope: 'vault:read-write' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '90d', issuer: 'kryptic-api', audience: 'kryptic-extension', jwtid: id });
  user.extensionSessions.push({ id, tokenHash: hash(token), label: parsed.data.label, createdAt: new Date(), expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60_000), lastUsedAt: null });
  await user.save();
  res.json({ token, extensionId: id, expiresIn: 90 * 24 * 60 * 60 });
});

router.delete('/sessions/:id', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub);
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  const before = user.extensionSessions?.length || 0;
  user.extensionSessions = (user.extensionSessions || []).filter(item => item.id !== req.params.id);
  if (before === user.extensionSessions.length) return res.status(404).json({ error: 'Extension session not found.' });
  await user.save();
  res.json({ ok: true });
});

router.delete('/session', requireExtension, async (req, res) => {
  req.extensionUser.extensionSessions = (req.extensionUser.extensionSessions || []).filter(item => item.id !== req.extensionId);
  await req.extensionUser.save();
  res.json({ ok: true });
});

router.get('/vault', requireExtension, async (req, res) => {
  if (!req.extensionUser.vault) return res.json({ vault: null });
  res.json({ vault: req.extensionUser.vault });
});

router.put('/vault', requireExtension, async (req, res) => {
  const parsed = envelope.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Encrypted vault format is invalid.' });
  const sentRevision = Number(req.get('if-match') || 0);
  const currentRevision = req.extensionUser.vault?.revision || 0;
  if (sentRevision !== currentRevision) return res.status(409).json({ error: 'Vault changed in another session. Reload before saving.', revision: currentRevision });
  req.extensionUser.vault = { ...parsed.data, revision: currentRevision + 1, updatedAt: new Date() };
  await req.extensionUser.save();
  res.json({ ok: true, revision: req.extensionUser.vault.revision });
});

export default router;
