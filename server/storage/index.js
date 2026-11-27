/**
 * SESSION STORE SELECTOR
 * ======================
 *
 * Exposes ONE `sessionStore` object to the rest of the server and hides which backend is behind it:
 *
 *   config.storage.backend = "firestore"  -> Google Cloud Firestore (production, Cloud Run)
 *   config.storage.backend = "file"       -> JSON files on disk (local development, default)
 *
 * The Firestore client is only created when that backend is selected, so local development works
 * without any Google Cloud credentials.
 *
 * Every method is logged at INFO with its parameters (project logging guideline). Note that the
 * logged parameters include the session record (learner name and transcript); treat server logs as
 * containing student data.
 *
 * Use cases
 * ---------
 *  - live/handler.js saves sessions through `sessionStore.save`.
 *  - admin/routes.js lists, reads and deletes sessions through the same object.
 */
import config from '../config.js';
import { info, traced } from '../logger.js';
import { createFileStore } from './fileStore.js';
import { createFirestoreStore } from './firestoreStore.js';

/**
 * Creates the backend selected in config.
 * @returns {{save: Function, list: Function, get: Function, remove: Function}} The raw store.
 */
function createBackend() {
  const { backend, collection, fileDir } = config.storage;
  info('storage', 'selecting session store', { backend, collection, fileDir });
  return backend === 'firestore' ? createFirestoreStore(collection) : createFileStore(fileDir);
}

const backend = createBackend();

/** The session store used across the server. */
export const sessionStore = {
  /** Saves a session record. @param {object} record Record from buildRecord. @returns {Promise<string>} New id. */
  save: traced('sessionStore.save', (record) => backend.save(record), 'storage'),
  /** Lists newest sessions. @param {number} limit Max records. @returns {Promise<object[]>} Records. */
  list: traced('sessionStore.list', (limit) => backend.list(limit), 'storage'),
  /** Reads one session. @param {string} id Session id. @returns {Promise<object|null>} Record or null. */
  get: traced('sessionStore.get', (id) => backend.get(id), 'storage'),
  /** Deletes one session. @param {string} id Session id. @returns {Promise<void>} */
  remove: traced('sessionStore.remove', (id) => backend.remove(id), 'storage'),
};
