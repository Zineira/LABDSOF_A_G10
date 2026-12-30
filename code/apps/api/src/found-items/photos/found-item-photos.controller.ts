import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuditService } from '../../audit/audit.service.js';
import { CurrentUser, Roles } from '../../auth/decorators.js';
import type { AuthUser } from '../../auth/session-token.js';
import {
  FoundItemPhotosService,
  MAX_PHOTO_BYTES,
} from './found-item-photos.service.js';

/** O ficheiro como o multer o entrega, em memória (sem disco). */
type UploadedPhoto = { buffer: Buffer };

/** Fotos de um objeto (US-08.2). Como os detalhes privados: vigilante e administrador. */
@Roles('GUARD', 'ADMIN')
@Controller('found-items/:id/photos')
export class FoundItemPhotosController {
  constructor(
    private readonly photos: FoundItemPhotosService,
    private readonly audit: AuditService,
  ) {}

  /** Junta uma foto, em multipart/form-data no campo `photo`. */
  @Post()
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 },
    }),
  )
  add(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedPhoto | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    return this.photos.add(id, file?.buffer, user);
  }

  @Get()
  list(@Param('id', ParseUUIDPipe) id: string) {
    return this.photos.list(id);
  }

  /**
   * A imagem. Não fica em cache no browser nem em proxies, e o browser não tenta
   * adivinhar outro tipo. Ver a foto é ver um detalhe privado: fica na auditoria (US-03).
   */
  @Get(':photoId')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async content(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const photo = await this.photos.content(id, photoId);
    await this.audit.recordRead({
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: user,
      foundItemId: id,
      targetId: photoId,
      detail: 'photo',
    });
    return new StreamableFile(photo.data, { type: photo.contentType });
  }
}
