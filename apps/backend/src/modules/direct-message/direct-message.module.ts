import { PrismaModule } from '@/core/prisma/prisma.module';
import { FriendshipModule } from '@/modules/friendship/friendship.module';
import { AuthModule } from '@/shared/auth/auth.module';
import { Module } from '@nestjs/common';
import { DirectMessagesController } from './controllers/direct-messages.controller';
import { DirectMessageRepository } from './repositories/direct-message.repository';
import { DirectMessageEvents } from './services/direct-message-events';
import { DirectMessagesService } from './services/direct-messages.service';

// ADR-0049: private messages between friends. It asks the friendship
// module who is a friend; nothing depends on this module. Ending a
// friendship, a block or deleting an account needs nothing from here.
@Module({
  imports: [AuthModule, PrismaModule, FriendshipModule],
  controllers: [DirectMessagesController],
  providers: [
    DirectMessagesService,
    DirectMessageRepository,
    DirectMessageEvents,
  ],
})
export class DirectMessageModule {}
