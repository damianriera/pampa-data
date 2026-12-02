import sharp from 'sharp';

export const WEBP_MAX = 16383;

const TYPES = {
    png: { extension: 'png', contentType: 'image/png' },
    jpeg: { extension: 'jpg', contentType: 'image/jpeg' },
    webp: { extension: 'webp', contentType: 'image/webp' },
    pdf: { extension: 'pdf', contentType: 'application/pdf' },
};

/** Turns the browser's PNG/JPEG (or PDF) into the requested format and width. */
export async function encode(buffer, input) {
    const type = TYPES[input.format];
    if (input.format === 'pdf') return { ...type, format: 'pdf', buffer, width: null, height: null };

    const meta = await sharp(buffer).metadata();
    const needsWork = input.outputWidth || (input.format === 'webp') || (input.format === 'jpeg' && meta.format !== 'jpeg');
    if (!needsWork) return { ...type, format: input.format, buffer, width: meta.width, height: meta.height };

    // Very tall full-page shots can exceed sharp's default pixel limit; the browser already capped the height.
    let img = sharp(buffer, { limitInputPixels: false });
    let width = meta.width;
    let height = meta.height;
    if (input.outputWidth && input.outputWidth < width) {
        height = Math.round(height * (input.outputWidth / width));
        width = input.outputWidth;
    }
    // WebP cannot be taller than 16,383 px; very tall pages are scaled down to fit.
    if (input.format === 'webp' && height > WEBP_MAX) {
        width = Math.max(1, Math.floor(width * (WEBP_MAX / height)));
        height = WEBP_MAX;
    }
    if (width !== meta.width || height !== meta.height) img = img.resize({ width, height, fit: 'fill' });
    if (input.format === 'webp') img = img.webp({ quality: input.quality, effort: 3 });
    else if (input.format === 'jpeg') img = img.flatten({ background: '#ffffff' }).jpeg({ quality: input.quality, mozjpeg: true });
    else img = img.png({ compressionLevel: 8 });
    const { data, info } = await img.toBuffer({ resolveWithObject: true });
    return { ...type, format: input.format, buffer: data, width: info.width, height: info.height };
}
