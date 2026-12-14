import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  codeHash: { type: String, select: false },
  codeExpiresAt: { type: Date, select: false },
  codeAttempts: { type: Number, default: 0, select: false },
  codeSentAt: { type: Date, select: false },
  vault: { type: mongoose.Schema.Types.Mixed, default: null, select: false },
  totpSecret: { type: String, select: false },
  totpPending: { type: String, select: false },
  passkeyChallenge: { type: String, select: false },
  passkeyChallengeExpiresAt: { type: Date, select: false },
  passkeys: [{ credentialId: String, publicKey: Buffer, counter: Number, transports: [String], deviceType: String, backedUp: Boolean, createdAt: { type: Date, default: Date.now } }],
  extensionSessions: [{ id: String, tokenHash: String, label: String, createdAt: { type: Date, default: Date.now }, expiresAt: Date, lastUsedAt: { type: Date, default: null } }],
  extensionPairCodeHash: { type: String, select: false },
  extensionPairCodeExpiresAt: { type: Date, select: false },
  totpEnabled: { type: Boolean, default: false },
  totpEnabledAt: { type: Date, default: null },
  onboardingComplete: { type: Boolean, default: false },
  onboardingStep: { type: String, enum: ['import', 'authenticator', 'done'], default: 'import' },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: false, versionKey: false, strict: 'throw' });

export default mongoose.models.User || mongoose.model('User', userSchema);
