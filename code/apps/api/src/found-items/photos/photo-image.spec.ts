import {
  detectPhotoType,
  readOrientation,
  stripMetadata,
} from './photo-image.js';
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

  it('keeps only the orientation of the EXIF, so a photo taken upright shows upright', () => {
    const photo = jpeg({ orientation: 6 });

    const clean = stripMetadata(photo, 'image/jpeg');

    expect(clean.toString('latin1')).not.toContain('GPS 41.1780');
    const app1 = clean.indexOf(Buffer.from([0xff, 0xe1]));
    expect(app1).toBeGreaterThan(0);
    expect(readOrientation(clean.subarray(app1 + 4))).toBe(6);
  });

  it('keeps the colour profile (APP2)', () => {
    const clean = stripMetadata(jpeg({ icc: true }), 'image/jpeg');

    expect(clean.toString('latin1')).toContain('ICC_PROFILE');
  });

  it('cuts what comes after the end of the image, such as the video of a motion photo', () => {
    const photo = jpeg({ trailer: 'ftypmp42 video da foto com movimento' });

    const clean = stripMetadata(photo, 'image/jpeg');

    expect(clean.equals(jpeg())).toBe(true);
    expect(clean.subarray(-2).equals(Buffer.from([0xff, 0xd9]))).toBe(true);
  });

  it('reads no orientation from an EXIF without one, or broken', () => {
    expect(readOrientation(Buffer.from('Exif\0\0nada', 'latin1'))).toBeNull();
    expect(readOrientation(Buffer.alloc(3))).toBeNull();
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
