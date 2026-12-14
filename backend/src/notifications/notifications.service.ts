// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Paginated } from '../common/dto/pagination-query.dto';
import { NotificationType, Role } from '../common/enums';
import { User } from '../users/entities/user.entity';
import { QueryNotificationsDto } from './dto/query-notifications.dto';
import { Notification } from './entities/notification.entity';
import { RealtimeGateway } from './realtime.gateway';
import { userRoom, WS_EVENTS } from './realtime.constants';

// What a service wants to tell someone
export interface NotificationMessage {
  type: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

// The JSON shape of one notification (built field by field)
export function toNotificationView(row: Notification) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    data: row.data,
    read: row.readAt !== null,
    readAt: row.readAt,
    createdAt: row.createdAt,
  };
}

// Day 5: saves notifications and pushes them live through the gateway
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationsRepo: Repository<Notification>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    private readonly gateway: RealtimeGateway,
  ) {}

  // ---------- Sending (used by other services) ----------

  // One row per user, then a "notification:new" event to each user's room.
  // It NEVER throws: it is called after a payment or a job step has been
  // committed, and a failed notification must not turn that into an error.
  async notify(userIds: string[], message: NotificationMessage) {
    const unique = [...new Set(userIds.filter(Boolean))];
    if (unique.length === 0) return;
    try {
      const rows = await this.notificationsRepo.save(
        unique.map((userId) =>
          this.notificationsRepo.create({
            userId,
            type: message.type,
            title: message.title,
            body: message.body,
            data: message.data ?? null,
          }),
        ),
      );
      for (const row of rows) {
        this.gateway.emit(
          [userRoom(row.userId)],
          WS_EVENTS.NOTIFICATION_NEW,
          toNotificationView(row),
        );
      }
    } catch (error) {
      this.logger.error(
        `Could not save notification "${message.title}": ${(error as Error).message}`,
      );
    }
  }

  // Every active admin (fuel receipt mismatches, flagged providers...)
  async notifyAdmins(message: NotificationMessage) {
    try {
      const admins = await this.usersRepo.find({
        where: { role: Role.ADMIN, isActive: true },
        select: { id: true },
      });
      await this.notify(
        admins.map((admin) => admin.id),
        message,
      );
    } catch (error) {
      this.logger.error(`Could not notify admins: ${(error as Error).message}`);
    }
  }

  // ---------- GET /api/notifications/me ----------

  // Newest first. unreadCount is for the red badge on the bell icon.
  // This route is also the polling fallback when Socket.io is not available.
  async findMine(
    userId: string,
    query: QueryNotificationsDto,
  ): Promise<
    Paginated<ReturnType<typeof toNotificationView>> & { unreadCount: number }
  > {
    const { page, limit, unread } = query;
    const where = unread ? { userId, readAt: IsNull() } : { userId };
    const [[rows, total], unreadCount] = await Promise.all([
      this.notificationsRepo.findAndCount({
        where,
        order: { createdAt: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.notificationsRepo.countBy({ userId, readAt: IsNull() }),
    ]);
    return {
      data: rows.map(toNotificationView),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
      unreadCount,
    };
  }

  // ---------- PATCH /api/notifications/:id/read ----------

  // Someone else's notification gives 404, exactly like an id that does not
  // exist, so ids of other users' notifications cannot be discovered.
  async markRead(userId: string, id: string) {
    const row = await this.notificationsRepo.findOneBy({ id, userId });
    if (!row) throw new NotFoundException('Notification not found');
    if (!row.readAt) {
      row.readAt = new Date();
      await this.notificationsRepo.save(row);
    }
    return toNotificationView(row);
  }

  // PATCH /api/notifications/me/read-all
  async markAllRead(userId: string) {
    const result = await this.notificationsRepo.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
    return { updated: result.affected ?? 0 };
  }
}
