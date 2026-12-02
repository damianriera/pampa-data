// Saves a file from disk to a key-value store. Small files go through the SDK (buffer, built-in retries);
// big files are streamed from disk with a client that never retries on its own (a consumed stream cannot be resent),
// and we retry with a fresh stream instead.
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';

export const STREAM_ABOVE_BYTES = 8 * 1048576;

/**
 * Returns save(key, path, contentType, bytes) -> public URL.
 * store: an SDK KeyValueStore; client: an ApifyClient with maxRetries 0 (null when running locally).
 */
export function makeSaver(store, client, { retries = 3, baseDelayMs = 2000 } = {}) {
    return async (key, path, contentType, bytes) => {
        if (!client || bytes <= STREAM_ABOVE_BYTES) {
            await store.setValue(key, await readFile(path), { contentType });
        } else {
            for (let attempt = 0; ; attempt++) {
                try {
                    await client.keyValueStore(store.id).setRecord(
                        { key, value: createReadStream(path), contentType },
                        { timeoutSecs: Math.max(300, Math.ceil(bytes / 1048576) * 6) },
                    );
                    break;
                } catch (err) {
                    if (attempt >= retries) throw err;
                    await new Promise((r) => setTimeout(r, baseDelayMs * 2 ** attempt));
                }
            }
        }
        return store.getPublicUrl(key);
    };
}
