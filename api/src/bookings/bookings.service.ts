import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, JobCardStatus, PaymentType } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapBooking, mapRepairOrder } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { ConvertBookingDto } from './dto/convert-booking.dto';
import type { RequestUser } from '../auth/auth.types';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: string) {
    const rows = await this.prisma.booking.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapBooking);
  }

  async create(branchId: string, dto: CreateBookingDto) {
    const count = await this.prisma.booking.count({ where: { branchId } });
    const bookingNumber = `BK-2026-${String(140 + count + 1).padStart(4, '0')}`;
    const row = await this.prisma.booking.create({
      data: {
        branchId,
        bookingNumber,
        customerId: dto.customerId,
        vehicleId: dto.vehicleId,
        date: new Date(dto.date),
        time: dto.time,
        advisorId: dto.advisorId,
        advisorName: dto.advisorName,
        status: dto.status
          ? enumFromApi<BookingStatus>(dto.status, Object.values(BookingStatus))
          : BookingStatus.SCHEDULED,
        notes: dto.notes ?? '',
        serviceType: dto.serviceType ?? 'general',
        priority: dto.priority ?? 'normal',
        estimatedDurationMin: dto.estimatedDurationMin ?? 60,
        source: dto.source ?? 'phone',
        odometerKm: dto.odometerKm,
        bayNumber: dto.bayNumber ?? '',
        contactPhone: dto.contactPhone ?? '',
      },
    });
    return mapBooking(row);
  }

  async convert(
    branchId: string,
    bookingId: string,
    dto: ConvertBookingDto,
    creator: RequestUser,
  ) {
    const booking = await this.prisma.booking.findFirst({
      where: { id: bookingId, branchId },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status === BookingStatus.CONVERTED) {
      throw new BadRequestException('Booking already converted');
    }

    const openWip = await this.prisma.repairOrder.findMany({
      where: {
        branchId,
        vehicleId: booking.vehicleId,
        status: { not: JobCardStatus.DELIVERED },
      },
      include: { laborLines: true, partLines: true },
    });

    const roCount = await this.prisma.repairOrder.count({ where: { branchId } });
    const roNumber = `RO-2026-${String(880 + roCount + 1).padStart(4, '0')}`;

    const creatorUser = await this.prisma.user.findUniqueOrThrow({
      where: { id: creator.id },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      const ro = await tx.repairOrder.create({
        data: {
          branchId,
          roNumber,
          customerId: booking.customerId,
          vehicleId: booking.vehicleId,
          bookingId: booking.id,
          paymentType: enumFromApi<PaymentType>(
            dto.paymentType,
            Object.values(PaymentType),
          ),
          customerWaiting: dto.customerWaiting ?? false,
          status: JobCardStatus.NOT_STARTED,
          percentComplete: 0,
          creatorId: creatorUser.id,
          creatorName: creatorUser.name,
          advisorId: booking.advisorId,
          advisorName: booking.advisorName,
          complaints: booking.notes,
        },
        include: { laborLines: true, partLines: true },
      });
      await tx.booking.update({
        where: { id: booking.id },
        data: { status: BookingStatus.CONVERTED },
      });
      return ro;
    });

    return {
      repairOrder: mapRepairOrder(result),
      wipWarnings: openWip.map(mapRepairOrder),
    };
  }
}
