import { PrismaModule } from '@/core/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { LegalDocumentsController } from './controllers/legal-documents.controller';
import { LegalDocumentRepository } from './repositories/legal-document.repository';
import { LegalDocumentsService } from './services/legal-documents.service';

@Module({
  imports: [PrismaModule],
  controllers: [LegalDocumentsController],
  providers: [LegalDocumentsService, LegalDocumentRepository],
  exports: [LegalDocumentsService],
})
export class LegalDocumentModule {}
