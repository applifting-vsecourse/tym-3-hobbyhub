import { BadRequestException } from '@nestjs/common';
import { sharp } from './sharp';

/** Longest side, in pixels, of a profile photo; a cover or event photo may be wider. */
export const PHOTO_MAX_SIDE_PX = 512;
export const COVER_MAX_SIDE_PX = 1440;
const WEBP_QUALITY = 85;
const DATA_URL_PREFIX = 'data:image/';
const WEBP_PREFIX = 'data:image/webp;base64,';
// A decompression bomb is a tiny file with a huge canvas; refuse those before
// sharp allocates for them.
const MAX_INPUT_PIXELS = 50_000_000;

// The most a profile photo, cover or event photo may weigh after the conversion.
export const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

export type NormalizedImage =
  | { ok: true; image: string }
  | { ok: false; violation: 'IMAGE_FORMAT' | 'IMAGE_TOO_LARGE' };

/**
 * The server's own copy of what the browser promised to send: a picture that
 * decodes, at most `maxSidePx` on its longest side, as WebP within `maxBytes`.
 * Only a data URL is touched; the id of one of the app's illustrations passes
 * as it is. Whatever the client sent is decoded and written again, so a blob
 * that merely starts with the WebP prefix is refused (IMAGE_FORMAT).
 */
export async function normalizeImage(
  image: string,
  maxSidePx: number,
  maxBytes: number,
): Promise<NormalizedImage> {
  if (!image.startsWith(DATA_URL_PREFIX)) return { ok: true, image };
  if (!image.startsWith(WEBP_PREFIX)) {
    return { ok: false, violation: 'IMAGE_FORMAT' };
  }
  try {
    const source = Buffer.from(image.slice(WEBP_PREFIX.length), 'base64');
    const webp = await sharp(source, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize(maxSidePx, maxSidePx, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    if (webp.length > maxBytes) {
      return { ok: false, violation: 'IMAGE_TOO_LARGE' };
    }
    return { ok: true, image: `${WEBP_PREFIX}${webp.toString('base64')}` };
  } catch {
    return { ok: false, violation: 'IMAGE_FORMAT' };
  }
}

/** The same, answering 400 with the violation code as the profile does. */
export async function normalizedOrThrow(
  image: string,
  maxSidePx: number,
): Promise<string> {
  const result = await normalizeImage(image, maxSidePx, IMAGE_MAX_BYTES);
  if (!result.ok) throw new BadRequestException([result.violation]);
  return result.image;
}
