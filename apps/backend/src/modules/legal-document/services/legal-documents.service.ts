import {
  CurrentLegalVersions,
  LegalDocumentType,
  LegalDocumentWithVersions,
  pragueDay,
} from '@/modules/legal-document/domain/legal-document';
import { LegalDocumentRepository } from '@/modules/legal-document/repositories/legal-document.repository';
import { apiError } from '@/shared/http/api-error';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';

@Injectable()
export class LegalDocumentsService {
  private readonly logger = new Logger(LegalDocumentsService.name);

  constructor(private readonly repository: LegalDocumentRepository) {}

  /**
   * The version valid now, or an older one by name. A version that is not
   * valid yet answers like one that does not exist.
   */
  async getDocument(
    type: LegalDocumentType,
    version?: string,
  ): Promise<LegalDocumentWithVersions> {
    const versions = await this.repository.getVersions(
      type,
      pragueDay(new Date()),
    );
    const wanted =
      version === undefined
        ? versions[0]
        : versions.find((item) => item.version === version);
    const document =
      wanted && (await this.repository.findByVersion(type, wanted.version));
    if (!document) {
      throw apiError(HttpStatus.NOT_FOUND, ['NOT_FOUND'], {
        message: 'Legal document not found',
      });
    }
    return { ...document, versions };
  }

  /**
   * What a sign-up at this moment records. Throws when a document has no valid
   * version: an account must not claim consent to a text that does not exist.
   */
  async getCurrentVersions(): Promise<CurrentLegalVersions> {
    const today = pragueDay(new Date());
    const [terms, privacy] = await Promise.all([
      this.repository.getVersions('TERMS', today),
      this.repository.getVersions('PRIVACY', today),
    ]);
    if (!terms[0] || !privacy[0]) {
      // BetterAuth answers the sign-up with a bare 500, so the log is the only
      // place that says why: most likely a migration with a wrong date.
      const missing = [!terms[0] && 'TERMS', !privacy[0] && 'PRIVACY']
        .filter(Boolean)
        .join(', ');
      const message = `Sign-up refused: no version of ${missing} in legal_document is valid on ${today}`;
      this.logger.error(message);
      throw new Error(message);
    }
    return {
      termsVersion: terms[0].version,
      privacyVersion: privacy[0].version,
    };
  }
}
