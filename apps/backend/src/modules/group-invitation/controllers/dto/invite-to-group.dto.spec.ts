import { groupInvitationsValidationPipe } from '@/modules/group-invitation/controllers/group-invitations-validation.pipe';
import { GROUP_INVITATION_EMAIL_MAX_LENGTH } from '@/modules/group-invitation/domain/group-invitation';
import { BadRequestException } from '@nestjs/common';
import { InviteToGroupDto } from './invite-to-group.dto';

// What the endpoint does with a request body before the handler sees it.
const validate = (body: Record<string, unknown>): Promise<InviteToGroupDto> =>
  groupInvitationsValidationPipe.transform(body, {
    type: 'body',
    metatype: InviteToGroupDto,
  }) as Promise<InviteToGroupDto>;

describe('InviteToGroupDto', () => {
  it('takes a person found in the search', async () => {
    await expect(validate({ userId: 'u2' })).resolves.toEqual({
      userId: 'u2',
    });
  });

  it('takes an address and trims it', async () => {
    await expect(validate({ email: ' petr@example.com ' })).resolves.toEqual({
      email: 'petr@example.com',
    });
  });

  it.each([
    ['nothing', {}],
    ['an empty person', { userId: '' }],
    ['something that is not an address', { email: 'petr' }],
    [
      'an address over the limit',
      {
        email: `${'a'.repeat(GROUP_INVITATION_EMAIL_MAX_LENGTH)}@example.com`,
      },
    ],
    ['a field the server decides', { email: 'petr@example.com', groupId: 'g' }],
  ])('refuses %s', async (_label, body) => {
    await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
