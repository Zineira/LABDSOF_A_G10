/** Quem registou a perda, como o vigilante o vê no balcão para confirmar a identidade. */
export type LostReportOwner = { name: string };

/**
 * O dono de uma perda (F1). A identidade só aparece no balcão, quando a pessoa lá vai
 * (regra 6 do doc 04). A F1 dá a implementação (`OwnerNames`, EN-21).
 */
export abstract class LostReportOwners {
  /** `null` se a perda não tiver dono (por exemplo, registada sem conta). */
  abstract ofLostReport(lostReportId: string): Promise<LostReportOwner | null>;
}
