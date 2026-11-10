import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { mapVehicle } from '../common/workshop.mapper';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';

@Injectable()
export class VehiclesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: string, customerId?: string) {
    const rows = await this.prisma.vehicle.findMany({
      where: { branchId, ...(customerId ? { customerId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapVehicle);
  }

  async get(branchId: string, id: string) {
    const row = await this.prisma.vehicle.findFirst({
      where: { id, branchId },
    });
    if (!row) throw new NotFoundException('Vehicle not found');
    return mapVehicle(row);
  }

  async create(branchId: string, dto: CreateVehicleDto) {
    if (dto.chassis.length !== 17) {
      throw new BadRequestException(
        'Chassis / VIN must be exactly 17 characters',
      );
    }
    const plateNorm = dto.plateNumber.replace(/\s/g, '').toLowerCase();
    const existing = await this.prisma.vehicle.findMany({ where: { branchId } });
    const plateDup = existing.find(
      (v) => v.plateNumber.replace(/\s/g, '').toLowerCase() === plateNorm,
    );
    if (plateDup) {
      throw new ConflictException(
        `Duplicate plate number: ${plateDup.plateNumber}`,
      );
    }
    const row = await this.prisma.vehicle.create({
      data: {
        branchId,
        customerId: dto.customerId,
        chassis: dto.chassis,
        plateNumber: dto.plateNumber,
        manufacturer: dto.manufacturer,
        model: dto.model,
        year: dto.year,
        registrationDate: new Date(dto.registrationDate),
        preferences: dto.preferences ?? [],
        mileageKm: dto.mileageKm,
        color: dto.color ?? '',
        fuelType: dto.fuelType ?? '',
        transmission: dto.transmission ?? '',
        engineNumber: dto.engineNumber ?? '',
        nextServiceDueKm: dto.nextServiceDueKm,
        nextServiceDueDate: dto.nextServiceDueDate
          ? new Date(dto.nextServiceDueDate)
          : undefined,
        insuranceExpiry: dto.insuranceExpiry
          ? new Date(dto.insuranceExpiry)
          : undefined,
        vinNotes: dto.vinNotes ?? '',
      },
    });
    return mapVehicle(row);
  }

  async update(branchId: string, id: string, dto: UpdateVehicleDto) {
    await this.get(branchId, id);
    if (dto.chassis !== undefined && dto.chassis.length !== 17) {
      throw new BadRequestException(
        'Chassis / VIN must be exactly 17 characters',
      );
    }
    if (dto.plateNumber !== undefined) {
      const plateNorm = dto.plateNumber.replace(/\s/g, '').toLowerCase();
      const existing = await this.prisma.vehicle.findMany({ where: { branchId } });
      const plateDup = existing.find(
        (v) =>
          v.id !== id &&
          v.plateNumber.replace(/\s/g, '').toLowerCase() === plateNorm,
      );
      if (plateDup) {
        throw new ConflictException(
          `Duplicate plate number: ${plateDup.plateNumber}`,
        );
      }
    }
    const row = await this.prisma.vehicle.update({
      where: { id },
      data: {
        customerId: dto.customerId,
        chassis: dto.chassis,
        plateNumber: dto.plateNumber,
        manufacturer: dto.manufacturer,
        model: dto.model,
        year: dto.year,
        registrationDate: dto.registrationDate
          ? new Date(dto.registrationDate)
          : undefined,
        preferences: dto.preferences,
        mileageKm: dto.mileageKm,
        color: dto.color,
        fuelType: dto.fuelType,
        transmission: dto.transmission,
        engineNumber: dto.engineNumber,
        nextServiceDueKm: dto.nextServiceDueKm,
        nextServiceDueDate: dto.nextServiceDueDate
          ? new Date(dto.nextServiceDueDate)
          : undefined,
        insuranceExpiry: dto.insuranceExpiry
          ? new Date(dto.insuranceExpiry)
          : undefined,
        vinNotes: dto.vinNotes,
      },
    });
    return mapVehicle(row);
  }
}
