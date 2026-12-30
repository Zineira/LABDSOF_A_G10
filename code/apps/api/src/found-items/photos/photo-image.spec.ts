import { detectPhotoType, stripMetadata } from './photo-image.js';
import { jpeg, png } from '../../../test/support/photos.js';

describe('photo-image', () => {
  it('knows a JPEG and a PNG by their first bytes, not by the name', () => {
    expect(detectPhotoType(jpeg())).toBe('image/jpeg');
    expect(detectPhotoType(png())).toBe('image/png');
    expect(detectPhotoType(Buffer.from('<svg></svg>'))).toBeNull();
    expect(detectPhotoType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectPhotoType(Buffer.alloc(0))).toBeNull();
  });

  it('removes the EXIF of a JPEG, such as the GPS position, and keeps the image', () => {
    const photo = jpeg({ exif: 'GPS 41.1780 -8.6080' });

    const clean = stripMetadata(photo, 'image/jpeg');

    expect(photo.toString('latin1')).toContain('GPS 41.1780');
    expect(clean.toString('latin1')).not.toContain('GPS 41.1780');
    expect(clean.equals(jpeg())).toBe(true);
  });

  it('removes the text and EXIF blocks of a PNG and keeps the image', () => {
    const photo = png({ text: 'Author=Rosa' });

    const clean = stripMetadata(photo, 'image/png');

    expect(photo.toString('latin1')).toContain('Rosa');
    expect(clean.toString('latin1')).not.toContain('Rosa');
    expect(clean.equals(png())).toBe(true);
  });

  it('refuses an image that is cut short', () => {
    const photo = jpeg();
    expect(() => stripMetadata(photo.subarray(0, 10), 'image/jpeg')).toThrow(
      'JPEG inválido',
    );
    expect(() => stripMetadata(png().subarray(0, 20), 'image/png')).toThrow(
      'PNG inválido',
    );
  });
});
