// Fotos dos objetos (US-08.2): o tipo vem dos primeiros bytes, e não do nome do ficheiro
// nem do Content-Type que o browser envia, e os metadados saem antes de guardar.

export type PhotoType = 'image/jpeg' | 'image/png';

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** O tipo da imagem pelos primeiros bytes, ou `null` se não for JPEG nem PNG. */
export function detectPhotoType(data: Buffer): PhotoType | null {
  if (
    data.length > 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (data.length > 8 && data.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'image/png';
  }
  return null;
}

/**
 * Tira os metadados que a câmara junta à foto, como a localização GPS, a data e o
 * modelo do telemóvel (NFR-02). A imagem em si não muda. Uma imagem que não se consegue
 * ler até ao fim dá erro, para não se guardar um ficheiro estragado.
 */
export function stripMetadata(data: Buffer, type: PhotoType): Buffer {
  return type === 'image/jpeg' ? stripJpeg(data) : stripPng(data);
}

// Segmentos APP1 a APP15 (EXIF, XMP, ...) e comentários. O APP0 (JFIF) fica, porque
// alguns leitores precisam dele.
const isMetadataMarker = (marker: number) =>
  (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

function stripJpeg(data: Buffer): Buffer {
  const parts: Buffer[] = [data.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) throw new Error('JPEG inválido');
    const marker = data[offset + 1];
    // Início dos dados da imagem: daqui para a frente fica tudo igual.
    if (marker === 0xda) {
      parts.push(data.subarray(offset));
      return Buffer.concat(parts);
    }
    const length = data.readUInt16BE(offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > data.length) throw new Error('JPEG inválido');
    if (!isMetadataMarker(marker)) parts.push(data.subarray(offset, end));
    offset = end;
  }
  throw new Error('JPEG inválido');
}

// Blocos de texto e de EXIF do PNG. Os outros (a imagem, as cores) ficam.
const PNG_METADATA = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

function stripPng(data: Buffer): Buffer {
  const parts: Buffer[] = [data.subarray(0, 8)];
  let offset = 8;
  while (offset + 12 <= data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.toString('latin1', offset + 4, offset + 8);
    const end = offset + 12 + length;
    if (end > data.length) throw new Error('PNG inválido');
    if (!PNG_METADATA.has(type)) parts.push(data.subarray(offset, end));
    if (type === 'IEND') return Buffer.concat(parts);
    offset = end;
  }
  throw new Error('PNG inválido');
}
