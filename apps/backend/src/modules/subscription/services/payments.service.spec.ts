import { Payment } from '@/modules/subscription/domain/subscription';
import { SubscriptionRepository } from '@/modules/subscription/repositories/subscription.repository';
import { Identity } from '@/shared/auth/domain/identity';
import { NotFoundException } from '@nestjs/common';
import { PaymentReceiptRenderer } from './payment-receipt.renderer';
import { PaymentsService } from './payments.service';

const user = { id: 'u1' } as Identity;
const payment: Payment = {
  id: 'cmybj4t5j003dscimq7k3f9q',
  userId: 'u1',
  type: 'INITIAL',
  status: 'SUCCEEDED',
  amount: 9900,
  currency: 'CZK',
  periodStart: new Date('2026-12-30T10:00:00Z'),
  periodEnd: new Date('2027-01-30T10:00:00Z'),
  createdAt: new Date('2026-12-30T10:00:00Z'),
  decidedAt: new Date('2026-12-30T10:00:05Z'),
  cardLast4: '4242',
  event: null,
};

describe('PaymentsService', () => {
  const repository = {
    listPayments: jest.fn(),
    findHistoryPayment: jest.fn(),
    findPayer: jest.fn(),
  };
  const renderer = { render: jest.fn() };
  const service = new PaymentsService(
    repository as unknown as SubscriptionRepository,
    renderer as unknown as PaymentReceiptRenderer,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    repository.findHistoryPayment.mockResolvedValue(payment);
    repository.findPayer.mockResolvedValue({
      name: 'Test',
      email: 'test@example.com',
      language: 'EN',
    });
    renderer.render.mockResolvedValue(Buffer.from('pdf'));
  });

  it("asks for the user's own payments", async () => {
    const page = { items: [payment], total: 1, years: [2026] };
    repository.listPayments.mockResolvedValue(page);

    await expect(
      service.getMine(user, { kind: 'TOPPING' }, { limit: 20, offset: 0 }),
    ).resolves.toBe(page);
    expect(repository.listPayments).toHaveBeenCalledWith(
      'u1',
      { kind: 'TOPPING' },
      { limit: 20, offset: 0 },
    );
  });

  it('confirms a payment in the language of the user', async () => {
    await expect(service.getReceipt(user, payment.id)).resolves.toEqual({
      fileName: 'hobbyhub-confirmation-HH-2026-7K3F9Q.pdf',
      content: Buffer.from('pdf'),
    });
    expect(repository.findHistoryPayment).toHaveBeenCalledWith(
      'u1',
      payment.id,
    );
  });

  it("does not know someone else's payment", async () => {
    repository.findHistoryPayment.mockResolvedValue(null);

    await expect(service.getReceipt(user, 'other')).rejects.toThrow(
      NotFoundException,
    );
    expect(renderer.render).not.toHaveBeenCalled();
  });

  it('confirms no payment that did not go through', async () => {
    repository.findHistoryPayment.mockResolvedValue({
      ...payment,
      status: 'FAILED',
    });

    await expect(service.getReceipt(user, payment.id)).rejects.toMatchObject({
      response: { code: 'PAYMENT_NOT_PAID' },
    });
    expect(renderer.render).not.toHaveBeenCalled();
  });
});
