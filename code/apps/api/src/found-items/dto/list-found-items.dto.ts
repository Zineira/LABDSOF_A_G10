import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { FoundItemStatus } from '../../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Os filtros do inventário da portaria (US-26). Todos são opcionais. */
export class ListFoundItemsDto {
  @IsOptional()
  @IsEnum(FoundItemStatus, { message: 'Estado desconhecido' })
  status?: FoundItemStatus;

  /** ID da categoria (GET /categories). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  category?: string;

  /** Onde está guardado (GET /drop-off-points). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  dropOffPointId?: string;

  /** Parte do sítio onde foi encontrado, por exemplo "B2". */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  location?: string;

  /** Encontrado a partir deste dia (YYYY-MM-DD) ou instante (ISO 8601). */
  @IsOptional()
  @IsDateString({}, { message: 'A data "de" não é válida' })
  from?: string;

  /** Encontrado até este dia, inclusive (YYYY-MM-DD), ou até este instante. */
  @IsOptional()
  @IsDateString({}, { message: 'A data "até" não é válida' })
  to?: string;

  /** O código de custódia, inteiro ou só o início, por exemplo "OBJ-7K". */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  code?: string;
}
