import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const trimEach = ({ value }: { value: unknown }) =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

/**
 * O formulário da perda (US-31). Pede o mesmo que o assistente: o objeto, o local e a
 * hora. Os nomes seguem o contrato da api (`CreateLostItem`, code/contracts/openapi/api.yaml).
 */
export class CreateLostItemDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description: string;

  /** Códigos de espaço do catálogo (B201), só o edifício (B) ou texto livre (US-30). */
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(200, { each: true })
  locations: string[];

  /** Só o edifício, vários espaços ou texto livre. */
  @IsOptional()
  @IsBoolean()
  approximateLocation?: boolean;

  /** Início do intervalo em que a pessoa diz ter perdido o objeto (ISO 8601). */
  @IsDateString({ strict: true })
  lostFrom: string;

  /** Fim do intervalo (ISO 8601). Não pode ser no futuro. */
  @IsDateString({ strict: true })
  lostTo: string;

  /** O que a pessoa acrescenta para descrever o objeto (cor, marca, autocolantes). */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  details?: string;
}
