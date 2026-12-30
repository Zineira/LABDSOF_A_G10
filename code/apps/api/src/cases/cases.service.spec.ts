import { NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/session-token.js';
import type {
  FoundItemForGuard,
  FoundItemsService,
} from '../found-items/found-items.service.js';
import type { LostItemsService } from '../lost-items/lost-items.service.js';
import { CasesService } from './cases.service.js';
import type { DeskConfirmationsService } from './desk-confirmations.service.js';
import type { LostReportOwners } from './lost-report-owners.js';
import type { ValidatedSuggestions } from './validated-suggestions.js';

const guard: AuthUser = { id: 'guard-1', role: 'GUARD', name: 'Rosa Santos' };

const foundItem: FoundItemForGuard = {
  id: 'item-1',
  custodyCode: 'OBJ-K7Q4MZ',
  status: 'IN_CUSTODY',
  category: 'carregadores',
  description: 'Carregador branco',
  location: 'B201',
  foundAt: new Date('2026-12-01T10:30:00.000Z'),
  dropOffPoint: { id: 'bloco-b', name: 'Bloco B', openingHours: '9h–18h' },
  privateDetails: { marks: 'Autocolante azul' },
  version: 0,
  createdAt: new Date('2026-12-01T11:00:00.000Z'),
};

const lostReport = {
  id: 'lost-1',
  description: 'Carregador de portátil',
  location: 'B201',
  timeDescription: 'ontem à tarde',
  details: 'Tem um autocolante',
  createdAt: new Date('2026-12-01T18:00:00.000Z'),
};

function setup() {
  const suggestions = { findByCaseCode: vi.fn() };
  const owners = { ofLostReport: vi.fn().mockResolvedValue(null) };
  const lostItems = { findOne: vi.fn().mockResolvedValue(lostReport) };
  const foundItems = { findForGuard: vi.fn().mockResolvedValue(foundItem) };
  const confirmations = { approvalOf: vi.fn().mockResolvedValue(null) };
  const audit = { recordRead: vi.fn().mockResolvedValue(undefined) };
  const service = new CasesService(
    suggestions as unknown as ValidatedSuggestions,
    owners as unknown as LostReportOwners,
    lostItems as unknown as LostItemsService,
    foundItems as unknown as FoundItemsService,
    confirmations as unknown as DeskConfirmationsService,
    audit as unknown as AuditService,
  );
  return {
    service,
    suggestions,
    owners,
    lostItems,
    foundItems,
    confirmations,
    audit,
  };
}

describe('CasesService', () => {
  it('opens the case by its code, with the lost report next to the item', async () => {
    const { service, suggestions, owners, foundItems } = setup();
    suggestions.findByCaseCode.mockResolvedValue({
      suggestionId: 'sug-1',
      caseCode: 'K7Q-4MZ',
      lostReportId: 'lost-1',
      foundItemId: 'item-1',
    });
    owners.ofLostReport.mockResolvedValue({ name: 'Marta Silva' });

    const opened = await service.open('K7Q-4MZ', guard);

    expect(foundItems.findForGuard).toHaveBeenCalledWith('item-1');
    expect(opened).toEqual({
      caseCode: 'K7Q-4MZ',
      suggestionId: 'sug-1',
      withoutNotice: false,
      lostReport: { ...lostReport, owner: { name: 'Marta Silva' } },
      foundItem,
      questions: ['Tem alguma marca, autocolante ou risco? Descreva-o.'],
      approval: null,
    });
  });

  it('answers 404 for a case code that does not exist', async () => {
    const { service, suggestions, foundItems } = setup();
    suggestions.findByCaseCode.mockResolvedValue(null);

    await expect(service.open('NOPE', guard)).rejects.toThrow(
      NotFoundException,
    );
    expect(foundItems.findForGuard).not.toHaveBeenCalled();
  });

  it('opens a case without notice from an item, without a lost report', async () => {
    const { service, lostItems } = setup();

    const opened = await service.openWithoutNotice('item-1', guard);

    expect(opened).toMatchObject({
      caseCode: null,
      suggestionId: null,
      withoutNotice: true,
      lostReport: null,
      foundItem,
    });
    expect(opened.questions).toHaveLength(1);
    expect(lostItems.findOne).not.toHaveBeenCalled();
  });

  it('records in the audit that the guard saw the private details (US-03)', async () => {
    const { service, suggestions, audit } = setup();
    suggestions.findByCaseCode.mockResolvedValue({
      suggestionId: 'sug-1',
      caseCode: 'K7Q-4MZ',
      lostReportId: 'lost-1',
      foundItemId: 'item-1',
    });

    await service.open('K7Q-4MZ', guard);
    await service.openWithoutNotice('item-1', guard);

    expect(audit.recordRead).toHaveBeenNthCalledWith(1, {
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: guard,
      foundItemId: foundItem.id,
      targetId: 'sug-1',
    });
    expect(audit.recordRead).toHaveBeenNthCalledWith(2, {
      action: 'PRIVATE_DETAILS_VIEWED',
      actor: guard,
      foundItemId: foundItem.id,
    });
  });

  it('records nothing when the case does not exist', async () => {
    const { service, suggestions, audit } = setup();
    suggestions.findByCaseCode.mockResolvedValue(null);

    await expect(service.open('NOPE', guard)).rejects.toThrow(
      NotFoundException,
    );
    expect(audit.recordRead).not.toHaveBeenCalled();
  });

  it('brings the approval of the item that is waiting for the handover (US-24)', async () => {
    const { service, confirmations } = setup();
    const approval = {
      id: 'confirmation-1',
      caseCode: null,
      withoutNotice: true,
      identityCheck: 'ISEP_CARD',
      createdAt: new Date('2026-12-04T10:00:00.000Z'),
    };
    confirmations.approvalOf.mockResolvedValue(approval);

    const opened = await service.openWithoutNotice('item-1', guard);

    expect(confirmations.approvalOf).toHaveBeenCalledWith('item-1');
    expect(opened.approval).toEqual(approval);
  });

  it('lets the 404 of an item that does not exist through', async () => {
    const { service, foundItems } = setup();
    foundItems.findForGuard.mockRejectedValue(
      new NotFoundException('Objeto item-9 não encontrado'),
    );

    await expect(service.openWithoutNotice('item-9', guard)).rejects.toThrow(
      NotFoundException,
    );
  });
});
