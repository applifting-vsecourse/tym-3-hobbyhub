import { partnerValidationPipe } from '@/modules/partner/controllers/partner-validation.pipe';
import { ArgumentMetadata, BadRequestException } from '@nestjs/common';
import {
  PartnerDeckQuery,
  SwipePartnerDto,
  UpdatePartnerSettingsDto,
} from './partner.dto';

const validate = (
  metatype: ArgumentMetadata['metatype'],
  type: ArgumentMetadata['type'],
  value: unknown,
): Promise<unknown> =>
  partnerValidationPipe.transform(value, { type, metatype });

describe('partner DTOs', () => {
  it('takes both switches', async () => {
    await expect(
      validate(UpdatePartnerSettingsDto, 'body', {
        isEnabled: true,
        showsGender: false,
      }),
    ).resolves.toEqual({ isEnabled: true, showsGender: false });
  });

  it('refuses settings without both switches, or with more', async () => {
    await expect(
      validate(UpdatePartnerSettingsDto, 'body', { isEnabled: true }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      validate(UpdatePartnerSettingsDto, 'body', {
        isEnabled: true,
        showsGender: false,
        userId: 'someone-else',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('filters the deck by a known gender only', async () => {
    await expect(
      validate(PartnerDeckQuery, 'query', { gender: 'FEMALE' }),
    ).resolves.toEqual({ gender: 'FEMALE' });
    await expect(validate(PartnerDeckQuery, 'query', {})).resolves.toEqual({});
    await expect(
      validate(PartnerDeckQuery, 'query', { gender: 'OTHER' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('swipes like or pass only', async () => {
    await expect(
      validate(SwipePartnerDto, 'body', { direction: 'LIKE' }),
    ).resolves.toEqual({ direction: 'LIKE' });
    await expect(
      validate(SwipePartnerDto, 'body', { direction: 'SUPERLIKE' }),
    ).rejects.toThrow(BadRequestException);
  });
});
