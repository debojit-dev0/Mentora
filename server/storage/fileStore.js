/**
 * FILE SESSION STORE (local development)
 * ======================================
 *
 * Saves each session as a JSON file in `<dir>/sessions/<id>.json`. It exists so the whole feature
 * (saving, admin list, report detail, delete, CSV export) can be developed and tested on a laptop
 * without any cloud setup. On Cloud Run the Firestore store is used instead (storage/index.js picks
 * the backend from config.storage.backend).
 *
 * It implements the same interface as the Firestore store:
 *   save(record) -> id,  list(limit) -> records (newest first),  get(id) -> record|null,  remove(id).
 *
 * Safety: ids are validated against a strict pattern before they touch the filesystem, so a crafted id
 * such as "../../etc/passwd" can never escape the sessions folder.
 *
 * Note: Cloud Run's disk is temporary, so never use this backend in production.
 */
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { traced } from '../logger.js';

/** Ids we generate look like UUIDs; reject anything else. */
const ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Creates a file-backed store.
 * @param {string} dir Base directory (a "sessions" folder is created inside it).
 * @returns {{save: Function, list: Function, get: Function, remove: Function}} Store methods.
 */
export const createFileStore = traced('createFileStore', function createFileStore(dir) {
  const root = path.resolve(dir, 'sessions');

  /**
   * Makes sure the sessions folder exists.
   * @returns {Promise<void>}
   */
  const ensure = () => fs.mkdir(root, { recursive: true });

  /**
   * Resolves the file path for a validated id.
   * @param {string} id Session id.
   * @returns {string|null} Absolute file path, or null if the id is invalid.
   */
  const fileFor = (id) => (ID_PATTERN.test(String(id)) ? path.join(root, `${id}.json`) : null);

  return {
    async save(record) {
      await ensure();
      const id = crypto.randomUUID();
      await fs.writeFile(fileFor(id), JSON.stringify({ ...record, id }, null, 2));
      return id;
    },
    async list(limit) {
      await ensure();
      const names = (await fs.readdir(root)).filter((n) => n.endsWith('.json'));
      const docs = await Promise.all(names.map(async (n) => JSON.parse(await fs.readFile(path.join(root, n), 'utf8'))));
      return docs.sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, limit);
    },
    async get(id) {
      const file = fileFor(id);
      if (!file) return null;
      try {
        return JSON.parse(await fs.readFile(file, 'utf8'));
      } catch {
        return null;
      }
    },
    async remove(id) {
      const file = fileFor(id);
      if (file) await fs.rm(file, { force: true });
    },
  };
}, 'storage');
