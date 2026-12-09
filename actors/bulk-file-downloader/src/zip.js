// Builds one ZIP file on disk from downloaded files (ZIP64 when needed); compressed formats are stored as they are.
import { createWriteStream } from 'node:fs';
import yazl from 'yazl';

import { isCompressible } from './filetype.js';

export class ZipBuilder {
    constructor(path) {
        this.path = path;
        this.zip = new yazl.ZipFile();
        this.out = createWriteStream(path);
        this.done = new Promise((resolve, reject) => {
            this.out.on('close', resolve);
            this.out.on('error', reject);
            this.zip.outputStream.on('error', reject);
        });
        this.zip.outputStream.pipe(this.out);
        this.count = 0;
    }

    add(filePath, zipPath, ext, mtime = new Date()) {
        this.zip.addFile(filePath, zipPath, { compress: isCompressible(ext), mtime });
        this.count++;
    }

    /** Writes the central directory and waits until the ZIP is on disk. */
    async finish() {
        this.zip.end();
        await this.done;
    }
}
