// #70: the administration reads the audit log, against a real PostgreSQL.
// On request:
//   DB_TESTS=1 pnpm backend test audit-log-db
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@/core/prisma/prisma.service';
import { recordAuditLogEntry } from '@/shared/audit-log/audit-log';
import { AuditLogRepository } from './repositories/audit-log.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('audit log', () => {
  const prisma = new PrismaService();
  const repository = new AuditLogRepository(prisma);
  const adminIds: string[] = [];

  const anAdministrator = async (name: string): Promise<string> => {
    const id = randomUUID();
    const now = new Date();
    await prisma.administrator.create({
      data: {
        id,
        name,
        email: `audit-log-${id}@example.com`,
        createdAt: now,
        updatedAt: now,
      },
    });
    adminIds.push(id);
    return id;
  };

  afterAll(async () => {
    await prisma.auditLogEntry.deleteMany({
      where: { adminId: { in: adminIds } },
    });
    await prisma.administrator.deleteMany({ where: { id: { in: adminIds } } });
    await prisma.$disconnect();
  });

  it("lists one administrator's entries newest first, with their name, filtered by target", async () => {
    const jana = await anAdministrator('Jana');
    const petr = await anAdministrator('Petr');
    const record = (
      adminId: string,
      targetType: 'EVENT' | 'ADMINISTRATOR',
    ): Promise<void> =>
      prisma.$transaction((tx) =>
        recordAuditLogEntry(tx, {
          adminId,
          action:
            targetType === 'EVENT' ? 'EVENT_HIDDEN' : 'ADMINISTRATOR_INVITED',
          targetType,
          targetId: randomUUID(),
          description: 'důvod',
        }),
      );
    await record(jana, 'EVENT');
    await record(jana, 'ADMINISTRATOR');
    await record(petr, 'EVENT');

    const all = await repository.list({ adminId: jana, offset: 0 });
    expect(all.total).toBe(2);
    expect(all.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'ADMINISTRATOR_INVITED',
          admin: { id: jana, name: 'Jana' },
          targetType: 'ADMINISTRATOR',
          description: 'důvod',
        }),
        expect.objectContaining({ action: 'EVENT_HIDDEN' }),
      ]),
    );
    const [newer, older] = all.items;
    expect(newer!.createdAt >= older!.createdAt).toBe(true);

    await expect(
      repository.list({ adminId: jana, targetType: 'EVENT', offset: 0 }),
    ).resolves.toMatchObject({ total: 1, items: [{ action: 'EVENT_HIDDEN' }] });
  });
});
