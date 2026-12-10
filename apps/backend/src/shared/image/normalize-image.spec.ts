import { normalizeImage } from './normalize-image';
import { sharp } from './sharp';

const MAX_BYTES = 2 * 1024 * 1024;
const asDataUrl = (buffer: Buffer): string =>
  `data:image/webp;base64,${buffer.toString('base64')}`;
const picture = (width: number, height: number): Promise<Buffer> =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 200, g: 40, b: 40 },
    },
  })
    .webp()
    .toBuffer();
const sizeOf = async (dataUrl: string): Promise<[number, number]> => {
  const meta = await sharp(
    Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'),
  ).metadata();
  return [meta.width, meta.height];
};

describe('normalizeImage', () => {
  it('shrinks a large picture to the longest side and keeps the proportions', async () => {
    const result = await normalizeImage(
      asDataUrl(await picture(2000, 1000)),
      512,
      MAX_BYTES,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(await sizeOf(result.image)).toEqual([512, 256]);
  });

  it('does not enlarge a small picture', async () => {
    const result = await normalizeImage(
      asDataUrl(await picture(100, 80)),
      512,
      MAX_BYTES,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(await sizeOf(result.image)).toEqual([100, 80]);
  });

  it('refuses a picture that stays over the limit', async () => {
    const result = await normalizeImage(
      asDataUrl(await picture(300, 300)),
      512,
      10,
    );
    expect(result).toEqual({ ok: false, violation: 'IMAGE_TOO_LARGE' });
  });

  it('refuses nonsense behind the WebP prefix', async () => {
    const nonsense = asDataUrl(Buffer.from('this is not a picture at all'));
    expect(await normalizeImage(nonsense, 512, MAX_BYTES)).toEqual({
      ok: false,
      violation: 'IMAGE_FORMAT',
    });
  });

  it('refuses a data URL of another type', async () => {
    const png = `data:image/png;base64,${(await picture(10, 10)).toString('base64')}`;
    expect(await normalizeImage(png, 512, MAX_BYTES)).toEqual({
      ok: false,
      violation: 'IMAGE_FORMAT',
    });
  });

  it('lets the id of an app illustration through untouched', async () => {
    expect(await normalizeImage('avatar:fox', 512, MAX_BYTES)).toEqual({
      ok: true,
      image: 'avatar:fox',
    });
  });
});
