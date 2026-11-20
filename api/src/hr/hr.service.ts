import { Injectable, NotFoundException } from '@nestjs/common';
import type { BranchIdFilter } from '../common/workshop-scope';
import { EmploymentType, LeaveStatus } from '@prisma/client';
import { dateOnly, enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { UpdateLeaveRequestDto } from './dto/update-leave-request.dto';

@Injectable()
export class HrService {
  constructor(private readonly prisma: PrismaService) {}

  async listEmployees(branchId: BranchIdFilter) {
    const rows = await this.prisma.employee.findMany({
      where: { branchId, isActive: true },
      orderBy: { employeeNumber: 'asc' },
    });
    return rows.map((e) => this.mapEmployee(e));
  }

  async getEmployee(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.employee.findFirst({
      where: { id, branchId, isActive: true },
    });
    if (!row) throw new NotFoundException('Employee not found');
    return this.mapEmployee(row);
  }

  async updateEmployee(branchId: BranchIdFilter, id: string, dto: UpdateEmployeeDto) {
    const existing = await this.prisma.employee.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Employee not found');

    const row = await this.prisma.employee.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.department !== undefined ? { department: dto.department } : {}),
        ...(dto.employmentType !== undefined
          ? {
              employmentType: enumFromApi<EmploymentType>(
                dto.employmentType,
                Object.values(EmploymentType),
              ),
            }
          : {}),
        ...(dto.joiningDate !== undefined
          ? { joiningDate: new Date(dto.joiningDate) }
          : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.nationalId !== undefined ? { nationalId: dto.nationalId } : {}),
        ...(dto.visaExpiry !== undefined
          ? { visaExpiry: dto.visaExpiry ? new Date(dto.visaExpiry) : null }
          : {}),
        ...(dto.licenseExpiry !== undefined
          ? {
              licenseExpiry: dto.licenseExpiry
                ? new Date(dto.licenseExpiry)
                : null,
            }
          : {}),
        ...(dto.baseSalary !== undefined ? { baseSalary: dto.baseSalary } : {}),
        ...(dto.emergencyContact !== undefined
          ? { emergencyContact: dto.emergencyContact }
          : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills } : {}),
        ...(dto.bankIban !== undefined ? { bankIban: dto.bankIban } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return this.mapEmployee(row);
  }

  async removeEmployee(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.employee.findFirst({
      where: { id, branchId, isActive: true },
    });
    if (!existing) throw new NotFoundException('Employee not found');
    const row = await this.prisma.employee.update({
      where: { id },
      data: { isActive: false },
    });
    return this.mapEmployee(row);
  }

  async createEmployee(branchId: string, dto: CreateEmployeeDto) {
    const count = await this.prisma.employee.count({ where: { branchId } });
    const employeeNumber = `EMP-${100 + count + 1}`;
    const row = await this.prisma.employee.create({
      data: {
        branchId,
        employeeNumber,
        name: dto.name,
        role: dto.role,
        department: dto.department ?? '',
        employmentType: dto.employmentType
          ? enumFromApi<EmploymentType>(
              dto.employmentType,
              Object.values(EmploymentType),
            )
          : EmploymentType.FULL_TIME,
        joiningDate: new Date(dto.joiningDate),
        phone: dto.phone ?? '',
        email: dto.email ?? '',
        nationalId: dto.nationalId ?? '',
        visaExpiry: dto.visaExpiry ? new Date(dto.visaExpiry) : undefined,
        licenseExpiry: dto.licenseExpiry
          ? new Date(dto.licenseExpiry)
          : undefined,
        baseSalary: dto.baseSalary ?? 0,
        emergencyContact: dto.emergencyContact ?? '',
        skills: dto.skills ?? [],
        bankIban: dto.bankIban ?? '',
      },
    });
    return this.mapEmployee(row);
  }

  async listAttendance(branchId: BranchIdFilter) {
    const rows = await this.prisma.attendance.findMany({
      where: { employee: { branchId } },
      include: { employee: true },
      orderBy: { date: 'desc' },
    });
    return rows.map((a) => ({
      id: a.id,
      employeeId: a.employeeId,
      employeeName: a.employee.name,
      date: dateOnly(a.date),
      clockIn: a.clockIn ? isoDate(a.clockIn) : null,
      clockOut: a.clockOut ? isoDate(a.clockOut) : null,
      overtimeHours: a.overtimeHours,
      notes: a.notes,
    }));
  }

  async createAttendance(branchId: string, dto: CreateAttendanceDto) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: dto.employeeId, branchId },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    const row = await this.prisma.attendance.create({
      data: {
        employeeId: dto.employeeId,
        date: new Date(dto.date),
        clockIn: dto.clockIn ? new Date(dto.clockIn) : null,
        clockOut: dto.clockOut ? new Date(dto.clockOut) : null,
        overtimeHours: dto.overtimeHours ?? 0,
        notes: dto.notes ?? '',
      },
    });
    return row;
  }

  async listLeaveRequests(branchId: BranchIdFilter) {
    const rows = await this.prisma.leaveRequest.findMany({
      where: { employee: { branchId } },
      include: { employee: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((l) => ({
      id: l.id,
      employeeId: l.employeeId,
      employeeName: l.employee.name,
      type: l.type,
      startDate: dateOnly(l.startDate),
      endDate: dateOnly(l.endDate),
      status: enumToApi(l.status),
      reason: l.reason,
      createdAt: isoDate(l.createdAt),
    }));
  }

  async createLeaveRequest(branchId: string, dto: CreateLeaveRequestDto) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: dto.employeeId, branchId },
    });
    if (!employee) throw new NotFoundException('Employee not found');
    const row = await this.prisma.leaveRequest.create({
      data: {
        employeeId: dto.employeeId,
        type: dto.type,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        reason: dto.reason ?? '',
      },
    });
    return row;
  }

  async updateLeaveRequest(
    branchId: BranchIdFilter,
    id: string,
    dto: UpdateLeaveRequestDto,
  ) {
    const existing = await this.prisma.leaveRequest.findFirst({
      where: { id, employee: { branchId } },
    });
    if (!existing) throw new NotFoundException('Leave request not found');
    const row = await this.prisma.leaveRequest.update({
      where: { id },
      data: {
        status: dto.status
          ? enumFromApi<LeaveStatus>(dto.status, Object.values(LeaveStatus))
          : undefined,
        reason: dto.reason,
      },
    });
    return row;
  }

  private mapEmployee(e: {
    id: string;
    employeeNumber: string;
    name: string;
    role: string;
    department: string;
    employmentType: EmploymentType;
    joiningDate: Date;
    phone: string;
    email: string;
    isActive: boolean;
    nationalId: string;
    visaExpiry: Date | null;
    licenseExpiry: Date | null;
    baseSalary: number;
    emergencyContact: string;
    skills: string[];
    bankIban: string;
    createdAt: Date;
  }) {
    return {
      id: e.id,
      employeeNumber: e.employeeNumber,
      name: e.name,
      role: e.role,
      department: e.department,
      employmentType: enumToApi(e.employmentType),
      joiningDate: dateOnly(e.joiningDate),
      phone: e.phone,
      email: e.email,
      isActive: e.isActive,
      nationalId: e.nationalId,
      visaExpiry: e.visaExpiry ? isoDate(e.visaExpiry) : undefined,
      licenseExpiry: e.licenseExpiry ? isoDate(e.licenseExpiry) : undefined,
      baseSalary: e.baseSalary,
      emergencyContact: e.emergencyContact,
      skills: e.skills,
      bankIban: e.bankIban,
      createdAt: isoDate(e.createdAt),
    };
  }
}
