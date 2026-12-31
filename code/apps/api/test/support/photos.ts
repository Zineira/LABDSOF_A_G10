import { deflateSync } from 'node:zlib';

// Imagens pequenas e válidas para os testes das fotos (US-08.2), feitas aqui para não
// haver ficheiros binários no repositório.

/**
 * Um JPEG mínimo (1×1). Pode levar um segmento EXIF com texto (`exif`) ou com a
 * orientação e uma posição GPS (`orientation`), um perfil de cor (`icc`) e bytes
 * depois do fim da imagem (`trailer`), como o vídeo de uma «foto com movimento».
 */
export function jpeg(
  options: {
    exif?: string;
    orientation?: number;
    icc?: boolean;
    trailer?: string;
  } = {},
): Buffer {
  const segment = (marker: number, body: Buffer) => {
    const head = Buffer.from([0xff, marker, 0, 0]);
    head.writeUInt16BE(body.length + 2, 2);
    return Buffer.concat([head, body]);
  };
  const jfif = segment(
    0xe0,
    Buffer.from([0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
  );
  const exif = options.exif
    ? [segment(0xe1, Buffer.from(`Exif\0\0${options.exif}`, 'latin1'))]
    : [];
  if (options.orientation) {
    // TIFF little-endian com uma entrada (Orientation) e um texto de GPS a seguir.
    const tiff = Buffer.alloc(26);
    tiff.write('II', 0, 'latin1');
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4);
    tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(0x0112, 10);
    tiff.writeUInt16LE(3, 12);
    tiff.writeUInt32LE(1, 14);
    tiff.writeUInt16LE(options.orientation, 18);
    const body = Buffer.concat([
      Buffer.from('Exif\0\0', 'latin1'),
      tiff,
      Buffer.from('GPS 41.1780 -8.6080', 'latin1'),
    ]);
    exif.push(segment(0xe1, body));
  }
  const icc = options.icc
    ? [segment(0xe2, Buffer.from('ICC_PROFILE\0\x01\x01perfil', 'latin1'))]
    : [];
  // Tabela de quantização, frame, tabela de Huffman e dados da imagem, de um JPEG 1×1.
  const image = Buffer.from(
    'ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432' +
      'ffc0000b080001000101011100' +
      'ffc4001f0000010501010101010100000000000000000102030405060708090a0b' +
      'ffda0008010100003f00d2cf20ffd9',
    'hex',
  );
  const trailer = options.trailer
    ? [Buffer.from(options.trailer, 'latin1')]
    : [];
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jfif,
    ...icc,
    ...exif,
    image,
    ...trailer,
  ]);
}

/** Um PNG mínimo (1×1, cinzento), com um bloco de texto quando se pede. */
export function png(options: { text?: string } = {}): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (data: Buffer) => {
    let c = 0xffffffff;
    for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, body: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(body.length);
    const typed = Buffer.concat([Buffer.from(type, 'latin1'), body]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(typed));
    return Buffer.concat([length, typed, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8; // 8 bits
  header[9] = 0; // cinzento
  const text = options.text
    ? [chunk('tEXt', Buffer.from(options.text.replace('=', '\0'), 'latin1'))]
    : [];
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...text,
    chunk('IDAT', deflateSync(Buffer.from([0, 0x80]))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
