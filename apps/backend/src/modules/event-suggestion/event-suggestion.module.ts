import { PrismaModule } from '@/core/prisma/prisma.module';
import { EventModule } from '@/modules/event/event.module';
import { OnboardingModule } from '@/modules/onboarding/onboarding.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { EventSuggestionsController } from './controllers/event-suggestions.controller';
import { EventSuggestionRepository } from './repositories/event-suggestion.repository';
import { EventSuggestionsService } from './services/event-suggestions.service';

@Module({
  imports: [
    UserBlockVisibilityModule,
    AuthModule,
    PrismaModule,
    EventModule,
    // The activities, the place and the travel radius to look by.
    OnboardingModule,
  ],
  controllers: [EventSuggestionsController],
  providers: [EventSuggestionsService, EventSuggestionRepository],
})
export class EventSuggestionModule {}
