import { accountValidationPipe } from '@/modules/account/controllers/account-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { DeleteAccountDto } from './delete-account.dto';

const validate = (body: Record<string, unknown>): Promise<DeleteAccountDto> =>
  accountValidationPipe.transform(body, {
    type: 'body',
    metatype: DeleteAccountDto,
  }) as Promise<DeleteAccountDto>;

describe('DeleteAccountDto', () => {
  it.each([
    ['a password', { password: 'tajne-heslo' }],
    ['the confirmation word', { confirmation: 'SMAZAT' }],
    // Which one the account needs is the service's call.
    ['nothing', {}],
  ])('accepts %s', async (_name, body) => {
    await expect(validate(body)).resolves.toMatchObject(body);
  });

  it.each([
    ['a password that is not a string', { password: 123 }],
    ['a password over 128 characters', { password: 'x'.repeat(129) }],
    ['a long confirmation', { confirmation: 'x'.repeat(21) }],
    // The account is always the session's.
    ['a user id', { password: 'tajne-heslo', userId: 'u2' }],
  ])('refuses %s', async (_name, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
