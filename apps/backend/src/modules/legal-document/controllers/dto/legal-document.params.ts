import {
  LEGAL_DOCUMENT_TYPES,
  LEGAL_DOCUMENT_VERSION_MAX_LENGTH,
  LegalDocumentType,
} from '@/modules/legal-document/domain/legal-document';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class LegalDocumentParams {
  @ApiProperty({ enum: LEGAL_DOCUMENT_TYPES })
  @IsIn(LEGAL_DOCUMENT_TYPES)
  type!: LegalDocumentType;
}

export class LegalDocumentQuery {
  @ApiPropertyOptional({
    maxLength: LEGAL_DOCUMENT_VERSION_MAX_LENGTH,
    example: '2026-12',
    description: 'An older version; without it the one valid now',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(LEGAL_DOCUMENT_VERSION_MAX_LENGTH)
  version?: string;
}
