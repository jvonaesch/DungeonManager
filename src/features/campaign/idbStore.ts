import { promisifyRequest, type UseStore } from 'idb-keyval';

/**
 * Like idb-keyval's `createStore`, but also adds the object store to a database that already exists without it.
 * idb-keyval only creates a store while it creates the database, so two stores in one database (`recent-campaigns`
 * and, for a while, `extensions` in `dungeon-manager`) broke whichever one was opened second: its reads and writes
 * failed with NotFoundError. This opens the database again one version up to add the store, and gives up its own
 * connection when another tab or store needs to upgrade. See docs/concepts/Campaign Vault.md#Recent campaigns
 */
export function createSafeStore(dbName: string, storeName: string): UseStore {
  let dbp: Promise<IDBDatabase> | undefined;

  const open = (version?: number): Promise<IDBDatabase> => {
    const request = version === undefined ? indexedDB.open(dbName) : indexedDB.open(dbName, version);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(storeName)) request.result.createObjectStore(storeName);
    };
    return promisifyRequest(request);
  };

  const getDB = (): Promise<IDBDatabase> => {
    if (dbp) return dbp;
    dbp = open().then((db) => {
      if (db.objectStoreNames.contains(storeName)) return db;
      const next = db.version + 1;
      db.close();
      return open(next);
    });
    dbp.then(
      (db) => {
        db.onclose = () => (dbp = undefined);
        // Another connection adds its store: let it, and open again on the next use.
        db.onversionchange = () => {
          db.close();
          dbp = undefined;
        };
      },
      () => (dbp = undefined),
    );
    return dbp;
  };

  return (txMode, callback) => getDB().then((db) => callback(db.transaction(storeName, txMode).objectStore(storeName)));
}
