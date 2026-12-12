import Dexie, { type Table } from 'dexie';
import type { StoredCase, StoredPan } from './sanitize.js';

export type { StoredCase, StoredPan } from './sanitize.js';

export class RenScopeDatabase extends Dexie {
  pans!: Table<StoredPan, string>;
  cases!: Table<StoredCase, string>;

  constructor(name = 'renscope') {
    super(name);
    this.version(1).stores({
      pans: 'hash, savedAt, tampered',
      cases: 'id, panId, panHash, createdAt, updatedAt, tampered',
    });
  }
}

export const db = new RenScopeDatabase();
