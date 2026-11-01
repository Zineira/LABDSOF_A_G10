import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

// Mesmo contrato do worker (apps/worker/src/chat/draft.ts).
export const KINDS = ['lost', 'found'] as const;
export const FIELDS = [
  'kind',
  'description',
  'location',
  'timeDescription',
  'details',
] as const;

export class ChatDraftDto {
  @IsOptional()
  @IsIn(KINDS)
  kind?: (typeof KINDS)[number];

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  location?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  timeDescription?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  details?: string;

  @IsOptional()
  @IsIn(FIELDS)
  asking?: (typeof FIELDS)[number];
}

export class ChatMessageDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ChatDraftDto)
  draft?: ChatDraftDto;
}
