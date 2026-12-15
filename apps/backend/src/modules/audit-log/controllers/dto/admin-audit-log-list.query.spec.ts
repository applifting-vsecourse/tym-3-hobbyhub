import { adminValidationPipe } from '@/shared/admin-auth/admin-validation.pipe';
import { BadRequestException } from '@nestjs/common';
import { AdminAuditLogListQuery } from './admin-audit-log-list.query';

const validate = (
  value: Record<string, unknown>,
): Promise<AdminAuditLogListQuery> =>
  adminValidationPipe.transform(value, {
    type: 'query',
    metatype: AdminAuditLogListQuery,
  }) as Promise<AdminAuditLogListQuery>;

// #70: what the audit log endpoint takes.
describe('AdminAuditLogListQuery', () => {
  it('lists everything from the start by default', async () => {
    const query = await validate({});

    expect(query).toMatchObject({ offset: 0 });
    expect(query.targetType).toBeUndefined();
    expect(query.adminId).toBeUndefined();
  });

  it('takes every filter', async () => {
    await expect(
      validate({ targetType: 'ADMINISTRATOR', adminId: 'a1', offset: '20' }),
    ).resolves.toMatchObject({
      targetType: 'ADMINISTRATOR',
      adminId: 'a1',
      offset: 20,
    });
  });

  it.each([
    ['an unknown target type', { targetType: 'GROUP' }],
    ['a negative offset', { offset: '-1' }],
    ['an over-long administrator id', { adminId: 'a'.repeat(101) }],
    ['an unknown parameter', { action: 'EVENT_HIDDEN' }],
  ])('refuses %s', async (_case, query) => {
    await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
  });
});
