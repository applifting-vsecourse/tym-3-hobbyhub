import { PrismaModule } from '@/core/prisma/prisma.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { PremiumModule } from '@/shared/premium/premium.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { PartnersController } from './controllers/partners.controller';
import { PartnerRepository } from './repositories/partner.repository';
import { PartnerService } from './services/partner.service';

// #302, ADR-0038: "Najdi parťáka", the deck of people with the same
// activities nearby. A like back makes a friendship (the friendship tables,
// ADR-0026); premium only lifts the daily limit.
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    PremiumModule,
    UserBlockVisibilityModule,
    NotificationModule,
  ],
  controllers: [PartnersController],
  providers: [PartnerService, PartnerRepository],
})
export class PartnerModule {}
