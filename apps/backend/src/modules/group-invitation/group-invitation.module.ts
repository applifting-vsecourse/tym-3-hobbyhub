import { PrismaModule } from '@/core/prisma/prisma.module';
import { GroupModule } from '@/modules/group/group.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { GroupInvitationsController } from './controllers/group-invitations.controller';
import { GroupInvitationRepository } from './repositories/group-invitation.repository';
import { GroupInvitationsService } from './services/group-invitations.service';

// #296, ADR-0036: personal invitations to a group.
@Module({
  imports: [
    UserBlockVisibilityModule,
    AuthModule,
    PrismaModule,
    GroupModule,
    NotificationModule,
  ],
  controllers: [GroupInvitationsController],
  providers: [GroupInvitationsService, GroupInvitationRepository],
})
export class GroupInvitationModule {}
