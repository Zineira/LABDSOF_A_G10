import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/session-token.js';
import {
  type FoundItemForGuard,
  FoundItemsService,
} from '../found-items/found-items.service.js';
import { LostItemsService } from '../lost-items/lost-items.service.js';
import {
  type DeskApproval,
  DeskConfirmationsService,
} from './desk-confirmations.service.js';
import {
  type LostReportOwner,
  LostReportOwners,
} from './lost-report-owners.js';
import { suggestedQuestions } from './questions.js';
import { ValidatedSuggestions } from './validated-suggestions.js';

/** A perda como o vigilante a vê no balcão: com a identidade do dono (regra 6). */
export type DeskLostReport = {
  id: string;
  description: string;
  /** Do formulário (US-31): códigos de espaço, só o edifício ou texto livre. */
  locations: string[];
  approximateLocation: boolean;
  lostBetween: { from: Date; to: Date } | null;
  /** Do assistente, que ainda guarda o local e a hora em texto. */
  location: string | null;
  timeDescription: string | null;
  details: string | null;
  createdAt: Date;
  owner: LostReportOwner | null;
};

/**
 * O caso aberto no balcão (US-20). Com aviso, vem do código do caso; sem aviso, de um
 * objeto do inventário, e não tem código, sugestão nem perda. Se a posse do objeto já
 * foi aprovada, traz a aprovação, para se registar a entrega (US-24).
 */
export type DeskCase = {
  caseCode: string | null;
  suggestionId: string | null;
  withoutNotice: boolean;
  lostReport: DeskLostReport | null;
  foundItem: FoundItemForGuard;
  questions: string[];
  /** A posse aprovada do objeto, à espera da entrega, ou `null`. */
  approval: DeskApproval | null;
};

/**
 * Abre o caso no balcão (US-20, balcao.md). Só lê: o objeto só passa a «Em confirmação»
 * quando o vigilante aprova a posse (US-21), por isso abrir ou recarregar o caso não
 * muda nada.
 */
@Injectable()
export class CasesService {
  private readonly logger = new Logger(CasesService.name);

  constructor(
    private readonly suggestions: ValidatedSuggestions,
    private readonly owners: LostReportOwners,
    private readonly lostItems: LostItemsService,
    private readonly foundItems: FoundItemsService,
    private readonly confirmations: DeskConfirmationsService,
    private readonly audit: AuditService,
  ) {}

  /** Com aviso: a pessoa mostra o código do caso que recebeu (US-17). */
  async open(caseCode: string, guard: AuthUser): Promise<DeskCase> {
    const suggestion = await this.suggestions.findByCaseCode(caseCode);
    if (!suggestion) {
      throw new NotFoundException('Não há nenhum caso com esse código');
    }
    const [lostReport, foundItem, approval] = await Promise.all([
      this.lostReport(suggestion.lostReportId),
      this.foundItems.findForGuard(suggestion.foundItemId),
      this.confirmations.approvalOf(suggestion.foundItemId),
    ]);
    // O caso mostra os detalhes privados: fica na auditoria (US-03). Só IDs no log.
    await this.audit.recordRead({
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: guard,
      foundItemId: foundItem.id,
      targetId: suggestion.suggestionId,
    });
    this.logger.log(
      `Caso aberto no balcão pelo vigilante ${guard.id}: objeto ${foundItem.id}, sugestão ${suggestion.suggestionId}`,
    );
    return {
      caseCode: suggestion.caseCode,
      suggestionId: suggestion.suggestionId,
      withoutNotice: false,
      lostReport,
      foundItem,
      questions: suggestedQuestions(foundItem.privateDetails),
      approval,
    };
  }

  /** Sem aviso: o vigilante procura o objeto no inventário a partir do que a pessoa descreve. */
  async openWithoutNotice(
    foundItemId: string,
    guard: AuthUser,
  ): Promise<DeskCase> {
    const [foundItem, approval] = await Promise.all([
      this.foundItems.findForGuard(foundItemId),
      this.confirmations.approvalOf(foundItemId),
    ]);
    await this.audit.recordRead({
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: guard,
      foundItemId: foundItem.id,
    });
    this.logger.log(
      `Caso sem aviso aberto no balcão pelo vigilante ${guard.id}: objeto ${foundItem.id}`,
    );
    return {
      caseCode: null,
      suggestionId: null,
      withoutNotice: true,
      lostReport: null,
      foundItem,
      questions: suggestedQuestions(foundItem.privateDetails),
      approval,
    };
  }

  private async lostReport(id: string): Promise<DeskLostReport> {
    const [report, owner] = await Promise.all([
      this.lostItems.findOne(id),
      this.owners.ofLostReport(id),
    ]);
    return {
      id: report.id,
      description: report.description,
      locations: report.locations,
      approximateLocation: report.approximateLocation,
      lostBetween: report.lostBetween,
      location: report.location,
      timeDescription: report.timeDescription,
      details: report.details,
      createdAt: report.createdAt,
      owner,
    };
  }
}
