import { EventModule } from '@/modules/event/event.module';
import { OnboardingModule } from '@/modules/onboarding/onboarding.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { LandingController } from './controllers/landing.controller';
import { LandingService } from './services/landing.service';

// No data of its own, so no repository: it asks the other modules.
@Module({
  imports: [
    AuthModule,
    EventModule,
    // The home and the travel radius, for "Ve tvém okolí".
    OnboardingModule,
  ],
  controllers: [LandingController],
  providers: [LandingService],
})
export class LandingModule {}
