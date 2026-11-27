import { bankText, hasExtraInput, useDraft, type Draft } from '@/features/add/draft';
import { checkDraft, savedMessage } from '@/features/add/save';

const base: Draft = {
  sessionId: 'test',
  editingId: null,
  type: 'expense',
  expr: '45,50',
  categoryId: 'lunch',
  accountId: 'card',
  toAccountId: null,
  fee: 0,
  occurredAt: '2026-11-26T19:00',
  vendor: ' Lidl ',
  note: '',
  repeat: null,
  installments: null,
  recurringRuleId: null,
};

describe('checkDraft', () => {
  it('builds an expense input in bani with a trimmed vendor', () => {
    const check = checkDraft(base);
    expect(check).toEqual({
      ok: true,
      input: expect.objectContaining({
        type: 'expense',
        amount: 4550,
        vendorName: 'Lidl',
        fee: 0,
        toAccountId: null,
      }),
    });
  });

  it('evaluates calculator expressions', () => {
    const check = checkDraft({ ...base, expr: '45,50+18' });
    expect(check.ok && check.input.amount).toBe(6350);
  });

  it('rejects empty or non-positive amounts', () => {
    expect(checkDraft({ ...base, expr: '' })).toEqual({ ok: false, reason: 'amount' });
    expect(checkDraft({ ...base, expr: '5−10' })).toEqual({ ok: false, reason: 'amount' });
  });

  it('asks for a category for expenses and incomes', () => {
    expect(checkDraft({ ...base, categoryId: null })).toEqual({ ok: false, reason: 'category' });
  });

  it('validates transfer accounts and drops category/vendor', () => {
    const transfer = { ...base, type: 'transfer' as const, toAccountId: 'savings', fee: 250 };
    expect(checkDraft({ ...transfer, toAccountId: 'card' })).toEqual({ ok: false, reason: 'sameAccount' });
    expect(checkDraft({ ...transfer, toAccountId: null })).toEqual({ ok: false, reason: 'account' });
    const check = checkDraft(transfer);
    expect(check.ok && check.input).toMatchObject({ categoryId: null, vendorName: null, fee: 250 });
  });
});

describe('savedMessage', () => {
  it('matches the toast copy', () => {
    const check = checkDraft(base);
    if (!check.ok) throw new Error('expected ok');
    expect(savedMessage(check.input, 'Mâncare › Prânz', false)).toBe(
      'Cheltuială salvată · 45,50 lei · Mâncare › Prânz · Lidl',
    );
    expect(savedMessage({ ...check.input, type: 'income', vendorName: null }, 'Salariu', false)).toBe(
      'Venit salvat · 45,50 lei · Salariu',
    );
  });
});

describe('draft store', () => {
  beforeEach(() => useDraft.getState().reset({ ...base }));

  it('switching type clears an incompatible category', () => {
    useDraft.getState().setType('income');
    expect(useDraft.getState()).toMatchObject({ type: 'income', categoryId: null, expr: '45,50' });
  });

  it('switching to transfer collapses an operation to its result', () => {
    useDraft.getState().set({ expr: '45,50+18' });
    useDraft.getState().setType('transfer');
    expect(useDraft.getState().expr).toBe('63,5');
  });

  it('ignores operators on the transfer keypad', () => {
    useDraft.getState().setType('transfer');
    useDraft.getState().press('+');
    expect(useDraft.getState().expr).toBe('45,50');
  });

  it('"Salvează și adaugă" keeps account and date', () => {
    useDraft.getState().clearForNext();
    expect(useDraft.getState()).toMatchObject({
      expr: '',
      categoryId: null,
      vendor: '',
      accountId: 'card',
      occurredAt: '2026-11-26T19:00',
    });
  });

  it('knows when the user typed more than an amount', () => {
    expect(hasExtraInput({ ...base, categoryId: null, vendor: '' })).toBe(false);
    expect(hasExtraInput(base)).toBe(true);
  });

  it('bankText turns bani back into keypad text', () => {
    expect(bankText(4550)).toBe('45,5');
    expect(bankText(4505)).toBe('45,05');
    expect(bankText(3520000)).toBe('35200');
    expect(bankText(0)).toBe('');
  });
});
