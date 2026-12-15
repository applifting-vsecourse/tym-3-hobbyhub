import { LegalDocumentRepository } from '@/modules/legal-document/repositories/legal-document.repository';
import { Logger } from '@nestjs/common';
import { mock } from 'jest-mock-extended';
import { LegalDocumentsService } from './legal-documents.service';

const VERSIONS = [
  { version: '2027-02', effectiveFrom: '2027-02-01' },
  { version: '2026-12', effectiveFrom: '2026-12-12' },
];

describe('LegalDocumentsService', () => {
  const repository = mock<LegalDocumentRepository>();
  const service = new LegalDocumentsService(repository);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: new Date('2027-02-28T23:30:00Z') });
    repository.getVersions.mockResolvedValue(VERSIONS);
    repository.findByVersion.mockImplementation((type, version) =>
      Promise.resolve({
        type,
        version,
        effectiveFrom: '2026-12-12',
        contentCs: 'Text',
        contentEn: 'Text',
      }),
    );
  });

  afterEach(() => jest.useRealTimers());

  it('gives the version valid now, with all the versions so far', async () => {
    const document = await service.getDocument('TERMS');

    expect(document).toMatchObject({ version: '2027-02', versions: VERSIONS });
    // Already the next day in Prague.
    expect(repository.getVersions).toHaveBeenCalledWith('TERMS', '2027-03-01');
  });

  it('gives an older version by name', async () => {
    await expect(
      service.getDocument('PRIVACY', '2026-12'),
    ).resolves.toMatchObject({ type: 'PRIVACY', version: '2026-12' });
  });

  it('does not give a version that is unknown or not valid yet', async () => {
    await expect(service.getDocument('TERMS', '2028-01')).rejects.toMatchObject(
      {
        response: { statusCode: 404, code: 'NOT_FOUND' },
      },
    );
    expect(repository.findByVersion).not.toHaveBeenCalled();
  });

  it('tells a sign-up the current version of each document', async () => {
    repository.getVersions.mockImplementation((type) =>
      Promise.resolve(type === 'TERMS' ? VERSIONS : VERSIONS.slice(1)),
    );

    await expect(service.getCurrentVersions()).resolves.toEqual({
      termsVersion: '2027-02',
      privacyVersion: '2026-12',
    });
  });

  it('refuses to name versions when a document has none, and logs which', async () => {
    const log = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    repository.getVersions.mockImplementation((type) =>
      Promise.resolve(type === 'TERMS' ? VERSIONS : []),
    );

    await expect(service.getCurrentVersions()).rejects.toThrow(/PRIVACY/);
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining('no version of PRIVACY'),
    );
  });
});
