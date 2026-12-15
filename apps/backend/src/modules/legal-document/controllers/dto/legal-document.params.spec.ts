import { legalDocumentsValidationPipe } from '@/modules/legal-document/controllers/legal-documents-validation.pipe';
import {
  LegalDocumentParams,
  LegalDocumentQuery,
} from './legal-document.params';

const params = (value: unknown): Promise<unknown> =>
  legalDocumentsValidationPipe.transform(value, {
    type: 'param',
    metatype: LegalDocumentParams,
  });
const query = (value: unknown): Promise<unknown> =>
  legalDocumentsValidationPipe.transform(value, {
    type: 'query',
    metatype: LegalDocumentQuery,
  });

describe('legal document request', () => {
  it.each(['TERMS', 'PRIVACY'])('accepts the document %s', async (type) => {
    await expect(params({ type })).resolves.toEqual({ type });
  });

  it('refuses a document that does not exist', async () => {
    await expect(params({ type: 'COOKIES' })).rejects.toMatchObject({
      response: {
        code: 'VALIDATION_FAILED',
        details: { fields: { type: ['isIn'] } },
      },
    });
  });

  it('accepts a version or none', async () => {
    await expect(query({})).resolves.toEqual({});
    await expect(query({ version: '2026-12' })).resolves.toEqual({
      version: '2026-12',
    });
  });

  it.each([[''], ['x'.repeat(21)], [['a', 'b']]])(
    'refuses the version %j',
    async (version) => {
      await expect(query({ version })).rejects.toThrow();
    },
  );
});
