/**
 * FIRESTORE SESSION STORE (Google Cloud)
 * ======================================
 *
 * Saves every learning session as a document in a Cloud Firestore collection, so reports are kept
 * safely in the cloud, survive restarts and deployments, and are shared by every Cloud Run instance.
 *
 * Authentication: none to configure. On Cloud Run the client uses the service's own identity
 * (Application Default Credentials), which only needs the "Cloud Datastore User" role on the project.
 *
 * Interface (same as the file store): save(record) -> id, list(limit) -> records newest first,
 * get(id) -> record|null, remove(id).
 *
 * Details
 * -------
 *  - `ignoreUndefinedProperties` is on because Firestore rejects `undefined` values.
 *  - Documents are ordered by `createdAtMs` (a number) so the admin list shows the newest first.
 *  - The document id is the Firestore auto id and is also stored inside the document as `id`.
 *  - A session document is small (transcript + report), far below Firestore's 1 MiB limit.
 *
 * Use cases
 * ---------
 *  - Production storage for the admin panel's learning reports.
 */
import { Firestore } from '@google-cloud/firestore';
import { info, traced } from '../logger.js';

/** Firestore auto ids are 20 alphanumeric characters; accept a safe superset. */
const ID_PATTERN = /^[A-Za-z0-9_-]{6,64}$/;

/**
 * Creates a Firestore-backed store.
 * @param {string} collection Name of the Firestore collection that holds sessions.
 * @returns {{save: Function, list: Function, get: Function, remove: Function}} Store methods.
 */
export const createFirestoreStore = traced('createFirestoreStore', function createFirestoreStore(collection) {
  const db = new Firestore({ ignoreUndefinedProperties: true });
  const col = db.collection(collection);
  info('storage', 'Firestore store ready', { collection });

  return {
    async save(record) {
      const ref = col.doc();
      await ref.set({ ...record, id: ref.id });
      return ref.id;
    },
    async list(limit) {
      const snap = await col.orderBy('createdAtMs', 'desc').limit(limit).get();
      return snap.docs.map((d) => d.data());
    },
    async get(id) {
      if (!ID_PATTERN.test(String(id))) return null;
      const doc = await col.doc(id).get();
      return doc.exists ? doc.data() : null;
    },
    async remove(id) {
      if (ID_PATTERN.test(String(id))) await col.doc(id).delete();
    },
  };
}, 'storage');
