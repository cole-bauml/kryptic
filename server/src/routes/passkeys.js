import { Router } from "express";
import { z } from "zod";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { cookieOptions, requireSession } from "../middleware/security.js";
import { CLIENT_ORIGIN, WEBAUTHN_RP_ID } from "../config.js";

const router = Router();
const rpID = WEBAUTHN_RP_ID;
const origin = CLIENT_ORIGIN;
router.get('/', requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub).select('passkeys');
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  res.set('Cache-Control', 'no-store').json({ passkeys: (user.passkeys || []).map(p => ({ id: p.credentialId, createdAt: p.createdAt, deviceType: p.deviceType, backedUp: p.backedUp, transports: p.transports || [] })) });
});
function saveSession(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "15m",
    issuer: "kryptic-api",
    audience: "kryptic-web",
  });
  res.cookie("kryptic_session", token, cookieOptions());
}
router.post("/register/options", requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub);
  const options = await generateRegistrationOptions({
    rpName: "Kryptic",
    rpID,
    userID: new TextEncoder().encode(user.id),
    userName: user.email,
    userDisplayName: user.email,
    attestationType: "none",
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "required",
    },
    excludeCredentials: (user.passkeys || []).map((p) => ({
      id: p.credentialId,
      transports: p.transports,
    })),
  });
  user.passkeyChallenge = options.challenge;
  user.passkeyChallengeExpiresAt = new Date(Date.now() + 5 * 60_000);
  await user.save();
  res.set("Cache-Control", "no-store").json(options);
});
router.post("/register/verify", requireSession, async (req, res) => {
  const parsed = z
    .object({ credential: z.record(z.string(), z.unknown()) })
    .safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Passkey response is invalid." });
  const user = await User.findById(req.session.sub).select(
    "+passkeyChallenge +passkeyChallengeExpiresAt",
  );
  if (!user?.passkeyChallenge || user.passkeyChallengeExpiresAt < new Date())
    return res
      .status(400)
      .json({ error: "Passkey setup expired. Start again." });
  try {
    const result = await verifyRegistrationResponse({
      response: parsed.data.credential,
      expectedChallenge: user.passkeyChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
    if (!result.verified || !result.registrationInfo)
      return res.status(400).json({ error: "Passkey could not be verified." });
    const info = result.registrationInfo;
    user.passkeys.push({
      credentialId: info.credential.id,
      publicKey: Buffer.from(info.credential.publicKey),
      counter: info.credential.counter,
      transports: info.credential.transports || [],
      deviceType: info.credentialDeviceType,
      backedUp: info.credentialBackedUp,
    });
    user.passkeyChallenge = undefined;
    user.passkeyChallengeExpiresAt = undefined;
    await user.save();
    res.json({ ok: true });
  } catch {
    res.status(400).json({
      error: "Passkey could not be registered. Try again on this device.",
    });
  }
});
router.post("/login/options", async (req, res) => {
  const parsed = z
    .object({ email: z.string().email().max(254) })
    .safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Enter your account email first." });
  const user = await User.findOne({
    email: parsed.data.email.toLowerCase(),
  }).select("+passkeyChallenge +passkeyChallengeExpiresAt");
  if (!user?.passkeys?.length)
    return res.status(404).json({
      error: "No passkey is registered for this account. Use email sign-in.",
    });
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
    allowCredentials: user.passkeys.map((p) => ({
      id: p.credentialId,
      transports: p.transports,
    })),
  });
  user.passkeyChallenge = options.challenge;
  user.passkeyChallengeExpiresAt = new Date(Date.now() + 5 * 60_000);
  await user.save();
  res.set("Cache-Control", "no-store").json(options);
});
router.post("/login/verify", async (req, res) => {
  const parsed = z
    .object({
      email: z.string().email().max(254),
      credential: z.record(z.string(), z.unknown()),
    })
    .safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Passkey response is invalid." });
  const user = await User.findOne({
    email: parsed.data.email.toLowerCase(),
  }).select("+passkeyChallenge +passkeyChallengeExpiresAt");
  if (!user?.passkeyChallenge || user.passkeyChallengeExpiresAt < new Date())
    return res
      .status(401)
      .json({ error: "Passkey request expired. Try again." });
  try {
    const stored = user.passkeys.find(
      (p) => p.credentialId === parsed.data.credential.id,
    );
    if (!stored)
      return res.status(401).json({ error: "Passkey not recognized." });
    const result = await verifyAuthenticationResponse({
      response: parsed.data.credential,
      expectedChallenge: user.passkeyChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      credential: {
        id: stored.credentialId,
        publicKey: stored.publicKey,
        counter: stored.counter,
        transports: stored.transports,
      },
      requireUserVerification: true,
    });
    if (!result.verified)
      return res.status(401).json({ error: "Passkey was not verified." });
    stored.counter = result.authenticationInfo.newCounter;
    user.passkeyChallenge = undefined;
    user.passkeyChallengeExpiresAt = undefined;
    await user.save();
    saveSession(res, user);
    res.json({
      ok: true,
      email: user.email,
      hasVault: Boolean(
        await User.findById(user.id)
          .select("+vault")
          .then((u) => u.vault),
      ),
      onboardingComplete: user.onboardingComplete,
      onboardingStep: user.onboardingStep,
      totpEnabled: user.totpEnabled,
    });
  } catch {
    res
      .status(401)
      .json({ error: "Passkey sign-in failed. Try email sign-in." });
  }
});
router.delete("/:credentialId", requireSession, async (req, res) => {
  const user = await User.findById(req.session.sub);
  if (!user) return res.status(401).json({ error: 'Session expired.' });
  const before = user.passkeys.length;
  user.passkeys = user.passkeys.filter(
    (p) => p.credentialId !== req.params.credentialId,
  );
  if (user.passkeys.length === before) return res.status(404).json({ error: 'Passkey not found.' });
  await user.save();
  res.set('Cache-Control', 'no-store').json({ ok: true });
});
export default router;
