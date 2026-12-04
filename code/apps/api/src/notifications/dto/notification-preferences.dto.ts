import { IsBoolean } from 'class-validator';

/** Como o membro quer ser avisado (US-19). */
export class NotificationPreferencesDto {
  /** `true`: por email e na aplicação. `false`: só na aplicação. */
  @IsBoolean()
  email: boolean;
}
