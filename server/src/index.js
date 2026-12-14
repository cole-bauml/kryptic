import 'dotenv/config';
import express from 'express';
import mongoose from 'mongoose';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import vaultRoutes from './routes/vault.js';
import aiRoutes from './routes/ai.js';
import passkeyRoutes from './routes/passkeys.js';
import extensionRoutes from './routes/extensions.js';
import { originGuard } from './middleware/security.js';
import { CLIENT_ORIGIN, is_local_dev } from './config.js';
import User from './models/User.js';

const required = ['MONGODB_URI', 'JWT_SECRET', 'AUTH_CODE_SECRET', 'TOTP_ENCRYPTION_KEY', 'RESEND_API_KEY', 'RESEND_FROM'];
for (const name of required) if (!process.env[name]) throw new Error(`Missing required environment variable: ${name}`);
for (const name of ['JWT_SECRET', 'AUTH_CODE_SECRET']) if (Buffer.byteLength(process.env[name]) < 32) throw new Error(`${name} must be at least 32 bytes`);
if (Buffer.from(process.env.TOTP_ENCRYPTION_KEY, 'base64').length !== 32) throw new Error('TOTP_ENCRYPTION_KEY must be a base64-encoded 32-byte key');

await mongoose.connect(process.env.MONGODB_URI, { autoIndex: is_local_dev });
const userCollectionName = User.collection.collectionName;
const userCollectionExists = await mongoose.connection.db
  .listCollections({ name: userCollectionName }, { nameOnly: true })
  .hasNext();
if (!userCollectionExists) {
  try {
    await mongoose.connection.db.createCollection(userCollectionName);
  } catch (error) {
    // Another server instance may have created it after the existence check.
    if (error.codeName !== 'NamespaceExists') throw error;
  }
}
const userIndexes = await User.collection.indexes();
const emailIndex = userIndexes.find(index => index.key?.email === 1);
if (emailIndex && !emailIndex.unique) throw new Error('The existing MongoDB email index must be unique. Resolve duplicate email accounts before changing the index.');
if (!emailIndex) await User.collection.createIndex({ email: 1 }, { unique: true });
const app = express();
app.disable('x-powered-by'); app.set('trust proxy', is_local_dev ? false : (process.env.TRUST_PROXY === '1' ? 1 : false));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' }, referrerPolicy: { policy: 'no-referrer' }, contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'self'"] } } }));
app.use(cors({ origin: (origin, callback) => callback(null, !origin || origin === CLIENT_ORIGIN || /^chrome-extension:\/\/[a-p]{32}$/.test(origin)), credentials: true, methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'If-Match', 'Authorization'] }));
app.use(originGuard); app.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }); app.use(express.json({ limit: '6mb', strict: true })); app.use(cookieParser());
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many account requests. Please wait a little while and try again.' }) }), authRoutes);
app.use('/api/vault', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }), vaultRoutes);
app.use('/api/ai', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false }), aiRoutes);
app.use('/api/passkeys', rateLimit({ windowMs: 15 * 60_000, limit: 40, standardHeaders: 'draft-8', legacyHeaders: false, handler: (_req, res) => res.status(429).json({ error: 'Too many passkey requests. Please wait a little while and try again.' }) }), passkeyRoutes);
app.use('/api/extensions', rateLimit({ windowMs: 15 * 60_000, limit: 600, standardHeaders: 'draft-8', legacyHeaders: false }), extensionRoutes);
app.get('/api/health', (_req, res) => res.set('Cache-Control', 'no-store').json({ ok: true }));
app.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, _next) => { console.error('Request failed', err?.name || 'Error'); res.status(500).json({ error: 'Request could not be completed.' }); });
const server = app.listen(Number(process.env.PORT || 4100), () => console.log(`Kryptic API listening on ${process.env.PORT || 4100}`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => mongoose.disconnect().finally(() => process.exit(0))));
