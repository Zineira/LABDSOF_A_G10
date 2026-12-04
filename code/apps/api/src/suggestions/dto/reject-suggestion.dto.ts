import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RejectSuggestionDto {
  /**
   * Porque não corresponde. É obrigatório (contrato do EN-07), porque é o que diz à
   * avaliação da IA onde ela errou (EV-02). Sem dados pessoais.
   */
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
