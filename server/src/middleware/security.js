import jwt from 'jsonwebtoken';
import { CLIENT_ORIGIN, is_local_dev } from '../config.js';

export function requireSession(req, res, next) {
  const token = req.cookies?.kryptic_session;
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  try {
    req.session = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'], issuer: 'kryptic-api', audience: 'kryptic-web'
    });
    next();
  } catch {
    res.clearCookie('kryptic_session', cookieOptions());
    return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
  }
}

export function cookieOptions() {
  return { httpOnly: true, secure: !is_local_dev, sameSite: 'strict', path: '/', maxAge: 15 * 60 * 1000 };
}

export function originGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (req.path.startsWith('/api/extensions/') && /^chrome-extension:\/\/[a-p]{32}$/.test(origin || '') && (req.path === '/api/extensions/pair/redeem' || /^Bearer\s+/.test(req.get('authorization') || ''))) return next();
  if (!origin || origin !== CLIENT_ORIGIN) return res.status(403).json({ error: 'Request origin rejected.' });
  next();
}
