import { EmailOutbox } from '@/core/email/outbox/email-outbox.interface';
import { PrismaService } from '@/core/prisma/prisma.service';
import { LegalDocumentsService } from '@/modules/legal-document/services/legal-documents.service';
import { createAuth } from '@/shared/auth/providers/better-auth.provider';
import { Config } from '@/shared/config/config.service';

// #195: the options are built from several spreads; a later one used to
// replace the sign-up limit without anyone noticing. Checked on the options
// BetterAuth actually ends up with, not on the core config alone.
describe('betterAuth options', () => {
  const auth = createAuth(
    {} as PrismaService,
    {
      backendUrl: 'http://localhost:3000',
      frontendOrigins: ['http://localhost:5173'],
    } as Config,
    { enqueue: jest.fn() } as unknown as EmailOutbox,
    {} as LegalDocumentsService,
  );
  const rateLimit = auth.options.rateLimit;

  it('limits sign-up to 3 a minute', () => {
    expect(rateLimit?.customRules?.['/sign-up/email']).toEqual({
      window: 60,
      max: 3,
    });
  });

  it('keeps the sign-in limit and the general limit', () => {
    expect(rateLimit).toMatchObject({
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
    });
    expect(rateLimit?.customRules?.['/sign-in/email']).toEqual({
      window: 15 * 60,
      max: 5,
    });
  });
});
