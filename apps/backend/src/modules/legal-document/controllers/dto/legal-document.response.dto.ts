import {
  LEGAL_DOCUMENT_TYPES,
  LegalDocumentType,
  LegalDocumentVersion,
  LegalDocumentWithVersions,
} from '@/modules/legal-document/domain/legal-document';
import { ApiProperty } from '@nestjs/swagger';

export class LegalDocumentVersionResponseDto {
  @ApiProperty({ example: '2026-12' })
  version!: string;

  @ApiProperty({
    example: '2026-12-12',
    description: 'The first day the version is valid (Europe/Prague)',
  })
  effectiveFrom!: string;

  static fromDomain(
    this: void,
    item: LegalDocumentVersion,
  ): LegalDocumentVersionResponseDto {
    return { version: item.version, effectiveFrom: item.effectiveFrom };
  }
}

export class LegalDocumentResponseDto extends LegalDocumentVersionResponseDto {
  @ApiProperty({ enum: LEGAL_DOCUMENT_TYPES })
  type!: LegalDocumentType;

  @ApiProperty({
    description:
      'The Czech text, the binding one. Blocks separated by an empty line: "## " and "### " headings, "- " lists, "> " a notice, anything else a paragraph; links as [text](address).',
  })
  contentCs!: string;

  @ApiProperty({ description: 'The English translation, in the same format' })
  contentEn!: string;

  @ApiProperty({
    type: [LegalDocumentVersionResponseDto],
    description: 'Every version valid so far, the one valid now first',
  })
  versions!: LegalDocumentVersionResponseDto[];

  static fromDomain(
    this: void,
    document: LegalDocumentWithVersions,
  ): LegalDocumentResponseDto {
    return {
      type: document.type,
      version: document.version,
      effectiveFrom: document.effectiveFrom,
      contentCs: document.contentCs,
      contentEn: document.contentEn,
      versions: document.versions.map(
        LegalDocumentVersionResponseDto.fromDomain,
      ),
    };
  }
}
