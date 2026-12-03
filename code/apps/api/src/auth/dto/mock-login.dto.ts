import { IsUUID } from 'class-validator';

export class MockLoginDto {
  @IsUUID()
  userId: string;
}
