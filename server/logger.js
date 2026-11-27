/**
 * LOGGING UTILITIES
 * =================
 *
 * This file provides the structured, info-level logging used across the whole
 * server. The project guidelines require that:
 *   1. every function call is logged at INFO level together with its parameters, and
 *   2. every GenAI call is logged with all its parameters and outputs,
 *      with any inline (binary / base64) data stripped.
 *
 * Features
 * --------
 *  - `info(scope, message, data)`   Write one INFO log line (ISO timestamp, scope, JSON payload).
 *  - `error(scope, message, data)`  Same but for errors.
 *  - `sanitize(value)`              Deep-copies a value for logging: strips inline data
 *                                   (any object that has both `data` and `mimeType`), replaces
 *                                   Buffers / typed arrays by a size marker, hides heavy
 *                                   runtime objects (sockets, clients) and survives cycles.
 *  - `traced(name, fn)`             Higher-order helper: returns a function that logs
 *                                   "CALL name" with its (sanitised) arguments, then runs `fn`.
 *                                   Works for sync and async functions and preserves `this`.
 *
 * Use cases
 * ---------
 *  - Debugging a live session: follow the sequence of CALL lines and GENAI lines.
 *  - Auditing what prompt / config was sent to Gemini and what came back.
 *  - Keeping logs safe and small: base64 audio never ends up in the logs.
 *
 * High-frequency events (microphone / speaker audio frames) are NOT logged one by one
 * by default; see genaiLogging.js, which aggregates them (configurable in config.js).
 */
/** Class names of heavy runtime objects that must never be serialised. */
const OPAQUE_CLASSES = new Set(['WebSocket', 'Socket', 'IncomingMessage', 'Server', 'GoogleGenAI', 'Live', 'Models', 'Session', 'Express']);

/**
 * Returns the current time as an ISO string used to prefix every log line.
 * @returns {string} ISO-8601 timestamp.
 */
function stamp() {
  return new Date().toISOString();
}

/**
 * Makes any value safe and compact to log: strips inline data, summarises binary
 * buffers, hides heavy runtime objects and breaks circular references.
 * @param {*} value Value to sanitise.
 * @param {WeakSet<object>} [seen] Internal set used to detect cycles.
 * @param {number} [depth] Internal recursion depth guard.
 * @returns {*} A JSON-serialisable copy of the value.
 */
export function sanitize(value, seen = new WeakSet(), depth = 0) {
  if (value === null || value === undefined) return value;
  const type = typeof value;
  if (type === 'function') return `<function ${value.name || 'anonymous'}>`;
  if (type !== 'object') return value;
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return `<binary ${value.byteLength} bytes>`;
  if (depth > 10) return '<max-depth>';
  if (seen.has(value)) return '<circular>';
  const className = value.constructor?.name;
  if (OPAQUE_CLASSES.has(className)) return `<${className}>`;
  seen.add(value);
  if (Array.isArray(value)) return value.map((v) => sanitize(v, seen, depth + 1));
  const out = {};
  const isInlineBlob = 'mimeType' in value && 'data' in value;
  for (const [key, val] of Object.entries(value)) {
    if (key === 'data' && isInlineBlob) {
      out[key] = `<inline data stripped: ${typeof val === 'string' ? `${val.length} chars` : 'binary'}>`;
    } else {
      out[key] = sanitize(val, seen, depth + 1);
    }
  }
  return out;
}

/**
 * Formats and prints a single log line.
 * @param {'INFO'|'ERROR'} level Severity label.
 * @param {string} scope Short module name, e.g. "live" or "report".
 * @param {string} message Human readable message.
 * @param {*} [data] Optional structured payload (will be sanitised).
 * @returns {void}
 */
function write(level, scope, message, data) {
  const payload = data === undefined ? '' : ` ${JSON.stringify(sanitize(data))}`;
  const line = `${stamp()} ${level.padEnd(5)} [${scope}] ${message}${payload}`;
  (level === 'ERROR' ? console.error : console.log)(line);
}

/**
 * Logs an INFO line.
 * @param {string} scope Module name.
 * @param {string} message Message text.
 * @param {*} [data] Optional structured payload.
 * @returns {void}
 */
export function info(scope, message, data) {
  write('INFO', scope, message, data);
}

/**
 * Logs an ERROR line.
 * @param {string} scope Module name.
 * @param {string} message Message text.
 * @param {*} [data] Optional structured payload.
 * @returns {void}
 */
export function error(scope, message, data) {
  write('ERROR', scope, message, data);
}

/**
 * Wraps a function so that each invocation is logged at INFO level with its
 * parameters before it runs (guideline: "log all function calls").
 * @template {Function} F
 * @param {string} name Name shown in the log, e.g. "buildReport".
 * @param {F} fn The function to wrap (sync or async).
 * @param {string} [scope] Module name shown in the log.
 * @returns {F} The wrapped function with identical behaviour.
 */
export function traced(name, fn, scope = 'call') {
  return function tracedFunction(...args) {
    info(scope, `CALL ${name}`, { args });
    return fn.apply(this, args);
  };
}

