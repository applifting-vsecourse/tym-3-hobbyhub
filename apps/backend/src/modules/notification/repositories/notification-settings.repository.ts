import { PrismaService } from '@/core/prisma/prisma.service';
import { NotificationType } from '@/modules/notification/domain/notification';
import { Injectable } from '@nestjs/common';

// `User.disabledNotifications`. Each write is one statement, so two at once
// (the switch and the link) never undo each other's type.
@Injectable()
export class NotificationSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findDisabled(userId: string): Promise<NotificationType[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { disabledNotifications: true },
    });
    return user?.disabledNotifications ?? [];
  }

  // Removed first, so a second click does not list the type twice. An account
  // that is gone has nothing to switch off.
  async disable(userId: string, type: NotificationType): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "user"
      SET "disabledNotifications" = array_append(
        array_remove("disabledNotifications", ${type}::"notification_type"),
        ${type}::"notification_type")
      WHERE "id" = ${userId}`;
  }

  async enable(userId: string, type: NotificationType): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE "user"
      SET "disabledNotifications" =
        array_remove("disabledNotifications", ${type}::"notification_type")
      WHERE "id" = ${userId}`;
  }
}
