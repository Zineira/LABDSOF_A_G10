import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../../auth/session-token.js';
import type { FoundItemStatus } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  detectPhotoType,
  type PhotoType,
  stripMetadata,
} from './photo-image.js';

/** O maior ficheiro aceite: uma foto de telemóvel cabe com folga. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
/** Fotos por objeto: chegam para o objeto, a etiqueta e um pormenor. */
export const MAX_PHOTOS_PER_ITEM = 5;

// Depois da entrega, doação ou descarte, o objeto já não está na portaria.
const OPEN_STATUSES: FoundItemStatus[] = [
  'PENDING_CONFIRMATION',
  'IN_CUSTODY',
  'IN_CONFIRMATION',
];

/** O que se mostra de uma foto, sem os bytes. */
export type PhotoView = {
  id: string;
  contentType: PhotoType;
  size: number;
  createdAt: Date;
};

const VIEW = {
  id: true,
  contentType: true,
  size: true,
  createdAt: true,
} as const;

/**
 * Fotos dos objetos em custódia (US-08.2). Só o vigilante e o administrador lhes
 * chegam (o controller tem os papéis), e nunca saem da api: não há evento quando se
 * junta uma foto, e o worker e o modelo não as recebem (US-15, NFR-02).
 */
@Injectable()
export class FoundItemPhotosService {
  constructor(private readonly prisma: PrismaService) {}

  async add(
    foundItemId: string,
    data: Buffer | undefined,
    user: AuthUser,
  ): Promise<PhotoView> {
    if (!data?.length) {
      throw new BadRequestException('Junta uma foto no campo «photo».');
    }
    const type = detectPhotoType(data);
    if (!type) {
      throw new BadRequestException('A foto tem de ser JPEG ou PNG.');
    }
    let clean: Buffer;
    try {
      clean = stripMetadata(data, type);
    } catch {
      throw new BadRequestException('Não foi possível ler a foto.');
    }

    return this.prisma.$transaction(async (tx) => {
      // Bloqueia o objeto até ao fim da transação: dois envios ao mesmo tempo contam as
      // fotos um de cada vez, e não passam os dois do limite.
      await tx.$queryRaw`SELECT id FROM "cases"."found_items" WHERE id = ${foundItemId}::uuid FOR UPDATE`;
      const item = await tx.foundItem.findUnique({
        where: { id: foundItemId },
        select: { status: true, _count: { select: { photos: true } } },
      });
      if (!item) {
        throw new NotFoundException(`Objeto ${foundItemId} não encontrado`);
      }
      if (!OPEN_STATUSES.includes(item.status)) {
        throw new ConflictException(
          'O objeto já saiu da portaria: não se juntam mais fotos.',
        );
      }
      if (item._count.photos >= MAX_PHOTOS_PER_ITEM) {
        throw new ConflictException(
          `O objeto já tem ${MAX_PHOTOS_PER_ITEM} fotos.`,
        );
      }
      const photo = await tx.foundItemPhoto.create({
        data: {
          foundItemId,
          contentType: type,
          data: new Uint8Array(clean),
          size: clean.length,
          addedById: user.id,
        },
        select: VIEW,
      });
      return { ...photo, contentType: type };
    });
  }

  /** As fotos de um objeto, das mais antigas para as mais recentes. */
  async list(foundItemId: string): Promise<PhotoView[]> {
    const item = await this.prisma.foundItem.findUnique({
      where: { id: foundItemId },
      select: {
        photos: { select: VIEW, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!item) {
      throw new NotFoundException(`Objeto ${foundItemId} não encontrado`);
    }
    return item.photos as PhotoView[];
  }

  /** Os bytes de uma foto, só se for mesmo deste objeto. */
  async content(
    foundItemId: string,
    photoId: string,
  ): Promise<{ contentType: PhotoType; data: Buffer }> {
    const photo = await this.prisma.foundItemPhoto.findFirst({
      where: { id: photoId, foundItemId },
      select: { contentType: true, data: true },
    });
    if (!photo) {
      throw new NotFoundException(`Foto ${photoId} não encontrada`);
    }
    return {
      contentType: photo.contentType as PhotoType,
      data: Buffer.from(photo.data),
    };
  }
}
