import { PrismaModule } from '@/core/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { PremiumStatus } from './premium-status';

// #297, ADR-0032: "has this user paid for premium?", for every module.
@Module({
  imports: [PrismaModule],
  providers: [PremiumStatus],
  exports: [PremiumStatus],
})
export class PremiumModule {}
