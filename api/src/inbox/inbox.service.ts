import { Injectable, NotFoundException } from '@nestjs/common';
import type { RequestUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InboxService {
  constructor(private readonly prisma: PrismaService) {}

  private toDto(n: {
    id: string;
    title: string;
    body: string;
    type: string;
    link: string;
    readAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.type,
      link: n.link,
      read: Boolean(n.readAt),
      readAt: n.readAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    };
  }

  async list(user: RequestUser, opts?: { limit?: number; offset?: number }) {
    const take = Math.min(Math.max(opts?.limit ?? 50, 1), 200);
    const skip = Math.max(opts?.offset ?? 0, 0);
    const [items, total, unreadCount] = await Promise.all([
      this.prisma.inAppNotification.findMany({
        where: { userId: user.id, tenantId: user.tenantId },
        orderBy: { createdAt: 'desc' },
        take,
        skip,
      }),
      this.prisma.inAppNotification.count({
        where: { userId: user.id, tenantId: user.tenantId },
      }),
      this.prisma.inAppNotification.count({
        where: { userId: user.id, tenantId: user.tenantId, readAt: null },
      }),
    ]);
    return {
      items: items.map((n) => this.toDto(n)),
      total,
      unreadCount,
      limit: take,
      offset: skip,
    };
  }

  async unreadCount(user: RequestUser) {
    const unreadCount = await this.prisma.inAppNotification.count({
      where: { userId: user.id, tenantId: user.tenantId, readAt: null },
    });
    return { unreadCount };
  }

  async markRead(user: RequestUser, id: string) {
    const existing = await this.prisma.inAppNotification.findFirst({
      where: { id, userId: user.id, tenantId: user.tenantId },
    });
    if (!existing) throw new NotFoundException('Notification not found');
    if (existing.readAt) return this.toDto(existing);
    const updated = await this.prisma.inAppNotification.update({
      where: { id },
      data: { readAt: new Date() },
    });
    return this.toDto(updated);
  }

  async markAllRead(user: RequestUser) {
    const result = await this.prisma.inAppNotification.updateMany({
      where: { userId: user.id, tenantId: user.tenantId, readAt: null },
      data: { readAt: new Date() },
    });
    return { ok: true, updated: result.count };
  }

  async clearAll(user: RequestUser) {
    const result = await this.prisma.inAppNotification.deleteMany({
      where: { userId: user.id, tenantId: user.tenantId },
    });
    return { ok: true, deleted: result.count };
  }

  async clearOne(user: RequestUser, id: string) {
    const existing = await this.prisma.inAppNotification.findFirst({
      where: { id, userId: user.id, tenantId: user.tenantId },
    });
    if (!existing) throw new NotFoundException('Notification not found');
    await this.prisma.inAppNotification.delete({ where: { id } });
    return { ok: true };
  }

  /** Helper for other modules / seed / broadcast. */
  async createForUser(input: {
    tenantId: string;
    userId: string;
    title: string;
    body?: string;
    type?: string;
    link?: string;
  }) {
    const created = await this.prisma.inAppNotification.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        title: input.title,
        body: input.body ?? '',
        type: input.type ?? 'info',
        link: input.link ?? '',
      },
    });
    return this.toDto(created);
  }
}
