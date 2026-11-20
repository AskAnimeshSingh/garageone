import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import { BookingStatus, JobCardStatus, PaymentType } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapBooking, mapRepairOrder } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { UpdateBookingDto } from './dto/update-booking.dto';
import { ConvertBookingDto } from './dto/convert-booking.dto';
import type { RequestUser } from '../auth/auth.types';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: BranchIdFilter) {
    const rows = await this.prisma.booking.findMany({
      where: { branchId, status: { not: BookingStatus.CANCELLED } },
      include: { branch: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapBooking);
  }

  async get(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.booking.findFirst({
      where: { id, branchId, status: { not: BookingStatus.CANCELLED } },
      include: { branch: { select: { id: true, name: true } } },
    });
    if (!row) throw new NotFoundException('Booking not found');
    return mapBooking(row);
  }

  async remove(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.booking.findFirst({
      where: { id, branchId, status: { not: BookingStatus.CANCELLED } },
    });
    if (!existing) throw new NotFoundException('Booking not found');
    if (existing.status === BookingStatus.CONVERTED) {
      throw new BadRequestException('Converted bookings cannot be deleted');
    }
    const row = await this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include: { branch: { select: { id: true, name: true } } },
    });
    return mapBooking(row);
  }

  async update(branchId: BranchIdFilter, id: string, dto: UpdateBookingDto) {
    const existing = await this.prisma.booking.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Booking not found');
    if (existing.status === BookingStatus.CONVERTED) {
      throw new BadRequestException('Converted bookings cannot be edited');
    }

    const row = await this.prisma.booking.update({
      where: { id },
      data: {
        ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
        ...(dto.vehicleId !== undefined ? { vehicleId: dto.vehicleId } : {}),
        ...(dto.date !== undefined ? { date: new Date(dto.date) } : {}),
        ...(dto.time !== undefined ? { time: dto.time } : {}),
        ...(dto.advisorId !== undefined ? { advisorId: dto.advisorId } : {}),
        ...(dto.advisorName !== undefined ? { advisorName: dto.advisorName } : {}),
        ...(dto.status !== undefined
          ? {
              status: enumFromApi<BookingStatus>(
                dto.status,
                Object.values(BookingStatus),
              ),
            }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.serviceType !== undefined ? { serviceType: dto.serviceType } : {}),
        ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
        ...(dto.estimatedDurationMin !== undefined
          ? { estimatedDurationMin: dto.estimatedDurationMin }
          : {}),
        ...(dto.source !== undefined ? { source: dto.source } : {}),
        ...(dto.odometerKm !== undefined ? { odometerKm: dto.odometerKm } : {}),
        ...(dto.bayNumber !== undefined ? { bayNumber: dto.bayNumber } : {}),
        ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
      },
    });
    return mapBooking(row);
  }

  private async nextBookingNumber(branchId: BranchIdFilter) {
    const year = new Date().getFullYear();
    const latest = await this.prisma.booking.findFirst({
      where: { branchId, bookingNumber: { startsWith: `BK-${year}-` } },
      orderBy: { bookingNumber: 'desc' },
      select: { bookingNumber: true },
    });
    const last = latest?.bookingNumber
      ? Number(latest.bookingNumber.split('-').pop())
      : 0;
    const next = (Number.isFinite(last) ? last : 0) + 1;
    return `BK-${year}-${String(next).padStart(4, '0')}`;
  }

  private async nextRoNumber(branchId: BranchIdFilter) {
    const year = new Date().getFullYear();
    const latest = await this.prisma.repairOrder.findFirst({
      where: { branchId, roNumber: { startsWith: `RO-${year}-` } },
      orderBy: { roNumber: 'desc' },
      select: { roNumber: true },
    });
    const last = latest?.roNumber
      ? Number(latest.roNumber.split('-').pop())
      : 0;
    const next = (Number.isFinite(last) ? last : 0) + 1;
    return `RO-${year}-${String(next).padStart(4, '0')}`;
  }

  async create(branchId: string, dto: CreateBookingDto) {
    const bookingNumber = await this.nextBookingNumber(branchId);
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
    branchId: BranchIdFilter,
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

    const writeBranch = booking.branchId;

    const openWip = await this.prisma.repairOrder.findMany({
      where: {
        branchId: writeBranch,
        vehicleId: booking.vehicleId,
        status: { not: JobCardStatus.DELIVERED },
      },
      include: { laborLines: true, partLines: true },
    });

    const roNumber = await this.nextRoNumber(writeBranch);

    const creatorUser = await this.prisma.user.findUniqueOrThrow({
      where: { id: creator.id },
    });

    const result = await this.prisma.$transaction(async (tx) => {
      const ro = await tx.repairOrder.create({
        data: {
          branchId: writeBranch,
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
