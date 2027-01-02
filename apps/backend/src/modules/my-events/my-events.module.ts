import { PrismaModule } from '@/core/prisma/prisma.module';
import { EventInterestModule } from '@/modules/event-interest/event-interest.module';
import { EventModule } from '@/modules/event/event.module';
import { ParticipationRequestModule } from '@/modules/participation-request/participation-request.module';
import { RatingModule } from '@/modules/rating/rating.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { MyEventsController } from './controllers/my-events.controller';
import { MyEventsRepository } from './repositories/my-events.repository';
import { MyEventsService } from './services/my-events.service';

@Module({
  imports: [
    AuthModule,
    PrismaModule,
    UserBlockVisibilityModule,
    EventModule,
    ParticipationRequestModule,
    // Which of the person's past events they may still rate.
    RatingModule,
    // The events on the person's "Uložené" list.
    EventInterestModule,
  ],
  controllers: [MyEventsController],
  providers: [MyEventsService, MyEventsRepository],
})
export class MyEventsModule {}
