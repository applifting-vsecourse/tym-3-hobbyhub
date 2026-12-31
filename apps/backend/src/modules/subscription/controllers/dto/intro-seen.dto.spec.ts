import { subscriptionsValidationPipe } from '@/modules/subscription/controllers/subscriptions-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { IntroSeenDto } from './intro-seen.dto';

// ADR-0057.

const validate = (body: Record<string, unknown>): Promise<IntroSeenDto> =>
  subscriptionsValidationPipe.transform(body, {
    type: 'body',
    metatype: IntroSeenDto,
  }) as Promise<IntroSeenDto>;

describe('IntroSeenDto', () => {
  it.each(['COMPOSITION', 'STATISTICS'])('accepts %s', async (intro) => {
    await expect(validate({ intro })).resolves.toMatchObject({ intro });
  });

  it.each([
    ['nothing', {}],
    ['an unknown introduction', { intro: 'COVERS' }],
    // The user comes from the session.
    ['a user', { intro: 'STATISTICS', userId: 'u2' }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
