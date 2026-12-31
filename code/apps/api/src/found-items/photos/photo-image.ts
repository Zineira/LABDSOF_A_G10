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
 * modelo do telemóvel (NFR-02). A imagem em si não muda, e ficam só a rotação e o perfil
 * de cor, para a foto aparecer como foi tirada. Uma imagem que não se consegue
 * ler até ao fim dá erro, para não se guardar um ficheiro estragado.
 */
export function stripMetadata(data: Buffer, type: PhotoType): Buffer {
  return type === 'image/jpeg' ? stripJpeg(data) : stripPng(data);
}

// O APP0 (JFIF) e o APP2 (perfil de cor) ficam: sem eles, alguns leitores mostram a
// foto mal ou com outras cores. Do APP1 (EXIF) só fica a orientação. Os outros APPn
// (XMP, dados do fabricante, ...) e os comentários saem.
const KEEP = new Set([0xe0, 0xe2]);
const isMetadataMarker = (marker: number) =>
  (marker >= 0xe1 && marker <= 0xef) || marker === 0xfe;

function stripJpeg(data: Buffer): Buffer {
  const parts: Buffer[] = [data.subarray(0, 2)];
  let offset = 2;
  while (offset + 2 <= data.length) {
    if (data[offset] !== 0xff) throw new Error('JPEG inválido');
    const marker = data[offset + 1];
    // Fim da imagem: o que vier depois (o vídeo de uma «foto com movimento», por
    // exemplo) não é guardado.
    if (marker === 0xd9) {
      parts.push(data.subarray(offset, offset + 2));
      return Buffer.concat(parts);
    }
    if (offset + 4 > data.length) throw new Error('JPEG inválido');
    const length = data.readUInt16BE(offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > data.length) throw new Error('JPEG inválido');
    const segment = data.subarray(offset, end);
    if (marker === 0xe1) {
      const orientation = readOrientation(segment.subarray(4));
      if (orientation) parts.push(orientationSegment(orientation));
    } else if (!isMetadataMarker(marker) || KEEP.has(marker)) {
      parts.push(segment);
    }
    offset = end;
    // Depois do cabeçalho de cada scan vêm os dados da imagem, até ao marcador seguinte.
    // Num JPEG progressivo há vários scans, com tabelas entre eles.
    if (marker === 0xda) {
      const next = nextMarker(data, offset);
      parts.push(data.subarray(offset, next));
      offset = next;
    }
  }
  throw new Error('JPEG inválido');
}

/**
 * Onde acaba um bloco de dados da imagem: no primeiro 0xFF que não seja um byte
 * escapado (FF 00), um marcador de reinício (FF D0 a FF D7) ou enchimento (FF FF).
 */
function nextMarker(data: Buffer, from: number): number {
  for (let i = from; i + 1 < data.length; i++) {
    if (data[i] !== 0xff) continue;
    const next = data[i + 1];
    if (next === 0x00 || next === 0xff || (next >= 0xd0 && next <= 0xd7))
      continue;
    return i;
  }
  throw new Error('JPEG inválido');
}

/**
 * A orientação (1 a 8) do EXIF, que diz ao browser como rodar a foto. Os telemóveis
 * gravam a foto tirada ao alto deitada e põem a rotação aqui. `null` se não houver.
 */
export function readOrientation(exif: Buffer): number | null {
  if (exif.length < 14 || exif.toString('latin1', 0, 6) !== 'Exif\0\0') {
    return null;
  }
  const tiff = exif.subarray(6);
  const order = tiff.toString('latin1', 0, 2);
  if (order !== 'II' && order !== 'MM') return null;
  const u16 = (at: number) =>
    order === 'II' ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at);
  const u32 = (at: number) =>
    order === 'II' ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at);
  if (u16(2) !== 42) return null;
  const ifd = u32(4);
  if (ifd + 2 > tiff.length) return null;
  const count = u16(ifd);
  for (let n = 0; n < count; n++) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > tiff.length) return null;
    // Etiqueta 0x0112 (Orientation), do tipo SHORT, com o valor nos primeiros 2 bytes.
    if (u16(entry) === 0x0112 && u16(entry + 2) === 3) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

/** Um segmento EXIF só com a orientação, sem mais nada. */
function orientationSegment(orientation: number): Buffer {
  const body = Buffer.from([
    ...Buffer.from('Exif\0\0', 'latin1'),
    // TIFF big-endian, primeiro IFD logo a seguir ao cabeçalho
    0x4d,
    0x4d,
    0x00,
    0x2a,
    0x00,
    0x00,
    0x00,
    0x08,
    // uma entrada: Orientation (0x0112), SHORT, 1 valor
    0x00,
    0x01,
    0x01,
    0x12,
    0x00,
    0x03,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00,
    orientation,
    0x00,
    0x00,
    // sem mais IFDs
    0x00,
    0x00,
    0x00,
    0x00,
  ]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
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
