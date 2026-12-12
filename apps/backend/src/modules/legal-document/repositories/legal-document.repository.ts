import { PrismaService } from '@/core/prisma/prisma.service';
import {
  LegalDocument,
  LegalDocumentType,
  LegalDocumentVersion,
} from '@/modules/legal-document/domain/legal-document';
import { Injectable } from '@nestjs/common';

// A DATE column comes as midnight UTC of that day, and goes in the same way.
const toDay = (date: Date): string => date.toISOString().slice(0, 10);

@Injectable()
export class LegalDocumentRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The versions valid on `day` or earlier, the latest first. */
  async getVersions(
    type: LegalDocumentType,
    day: string,
  ): Promise<LegalDocumentVersion[]> {
    const rows = await this.prisma.legalDocument.findMany({
      where: { type, effectiveFrom: { lte: new Date(day) } },
      orderBy: { effectiveFrom: 'desc' },
      select: { version: true, effectiveFrom: true },
    });
    return rows.map((row) => ({
      version: row.version,
      effectiveFrom: toDay(row.effectiveFrom),
    }));
  }

  async findByVersion(
    type: LegalDocumentType,
    version: string,
  ): Promise<LegalDocument | null> {
    const row = await this.prisma.legalDocument.findUnique({
      where: { type_version: { type, version } },
    });
    return (
      row && {
        type: row.type,
        version: row.version,
        effectiveFrom: toDay(row.effectiveFrom),
        contentCs: row.contentCs,
        contentEn: row.contentEn,
      }
    );
  }
}
