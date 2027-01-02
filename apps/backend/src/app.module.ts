import { ConfigModule } from '@applifting-io/nestjs-decorated-config';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { AccountModule } from './modules/account/account.module';
import { ActivityModule } from './modules/activity/activity.module';
import { AdministratorModule } from './modules/administrator/administrator.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { CancellationReasonModule } from './modules/cancellation-reason/cancellation-reason.module';
import { DirectMessageModule } from './modules/direct-message/direct-message.module';
import { EventInterestModule } from './modules/event-interest/event-interest.module';
import { EventMessageModule } from './modules/event-message/event-message.module';
import { EventPromotionModule } from './modules/event-promotion/event-promotion.module';
import { EventSuggestionModule } from './modules/event-suggestion/event-suggestion.module';
import { EventModule } from './modules/event/event.module';
import { FriendshipModule } from './modules/friendship/friendship.module';
import { GroupInvitationModule } from './modules/group-invitation/group-invitation.module';
import { GroupModule } from './modules/group/group.module';
import { LandingModule } from './modules/landing/landing.module';
import { LegalDocumentModule } from './modules/legal-document/legal-document.module';
import { LevelModule } from './modules/level/level.module';
import { MembershipRequestModule } from './modules/membership-request/membership-request.module';
import { MyEventsModule } from './modules/my-events/my-events.module';
import { NotificationModule } from './modules/notification/notification.module';
import { OnboardingModule } from './modules/onboarding/onboarding.module';
import { ParticipationRequestModule } from './modules/participation-request/participation-request.module';
import { PartnerModule } from './modules/partner/partner.module';
import { ProfileModule } from './modules/profile/profile.module';
import { RatingModule } from './modules/rating/rating.module';
import { ReportReasonModule } from './modules/report-reason/report-reason.module';
import { ReportModule } from './modules/report/report.module';
import { SubscriptionModule } from './modules/subscription/subscription.module';
import { UserBlockModule } from './modules/user-block/user-block.module';
import { WelcomeModule } from './modules/welcome/welcome.module';
import { AdminAuthModule } from './shared/admin-auth/admin-auth.module';
import { AuthModule } from './shared/auth/auth.module';
import { Config } from './shared/config/config.service';
import { ApiErrorFilter } from './shared/http/api-error.filter';

const imports = [
  ConfigModule.forRootAsync(Config, { validate: true }),
  // ADR-0021: jobs on a fixed rhythm (`@Cron`), such as the event reminders.
  ScheduleModule.forRoot(),
  AuthModule,
  // ADR-0010: the administrators' sign-in, mounted in main.ts.
  AdminAuthModule,
  AdministratorModule,
  AuditLogModule,
  WelcomeModule,
  ActivityModule,
  CancellationReasonModule,
  EventModule,
  GroupModule,
  LevelModule,
  // ADR-0047: the terms of use and the privacy policy.
  LegalDocumentModule,
  OnboardingModule,
  ProfileModule,
  UserBlockModule,
  AccountModule,
  EventModule,
  ParticipationRequestModule,
  // ADR-0030: the "Zajímá mě" list.
  EventInterestModule,
  // ADR-0034: paid promotion of an event.
  EventPromotionModule,
  PartnerModule,
  // ADR-0040: messages from the organizers to the participants.
  EventMessageModule,
  DirectMessageModule,
  MyEventsModule,
  MembershipRequestModule,
  // ADR-0048: personal invitations to a group.
  GroupInvitationModule,
  NotificationModule,
  FriendshipModule,
  ReportReasonModule,
  ReportModule,
  // ADR-0027: ratings after an event.
  RatingModule,
  // The pre-filtered rows of the landing page.
  LandingModule,
  // The events at the end of the onboarding.
  EventSuggestionModule,
  // ADR-0032: HobbyHub Premium and the mock payment gateway.
  SubscriptionModule,
];

@Module({
  imports,
  // Every failure answers in one shape, see shared/http/api-error.ts.
  providers: [{ provide: APP_FILTER, useClass: ApiErrorFilter }],
})
export class AppModule {}
