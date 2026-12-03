import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectSuggestionDto {
  /** Porque não corresponde; fica para a avaliação da IA (EV-02). Sem dados pessoais. */
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
