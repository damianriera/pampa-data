// Turns any supported image into a PNG that Tesseract reads well: EXIF rotation applied, transparency on white,
// small images doubled (Tesseract needs letters about 20 px high; small non-integer factors only blur the text) and
// huge ones shrunk (time and memory).
import sharp from 'sharp';

export class PrepareError extends Error {}

export const UPSCALE_BELOW = 800; // longest side in pixels
export const MAX_SIDE = 5000;
export const MAX_OCR_PIXELS = 25e6;

/** The scale factor for an image of w x h, so that bounding boxes can be mapped back to the original pixels. */
export function scaleFor(width, height, { upscale = true } = {}) {
    const longest = Math.max(width, height);
    let scale = 1;
    if (upscale && longest < UPSCALE_BELOW) scale = 2;
    if (longest * scale > MAX_SIDE) scale = MAX_SIDE / longest;
    if (width * height * scale * scale > MAX_OCR_PIXELS) scale = Math.sqrt(MAX_OCR_PIXELS / (width * height));
    return scale;
}

export async function prepareImage(buffer, { maxMegapixels = 40, upscale = true } = {}) {
    let meta;
    try {
        meta = await sharp(buffer, { limitInputPixels: false }).metadata();
    } catch (err) {
        throw new PrepareError(`Could not read the image: ${err.message}`);
    }
    if (!meta.width || !meta.height) throw new PrepareError('Could not read the image size');
    if (meta.width * meta.height > maxMegapixels * 1e6) {
        const mp = Math.round((meta.width * meta.height) / 1e5) / 10;
        throw new PrepareError(`Image is ${mp} megapixels, above the ${maxMegapixels} MP limit (raise maxMegapixels to read it)`);
    }
    // EXIF orientations 5 to 8 swap width and height.
    const swap = (meta.orientation ?? 1) >= 5;
    const width = swap ? meta.height : meta.width;
    const height = swap ? meta.width : meta.height;
    const scale = scaleFor(width, height, { upscale });
    try {
        let img = sharp(buffer, { limitInputPixels: false, animated: false }).rotate().flatten({ background: '#ffffff' });
        if (scale !== 1) {
            img = img.resize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), {
                fit: 'fill',
                kernel: scale > 1 ? 'cubic' : 'lanczos3',
            });
        }
        const png = await img.png({ compressionLevel: 1 }).toBuffer();
        return { buffer: png, format: meta.format === 'heif' ? 'avif' : meta.format, width, height, scale };
    } catch (err) {
        throw new PrepareError(`Could not decode the image: ${err.message}`);
    }
}
