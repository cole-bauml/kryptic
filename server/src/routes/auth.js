import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { Resend } from 'resend';
import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import User from '../models/User.js';
import { cookieOptions, requireSession } from '../middleware/security.js';
import { equalHash, hashCode, issueCode, seal, unseal } from '../services/crypto.js';

const router = Router();
const emailSchema = z.string().email().max(254).transform(v => v.toLowerCase());
const resend = () => new Resend(process.env.RESEND_API_KEY);
const codeRequestLimit = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many email-code requests. Please wait a little while and try again.' }) });
const codeVerifyLimit = rateLimit({ windowMs: 15 * 60_000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many sign-in attempts. Please wait a little while and try again.' }) });
function signIn(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '15m', issuer: 'kryptic-api', audience: 'kryptic-web' });
  res.cookie('kryptic_session', token, cookieOptions());
}

router.post('/code', codeRequestLimit, async (req, res) => {
  const parsed = z.object({ email: emailSchema, intent: z.enum(['signup', 'login']) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a valid email address.' });
  const { email, intent } = parsed.data;
  let user = await User.findOne({ email }).select('+codeSentAt +codeAttempts');
  if (intent === 'signup' && user) return res.status(409).json({ error: 'An account already exists for this email. Choose sign in.' });
  if (intent === 'login' && !user) return res.status(404).json({ error: 'No account found. Choose create account.' });
  if (!user) user = new User({ email });
  if (user.codeSentAt && Date.now() - user.codeSentAt.getTime() < 45_000) return res.status(429).json({ error: 'Wait a moment before requesting another code.' });
  const code = issueCode();
  user.codeHash = hashCode(code); user.codeExpiresAt = new Date(Date.now() + 10 * 60_000); user.codeAttempts = 0; user.codeSentAt = new Date();
  await user.save();
  const sent = await resend().emails.send({ from: process.env.RESEND_FROM, to: email, subject: 'Your Kryptic sign-in code', text: `Your Kryptic verification code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.` });
  if (sent.error) return res.status(502).json({ error: 'Email delivery failed. Try again shortly.' });
  res.json({ ok: true, expiresInSeconds: 600, message: 'Check your email for a sign-in code.' });
});

router.post('/verify', codeVerifyLimit, async (req, res) => {
  const parsed = z.object({ email: emailSchema, code: z.string().regex(/^\d{8}$/), totp: z.string().regex(/^\d{6}$/).optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Check your email and code.' });
  const user = await User.findOne({ email: parsed.data.email }).select('+codeHash +codeExpiresAt +codeAttempts +totpSecret');
  if (!user || !user.codeHash || !user.codeExpiresAt || user.codeExpiresAt < new Date() || user.codeAttempts >= 5 || !equalHash(user.codeHash, hashCode(parsed.data.code))) {
    if (user) { user.codeAttempts = (user.codeAttempts || 0) + 1; await user.save(); }
    return res.status(401).json({ error: 'That code is invalid or expired.' });
  }
  if (user.totpEnabled) {
    if (!parsed.data.totp) return res.status(401).json({ error: 'Enter your authenticator app code.', needsTotp: true });
    const secret = unseal(user.totpSecret);
    const result = await verify({ token: parsed.data.totp, secret });
    if (!result.valid) return res.status(401).json({ error: 'That authenticator code is invalid.' });
  }
  user.codeHash = undefined; user.codeExpiresAt = undefined; user.codeAttempts = 0; await user.save();
  signIn(res, user); res.json({ ok: true, email: user.email, hasVault: Boolean(await User.findById(user.id).select('+vault').then(u => u.vault)), onboardingComplete: user.onboardingComplete, onboardingStep: user.onboardingStep, totpEnabled: user.totpEnabled });
});

router.get('/me', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub).select('email totpEnabled totpEnabledAt onboardingComplete onboardingStep +vault');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  res.json({ email: user.email, hasVault: Boolean(user.vault), vaultParams: user.vault ? { salt: user.vault.salt, kdf: user.vault.kdf, iterations: user.vault.iterations, revision: user.vault.revision } : null, totpEnabled: user.totpEnabled, totpEnabledAt: user.totpEnabledAt, onboardingComplete: user.onboardingComplete, onboardingStep: user.onboardingStep });
});

router.post('/onboarding/step', requireSession, async (req, res) => {
  const parsed = z.object({ step: z.literal('authenticator') }).strict().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Onboarding step is invalid.' });
  await User.findByIdAndUpdate(req.session.sub, { onboardingStep: parsed.data.step });
  res.json({ ok: true, step: parsed.data.step });
});

router.post('/onboarding/complete', requireSession, async (req, res) => {
  await User.findByIdAndUpdate(req.session.sub, { onboardingStep: 'done', onboardingComplete: true });
  res.json({ ok: true });
});

router.post('/logout', (req, res) => { res.clearCookie('kryptic_session', cookieOptions()); res.json({ ok: true }); });

router.post('/totp/setup', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub).select('+totpPending');
  if (user.totpEnabled) return res.status(409).json({ error: 'Authenticator app is already enabled.' });
  const secret = generateSecret(); user.totpPending = seal(secret); await user.save();
  const uri = generateURI({ issuer: 'Kryptic', label: user.email, secret });
  res.json({ secret, qrDataUrl: await QRCode.toDataURL(uri), warning: 'Save the recovery secret securely. It cannot be retrieved later.' });
});

router.post('/totp/confirm', requireSession, async (req, res) => {
  const body = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Enter a 6-digit code.' });
  const user = await User.findById(req.session.sub).select('+totpPending +totpSecret');
  if (!user?.totpPending) return res.status(400).json({ error: 'Start authenticator setup first.' });
  if (user.totpEnabled) return res.status(409).json({ error: 'An authenticator app is already enabled. Remove it before setting up another.' });
  const secret = unseal(user.totpPending);
  if (!(await verify({ token: body.data.code, secret })).valid) return res.status(401).json({ error: 'That code did not match.' });
  user.totpSecret = user.totpPending; user.totpPending = undefined; user.totpEnabled = true; user.totpEnabledAt = new Date(); await user.save();
  res.json({ ok: true, message: 'Authenticator app enabled.' });
});

router.post('/totp/disable', requireSession, async (req, res) => {
  const body = z.object({ code: z.string().regex(/^\d{6}$/) }).safeParse(req.body);
  if (!body.success) return res.status(400).json({ error: 'Enter a 6-digit code.' });
  const user = await User.findById(req.session.sub).select('+totpSecret');
  if (!user?.totpEnabled || !(await verify({ token: body.data.code, secret: unseal(user.totpSecret) })).valid) return res.status(401).json({ error: 'That authenticator code is invalid.' });
  user.totpEnabled = false; user.totpSecret = undefined; user.totpPending = undefined; user.totpEnabledAt = null; await user.save(); res.json({ ok: true });
});

export default router;
