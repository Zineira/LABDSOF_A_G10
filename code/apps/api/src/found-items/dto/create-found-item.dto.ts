import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Só o vigilante os vê; servem para as perguntas no balcão (US-21). */
export class PrivateDetailsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  marks?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  contents?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  serialNumber?: string;
}

/**
 * O que o vigilante preenche ao registar um objeto (US-08.1).
 * Os nomes seguem o contrato da api (`CreateFoundItem`, code/contracts/openapi/api.yaml).
 */
export class CreateFoundItemDto {
  /** ID da categoria (GET /categories), por exemplo "chaves". */
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  category: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  /** Onde foi encontrado: código do espaço (B201) ou texto livre. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  location?: string;

  /** Quando foi encontrado (ISO 8601). */
  @IsDateString()
  foundAt: string;

  /** Local onde fica guardado (GET /drop-off-points). */
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  dropOffPointId: string;

  // Opcionais ao registar: a US-34 lembra os registos a que faltam.
  @IsOptional()
  @ValidateNested()
  @Type(() => PrivateDetailsDto)
  privateDetails?: PrivateDetailsDto;

  /** Email de quem entregou, só se a pessoa quiser ficar registada (US-28). */
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  handedInByEmail?: string;
}
