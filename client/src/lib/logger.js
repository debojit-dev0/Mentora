/**
 * CLIENT LOGGING UTILITIES
 * ========================
 *
 * Browser-side counterpart of server/logger.js. The project guidelines ask for every function
 * call to be logged at INFO level with its parameters; this file provides:
 *
 *  - `info(scope, message, data)` : writes one `console.info` line (can be switched off in
 *                                   config.js -> logging.enabled).
 *  - `sanitize(value)`            : makes arguments safe to log (binary buffers become a size
 *                                   marker, DOM/Web API objects become their class name, cycles
 *                                   are broken) so audio data never floods the console.
 *  - `traced(name, fn, scope)`    : wraps a function so each call is logged with its arguments.
 *
 * Scope of tracing in the UI
 * --------------------------
 * Hooks, libraries and event handlers are traced. React component render functions are NOT
 * traced individually (they run on every state change, which would bury the useful lines);
 * their user-visible actions go through traced handlers instead.
 *
 * Use cases
 * ---------
 *  - Following a session in DevTools: connect -> messages -> finish -> report.
 *  - Reproducing bugs reported by testers.
 */
import { CONFIG } from '../config.js';

/**
 * Makes a value safe and compact to log.
 * @param {*} value Anything.
 * @param {WeakSet<object>} [seen] Internal cycle detector.
 * @param {number} [depth] Internal depth guard.
 * @returns {*} A loggable copy.
 */
export function sanitize(value, seen = new WeakSet(), depth = 0) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'function') return `<function ${value.name || 'anonymous'}>`;
  if (typeof value !== 'object') return value;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return `<binary ${value.byteLength} bytes>`;
  const name = value.constructor?.name;
  if (name && !['Object', 'Array'].includes(name)) return `<${name}>`;
  if (depth > 6) return '<max-depth>';
  if (seen.has(value)) return '<circular>';
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => sanitize(v, seen, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v, seen, depth + 1)]));
}

/**
 * Writes an INFO log line to the browser console.
 * @param {string} scope Module name, e.g. "socket".
 * @param {string} message Message text.
 * @param {*} [data] Optional structured payload.
 * @returns {void}
 */
export function info(scope, message, data) {
  if (!CONFIG.logging.enabled) return;
  if (data === undefined) console.info(`[${scope}] ${message}`);
  else console.info(`[${scope}] ${message}`, sanitize(data));
}

/**
 * Wraps a function so each call is logged with its parameters before running.
 * @template {Function} F
 * @param {string} name Name shown in the log.
 * @param {F} fn Function to wrap.
 * @param {string} [scope] Module name shown in the log.
 * @returns {F} Wrapped function with identical behaviour.
 */
export function traced(name, fn, scope = 'call') {
  return function tracedFunction(...args) {
    info(scope, `CALL ${name}`, { args });
    return fn.apply(this, args);
  };
}
