import { PrismaModule } from '@/core/prisma/prisma.module';
import { EventModule } from '@/modules/event/event.module';
import { FriendshipModule } from '@/modules/friendship/friendship.module';
import { OnboardingModule } from '@/modules/onboarding/onboarding.module';
import { RatingModule } from '@/modules/rating/rating.module';
import { AdminAuthModule } from '@/shared/admin-auth/admin-auth.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { PremiumModule } from '@/shared/premium/premium.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { AdminUsersController } from './controllers/admin-users.controller';
import { ProfileController } from './controllers/profile.controller';
import { ProfileRepository } from './repositories/profile.repository';
import { ProfileService } from './services/profile.service';

@Module({
  imports: [
    UserBlockVisibilityModule,
    AuthModule,
    AdminAuthModule,
    PrismaModule,
    OnboardingModule,
    FriendshipModule,
    // The scores on the profile.
    RatingModule,
    // A friend's events on their profile.
    EventModule,
    // The premium badge.
    PremiumModule,
  ],
  controllers: [ProfileController, AdminUsersController],
  providers: [ProfileService, ProfileRepository],
  // A report of a user needs a profile the reporter may see.
  exports: [ProfileService],
})
export class ProfileModule {}
