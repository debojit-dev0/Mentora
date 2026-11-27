/**
 * ADMIN API CLIENT
 * ================
 *
 * The browser side of the admin API (server/admin/routes.js). It hides fetch details behind a few
 * functions and manages the admin token.
 *
 * Token handling
 * --------------
 * After a successful login the server returns a signed token. It is kept in `sessionStorage` (cleared
 * when the browser tab closes, never written to disk) and sent as `Authorization: Bearer <token>`. When
 * the server answers 401 (expired or wrong token) the stored token is removed and `AuthError` is thrown
 * so the panel can show the login screen again.
 *
 * Logging
 * -------
 * Calls are logged at INFO with their parameters EXCEPT `login`, which is not traced because its
 * parameter is the admin password.
 *
 * Use cases
 * ---------
 *  - AdminApp, AdminDashboard and SessionDetail call these functions; they never use fetch directly.
 */
import { CONFIG } from '../config.js';
import { info, traced } from '../lib/logger.js';

/** Thrown when the admin is not signed in (or the session expired). */
export class AuthError extends Error {}

/**
 * Reads the stored admin token.
 * @returns {string} The token or an empty string.
 */
export const getToken = () => sessionStorage.getItem(CONFIG.storage.adminTokenKey) || '';

/**
 * Removes the stored admin token (sign out).
 * @returns {void}
 */
export function clearToken() {
  sessionStorage.removeItem(CONFIG.storage.adminTokenKey);
}

/**
 * Sends a request to the admin API with the token attached.
 * @param {string} path Path after /api/admin.
 * @param {{method?: string, raw?: boolean}} [opts] HTTP method, and `raw` to get the Response (for downloads).
 * @returns {Promise<any>} Parsed JSON (or the Response when raw).
 */
async function request(path, { method = 'GET', raw = false } = {}) {
  const res = await fetch(`/api/admin${path}`, { method, headers: { Authorization: `Bearer ${getToken()}` } });
  if (res.status === 401) {
    clearToken();
    throw new AuthError('Please sign in again');
  }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Request failed (${res.status})`);
  return raw ? res : res.json();
}

/**
 * Signs in with the admin password and stores the token. Not traced: the argument is a password.
 * @param {string} password The admin password.
 * @returns {Promise<void>} Resolves when signed in; throws Error with a friendly message otherwise.
 */
export async function login(password) {
  const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Could not sign in');
  sessionStorage.setItem(CONFIG.storage.adminTokenKey, body.token);
  info('admin', 'signed in');
}

/**
 * Loads the list of session summaries (newest first).
 * @returns {Promise<object[]>} Session summaries.
 */
export const listSessions = traced('admin.listSessions', async function listSessions() {
  return (await request('/sessions')).sessions;
}, 'admin');

/**
 * Loads one full session (transcript and report).
 * @param {string} id Session id.
 * @returns {Promise<object>} The full record.
 */
export const getSession = traced('admin.getSession', (id) => request(`/sessions/${encodeURIComponent(id)}`), 'admin');

/**
 * Deletes one session permanently.
 * @param {string} id Session id.
 * @returns {Promise<void>}
 */
export const deleteSession = traced('admin.deleteSession', async function deleteSession(id) {
  await request(`/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
}, 'admin');

/**
 * Downloads all session summaries as a CSV file.
 * @returns {Promise<void>} Resolves after the browser download starts.
 */
export const downloadCsv = traced('admin.downloadCsv', async function downloadCsv() {
  const res = await request('/export.csv', { raw: true });
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = 'mentora-sessions.csv';
  a.click();
  URL.revokeObjectURL(url);
}, 'admin');
