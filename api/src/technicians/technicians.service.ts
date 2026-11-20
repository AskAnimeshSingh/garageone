import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import { TechnicianStatus } from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import { mapTechnician } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTechnicianDto } from './dto/create-technician.dto';
import { UpdateTechnicianDto } from './dto/update-technician.dto';

@Injectable()
export class TechniciansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: BranchIdFilter, includeInactive = false) {
    const rows = await this.prisma.technician.findMany({
      where: {
        branchId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
    return rows.map(mapTechnician);
  }

  async get(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.technician.findFirst({
      where: { id, branchId },
    });
    if (!row) throw new NotFoundException('Technician not found');
    return mapTechnician(row);
  }

  async create(branchId: string, dto: CreateTechnicianDto) {
    if (!dto.name?.trim()) throw new BadRequestException('Name is required');
    if (!dto.specialty?.trim()) {
      throw new BadRequestException('Specialty is required');
    }
    if (dto.employeeId) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: dto.employeeId, branchId },
      });
      if (!emp) throw new BadRequestException('Linked employee not found');
    }

    const row = await this.prisma.technician.create({
      data: {
        branchId,
        name: dto.name.trim(),
        specialty: dto.specialty.trim(),
        status: dto.status
          ? enumFromApi<TechnicianStatus>(
              dto.status,
              Object.values(TechnicianStatus),
            )
          : TechnicianStatus.IDLE,
        employeeId: dto.employeeId || null,
        level: dto.level || 'mid',
        phone: dto.phone ?? '',
        email: dto.email ?? '',
        nationalId: dto.nationalId ?? '',
        idDocType: dto.idDocType ?? 'national_id',
        idDocNumber: dto.idDocNumber ?? '',
        idDocExpiry: dto.idDocExpiry ? new Date(dto.idDocExpiry) : null,
        idVerified: Boolean(dto.idVerified),
        idVerifiedAt: dto.idVerified ? new Date() : null,
        licenseNumber: dto.licenseNumber ?? '',
        licenseType: dto.licenseType ?? '',
        licenseExpiry: dto.licenseExpiry ? new Date(dto.licenseExpiry) : null,
        licenseVerified: Boolean(dto.licenseVerified),
        licenseVerifiedAt: dto.licenseVerified ? new Date() : null,
        experienceYears: dto.experienceYears ?? 0,
        joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : null,
        baseSalary: dto.baseSalary ?? 0,
        hourlyRate: dto.hourlyRate ?? 0,
        overtimeRate: dto.overtimeRate ?? 0,
        skills: dto.skills ?? [],
        certifications: dto.certifications ?? '',
        emergencyContact: dto.emergencyContact ?? '',
        bayPreference: dto.bayPreference ?? '',
        docsVerified: Boolean(dto.docsVerified),
        docsVerifiedAt: dto.docsVerified ? new Date() : null,
        docsNotes: dto.docsNotes ?? '',
        notes: dto.notes ?? '',
        isActive: dto.isActive !== false,
      },
    });
    return mapTechnician(row);
  }

  async update(branchId: BranchIdFilter, id: string, dto: UpdateTechnicianDto) {
    const existing = await this.prisma.technician.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Technician not found');

    if (dto.employeeId) {
      const emp = await this.prisma.employee.findFirst({
        where: { id: dto.employeeId, branchId },
      });
      if (!emp) throw new BadRequestException('Linked employee not found');
    }

    const idVerified =
      dto.idVerified === undefined ? undefined : Boolean(dto.idVerified);
    const licenseVerified =
      dto.licenseVerified === undefined
        ? undefined
        : Boolean(dto.licenseVerified);
    const docsVerified =
      dto.docsVerified === undefined ? undefined : Boolean(dto.docsVerified);

    const row = await this.prisma.technician.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        specialty: dto.specialty?.trim(),
        status: dto.status
          ? enumFromApi<TechnicianStatus>(
              dto.status,
              Object.values(TechnicianStatus),
            )
          : undefined,
        currentRoId:
          dto.currentRoId === undefined ? undefined : dto.currentRoId || null,
        employeeId:
          dto.employeeId === undefined ? undefined : dto.employeeId || null,
        level: dto.level,
        phone: dto.phone,
        email: dto.email,
        nationalId: dto.nationalId,
        idDocType: dto.idDocType,
        idDocNumber: dto.idDocNumber,
        idDocExpiry:
          dto.idDocExpiry === undefined
            ? undefined
            : dto.idDocExpiry
              ? new Date(dto.idDocExpiry)
              : null,
        idVerified,
        idVerifiedAt:
          idVerified === undefined
            ? undefined
            : idVerified
              ? existing.idVerifiedAt ?? new Date()
              : null,
        licenseNumber: dto.licenseNumber,
        licenseType: dto.licenseType,
        licenseExpiry:
          dto.licenseExpiry === undefined
            ? undefined
            : dto.licenseExpiry
              ? new Date(dto.licenseExpiry)
              : null,
        licenseVerified,
        licenseVerifiedAt:
          licenseVerified === undefined
            ? undefined
            : licenseVerified
              ? existing.licenseVerifiedAt ?? new Date()
              : null,
        experienceYears: dto.experienceYears,
        joiningDate:
          dto.joiningDate === undefined
            ? undefined
            : dto.joiningDate
              ? new Date(dto.joiningDate)
              : null,
        baseSalary: dto.baseSalary,
        hourlyRate: dto.hourlyRate,
        overtimeRate: dto.overtimeRate,
        skills: dto.skills,
        certifications: dto.certifications,
        emergencyContact: dto.emergencyContact,
        bayPreference: dto.bayPreference,
        docsVerified,
        docsVerifiedAt:
          docsVerified === undefined
            ? undefined
            : docsVerified
              ? existing.docsVerifiedAt ?? new Date()
              : null,
        docsNotes: dto.docsNotes,
        notes: dto.notes,
        isActive: dto.isActive,
      },
    });
    return mapTechnician(row);
  }

  async remove(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.technician.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Technician not found');
    // Soft-deactivate to preserve RO history references
    const row = await this.prisma.technician.update({
      where: { id },
      data: {
        isActive: false,
        status: TechnicianStatus.OFF,
        currentRoId: null,
      },
    });
    return mapTechnician(row);
  }
}
