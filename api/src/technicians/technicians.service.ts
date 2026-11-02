import { Injectable, NotFoundException } from '@nestjs/common';
import { TechnicianStatus } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapTechnician } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateTechnicianDto } from './dto/update-technician.dto';

@Injectable()
export class TechniciansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: string) {
    const rows = await this.prisma.technician.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
    return rows.map(mapTechnician);
  }

  async update(branchId: string, id: string, dto: UpdateTechnicianDto) {
    const existing = await this.prisma.technician.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Technician not found');
    const row = await this.prisma.technician.update({
      where: { id },
      data: {
        name: dto.name,
        specialty: dto.specialty,
        status: dto.status
          ? enumFromApi<TechnicianStatus>(
              dto.status,
              Object.values(TechnicianStatus),
            )
          : undefined,
        currentRoId: dto.currentRoId,
      },
    });
    return mapTechnician(row);
  }
}
