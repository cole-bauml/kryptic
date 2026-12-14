import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { requireSession } from '../middleware/security.js';

const router = Router();
const envelope = z.object({
  format: z.literal('kryptic-aes-gcm-v1'), salt: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/),
  iv: z.string().regex(/^[A-Za-z0-9_-]{16,32}$/), ciphertext: z.string().min(24).max(6_000_000),
  kdf: z.literal('PBKDF2-SHA-256'), iterations: z.literal(600000)
}).strict();
router.use(requireSession);
router.get('/', async (req, res) => {
  const user = await User.findById(req.session.sub).select('+vault');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  if (!user.vault) return res.json({ vault: null });
  res.json({ vault: user.vault });
});
router.put('/', async (req, res) => {
  const parsed = envelope.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Encrypted vault format is invalid.' });
  const user = await User.findById(req.session.sub).select('+vault');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  const sentRevision = Number(req.get('if-match') || 0);
  const currentRevision = user.vault?.revision || 0;
  if (sentRevision !== currentRevision) return res.status(409).json({ error: 'Vault changed in another session. Reload before saving.', revision: currentRevision });
  user.vault = { ...parsed.data, revision: currentRevision + 1, updatedAt: new Date() };
  await user.save(); res.json({ ok: true, revision: user.vault.revision });
});
export default router;
