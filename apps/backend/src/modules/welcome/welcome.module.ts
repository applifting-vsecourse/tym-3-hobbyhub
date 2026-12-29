import { PrismaModule } from '@/core/prisma/prisma.module';
import { Module } from '@nestjs/common';
import { WelcomeController } from './controllers/welcome.controller';
import { HealthRepository } from './repositories/health.repository';
import { HealthService } from './services/health.service';

@Module({
  imports: [PrismaModule],
  controllers: [WelcomeController],
  providers: [HealthService, HealthRepository],
})
export class WelcomeModule {}
