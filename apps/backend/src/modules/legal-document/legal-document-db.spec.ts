// The stored legal documents and their constraints. Needs a real PostgreSQL
// with the migrations applied and only runs on request:
//   DB_TESTS=1 pnpm backend test legal-document-db
import 'dotenv/config';
import { PrismaService } from '@/core/prisma/prisma.service';
import { Prisma } from '@/generated/prisma/client';
import { LEGAL_DOCUMENT_TYPES } from '@/modules/legal-document/domain/legal-document';
import { LegalDocumentRepository } from '@/modules/legal-document/repositories/legal-document.repository';

const describeDb = process.env.DB_TESTS ? describe : describe.skip;

describeDb('legal documents in the database', () => {
  const prisma = new PrismaService();
  const repository = new LegalDocumentRepository(prisma);

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it.each(LEGAL_DOCUMENT_TYPES)(
    'has the first version of %s from its day on',
    async (type) => {
      await expect(repository.getVersions(type, '2026-12-11')).resolves.toEqual(
        [],
      );
      await expect(repository.getVersions(type, '2026-12-12')).resolves.toEqual(
        [{ version: '2026-12', effectiveFrom: '2026-12-12' }],
      );
      const document = await repository.findByVersion(type, '2026-12');
      expect(document?.contentCs).toContain('Pracovní návrh');
      expect(document?.contentEn).toContain('Working draft');
    },
  );

  // ADR-0055: the rest of the policy stays word for word.
  it('says in the privacy policy that a half-written form waits for the payment', async () => {
    const [latest] = await repository.getVersions('PRIVACY', '2026-12-30');
    expect(latest?.version).toBe('2026-12-30');
    const document = await repository.findByVersion('PRIVACY', '2026-12-30');
    expect(document?.contentCs).toContain(
      'akce nebo skupina, kterou jste na ní měli rozepsanou',
    );
    expect(document?.contentEn).toContain(
      'the event or group you were writing there',
    );
    expect(document?.contentCs).toContain('## 8. Vaše práva');
  });

  // Every case is refused, so nothing stays in the database.
  it.each<[string, Partial<Prisma.LegalDocumentCreateInput>]>([
    ['a version that exists', { version: '2026-12' }],
    ['two versions from one day', { effectiveFrom: new Date('2026-12-12') }],
    ['a blank text', { contentCs: ' ' }],
    ['a blank version', { version: ' ' }],
  ])('refuses %s', async (_name, data) => {
    await expect(
      prisma.legalDocument.create({
        data: {
          type: 'TERMS',
          version: 'test',
          effectiveFrom: new Date('1999-01-01'),
          contentCs: 'Text',
          contentEn: 'Text',
          ...data,
        },
      }),
    ).rejects.toThrow();
  });
});
