import { PrismaModule } from '@/core/prisma/prisma.module';
import { NotificationModule } from '@/modules/notification/notification.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { PremiumModule } from '@/shared/premium/premium.module';
import { UserBlockVisibilityModule } from '@/shared/user-block/user-block.module';
import { Module } from '@nestjs/common';
import { FriendsController } from './controllers/friends.controller';
import { FriendshipRepository } from './repositories/friendship.repository';
import { FriendshipService } from './services/friendship.service';

// ADR-0026: friendships and friend requests: searching people, sending
// a request, deciding it, and the list of friends.
// Tells people through NotificationModule, which imports no feature module.
@Module({
  imports: [
    AuthModule,
    PrismaModule,
    NotificationModule,
    UserBlockVisibilityModule,
    // The premium badge in the search.
    PremiumModule,
  ],
  controllers: [FriendsController],
  providers: [FriendshipService, FriendshipRepository],
  exports: [FriendshipService],
})
export class FriendshipModule {}
