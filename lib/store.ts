import { t } from "./strings";

/** The user's stickers and packs, kept in the browser's own database on this device. Nothing is synced anywhere. */

export type StickerRecord = {
  id: string;
  packId: string;
  name: string;
  emojis: string[];
  image: Blob;
  sound: Blob | null;
  durationMs: number;
  soundMs: number | null;
  createdAt: number;
};

export type PackRecord = {
  /** Also the identifier WhatsApp knows the pack by. */
  id: string;
  name: string;
  publisher: string;
  /** Raised on every change, so WhatsApp knows to read the pack again. */
  version: number;
  /** The version WhatsApp was last given, if the pack has been sent. */
  sentVersion?: number;
  /**
   * The identifier WhatsApp knows the category by now, when it is not [id]: a category WhatsApp already had is sent
   * again as a fresh pack under a new identifier (see exportIdentifier).
   */
  waId?: string;
  createdAt: number;
};

const DB_NAME = "sound-sticker-maker";
const PACKS = "packs";
const STICKERS = "stickers";

let opening: Promise<IDBDatabase> | null = null;

function database(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore(PACKS, { keyPath: "id" });
      db.createObjectStore(STICKERS, { keyPath: "id" }).createIndex("packId", "packId");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error(t.storage.cannotOpen));
  });
  return opening;
}

function run<T>(stores: string[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => IDBRequest<T> | void): Promise<T> {
  return database().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(stores, mode);
        const request = work(tx);
        tx.oncomplete = () => resolve((request ? request.result : undefined) as T);
        tx.onerror = () => reject(tx.error ?? new Error(t.storage.cannotSave));
        tx.onabort = () => reject(tx.error ?? new Error(t.storage.full));
      }),
  );
}

/** A short id that is also valid as a WhatsApp pack identifier and as a file name. */
export function newId(prefix: string): string {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return `${prefix}_${Date.now().toString(36)}${random[0]!.toString(36)}${random[1]!.toString(36)}`;
}

export async function listPacks(): Promise<PackRecord[]> {
  const packs = await run<PackRecord[]>([PACKS], "readonly", (tx) => tx.objectStore(PACKS).getAll());
  return packs.sort((a, b) => a.createdAt - b.createdAt);
}

export async function createPack(name: string): Promise<PackRecord> {
  const pack: PackRecord = { id: newId("pack"), name, publisher: t.stickers.defaultPublisher, version: 1, createdAt: Date.now() };
  await run([PACKS], "readwrite", (tx) => tx.objectStore(PACKS).put(pack));
  return pack;
}

/** The packs, creating the first one when there is none yet. */
export async function packsWithDefault(): Promise<PackRecord[]> {
  const packs = await listPacks();
  return packs.length > 0 ? packs : [await createPack(t.stickers.defaultPack)];
}

export async function updatePack(pack: PackRecord): Promise<PackRecord> {
  const next = { ...pack, version: pack.version + 1 };
  await run([PACKS], "readwrite", (tx) => tx.objectStore(PACKS).put(next));
  return next;
}

/** Notes that WhatsApp now has this version of the pack, under [identifier]. Does not count as a change. */
export async function markPackSent(pack: PackRecord, identifier: string): Promise<PackRecord> {
  const next = { ...pack, sentVersion: pack.version, waId: identifier };
  await run([PACKS], "readwrite", (tx) => tx.objectStore(PACKS).put(next));
  return next;
}

export async function deletePack(id: string): Promise<void> {
  const stickers = await listStickers(id);
  await run([PACKS, STICKERS], "readwrite", (tx) => {
    tx.objectStore(PACKS).delete(id);
    for (const sticker of stickers) tx.objectStore(STICKERS).delete(sticker.id);
  });
}

export async function listStickers(packId: string): Promise<StickerRecord[]> {
  const stickers = await run<StickerRecord[]>([STICKERS], "readonly", (tx) => tx.objectStore(STICKERS).index("packId").getAll(packId));
  return stickers.sort((a, b) => a.createdAt - b.createdAt);
}

export async function countStickers(): Promise<number> {
  return run<number>([STICKERS], "readonly", (tx) => tx.objectStore(STICKERS).count());
}

async function touchPack(packId: string, tx: IDBTransaction) {
  const store = tx.objectStore(PACKS);
  const request = store.get(packId);
  request.onsuccess = () => {
    const pack = request.result as PackRecord | undefined;
    if (pack) store.put({ ...pack, version: pack.version + 1 });
  };
}

export async function saveSticker(sticker: StickerRecord): Promise<void> {
  await run([PACKS, STICKERS], "readwrite", (tx) => {
    tx.objectStore(STICKERS).put(sticker);
    void touchPack(sticker.packId, tx);
  });
}

export async function deleteSticker(sticker: StickerRecord): Promise<void> {
  await run([PACKS, STICKERS], "readwrite", (tx) => {
    tx.objectStore(STICKERS).delete(sticker.id);
    void touchPack(sticker.packId, tx);
  });
}
