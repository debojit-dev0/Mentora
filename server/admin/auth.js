/**
 * ADMIN AUTHENTICATION
 * ====================
 *
 * Protects the admin panel (learning reports of every student) with one shared admin password.
 *
 * How it works
 * ------------
 *  1. The password comes from the ADMIN_PASSWORD environment variable (Secret Manager on Cloud Run).
 *     If it is empty the admin panel is DISABLED (every admin API call answers 503).
 *  2. POST /api/admin/login checks the password with a constant-time comparison (so response time leaks
 *     nothing) and, on success, returns a signed token.
 *  3. The token is `base64url({exp}).HMAC-SHA256` signed with a key derived from the password. It is
 *     stateless, so it is valid on every Cloud Run instance, expires after config.admin.tokenTtlMs and
 *     stops working immediately if the password is changed.
 *  4. Later requests send `Authorization: Bearer <token>`; `requireAdmin` verifies it.
 *  5. Failed logins are rate limited per IP address (config.admin.loginMaxAttempts per window) to stop
 *     password guessing.
 *
 * Logging note
 * ------------
 * Functions here deliberately do NOT use the generic `traced()` wrapper, because that logs every
 * argument and the arguments are passwords and tokens. They log only safe facts (success/failure, IP).
 *
 * Use cases
 * ---------
 *  - admin/routes.js uses `requireAdmin` for every endpoint except login.
 */
import crypto from 'crypto';
import config from '../config.js';
import { info } from '../logger.js';

/** Failed-login counters per IP: ip -> { count, resetAt }. */
const failures = new Map();

/**
 * Hashes a value to a fixed-size buffer so two values of any length can be compared safely.
 * @param {string} value Value to hash.
 * @returns {Buffer} SHA-256 digest.
 */
const sha = (value) => crypto.createHash('sha256').update(String(value)).digest();

/**
 * Returns the HMAC signing key derived from the admin password.
 * @returns {Buffer} Signing key.
 */
const signingKey = () => crypto.createHmac('sha256', 'mentora-admin-token-v1').update(config.admin.password).digest();

/**
 * Whether the admin panel is configured (an admin password exists).
 * @returns {boolean} True when ADMIN_PASSWORD is set.
 */
export function isAdminEnabled() {
  return Boolean(config.admin.password);
}

/**
 * Compares a submitted password with the real one in constant time.
 * @param {string} input Password typed by the admin.
 * @returns {boolean} True when it matches.
 */
export function passwordMatches(input) {
  return crypto.timingSafeEqual(sha(input), sha(config.admin.password));
}

/**
 * Creates a signed, expiring admin token.
 * @returns {{token: string, expiresAt: number}} The token and its expiry (ms since epoch).
 */
export function issueToken() {
  const expiresAt = Date.now() + config.admin.tokenTtlMs;
  const payload = Buffer.from(JSON.stringify({ exp: expiresAt })).toString('base64url');
  const sig = crypto.createHmac('sha256', signingKey()).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

/**
 * Verifies a token's signature and expiry.
 * @param {string} token Token from the Authorization header.
 * @returns {boolean} True when valid and not expired.
 */
export function verifyToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return false;
  const expected = crypto.createHmac('sha256', signingKey()).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now();
  } catch {
    return false;
  }
}

/**
 * Whether this IP may try to log in (not locked out by too many failures).
 * @param {string} ip Client IP address.
 * @returns {boolean} True when another attempt is allowed.
 */
export function loginAllowed(ip) {
  const f = failures.get(ip);
  if (!f || Date.now() > f.resetAt) return true;
  return f.count < config.admin.loginMaxAttempts;
}

/**
 * Records a failed login for an IP (starting a new window if needed).
 * @param {string} ip Client IP address.
 * @returns {void}
 */
export function recordFailure(ip) {
  const now = Date.now();
  const f = failures.get(ip);
  if (!f || now > f.resetAt) failures.set(ip, { count: 1, resetAt: now + config.admin.loginWindowMs });
  else f.count += 1;
  info('admin', 'failed admin login', { ip, attemptsInWindow: failures.get(ip).count });
}

/**
 * Clears the failure counter for an IP after a successful login.
 * @param {string} ip Client IP address.
 * @returns {void}
 */
export function clearFailures(ip) {
  failures.delete(ip);
}

/**
 * Express middleware: lets the request through only with a valid admin token.
 * @param {import('express').Request} req Request.
 * @param {import('express').Response} res Response.
 * @param {import('express').NextFunction} next Next handler.
 * @returns {void}
 */
export function requireAdmin(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!verifyToken(token)) return res.status(401).json({ error: 'Not signed in or session expired' });
  return next();
}
