import { LegalDocumentsService } from '@/modules/legal-document/services/legal-documents.service';
import { Controller, Get, Param, Query, UsePipes } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  LegalDocumentParams,
  LegalDocumentQuery,
} from './dto/legal-document.params';
import { LegalDocumentResponseDto } from './dto/legal-document.response.dto';
import { legalDocumentsValidationPipe } from './legal-documents-validation.pipe';

// #2: public, whoever is about to sign up has to be able to read them.
@ApiTags('legal-documents')
@Controller('legal-documents')
@UsePipes(legalDocumentsValidationPipe)
export class LegalDocumentsController {
  constructor(private readonly legalDocumentsService: LegalDocumentsService) {}

  @Get(':type')
  @ApiOperation({
    summary: 'The terms of use or the privacy policy, now or an older version',
  })
  @ApiResponse({ status: 200, type: LegalDocumentResponseDto })
  @ApiResponse({ status: 400, description: 'Unknown document' })
  @ApiResponse({ status: 404, description: 'No such version valid so far' })
  async get(
    @Param() { type }: LegalDocumentParams,
    @Query() { version }: LegalDocumentQuery,
  ): Promise<LegalDocumentResponseDto> {
    return LegalDocumentResponseDto.fromDomain(
      await this.legalDocumentsService.getDocument(type, version),
    );
  }
}
