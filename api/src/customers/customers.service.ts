import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CustomerStatus,
  CustomerType,
  Prisma,
} from '@prisma/client';
import { enumFromApi } from '../common/enum.util';
import type { BranchIdFilter } from '../common/workshop-scope';
import { mapCustomer } from '../common/workshop.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(branchId: BranchIdFilter, query = '') {
    const q = query.trim();
    const where: Prisma.CustomerWhereInput = {
      branchId,
      status: { not: CustomerStatus.INACTIVE },
    };
    if (q) {
      where.OR = [
        { customerNumber: { contains: q, mode: 'insensitive' } },
        { firstName: { contains: q, mode: 'insensitive' } },
        { secondName: { contains: q, mode: 'insensitive' } },
        { mobile: { contains: q } },
        { email: { contains: q, mode: 'insensitive' } },
      ];
    }
    const rows = await this.prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(mapCustomer);
  }

  async get(branchId: BranchIdFilter, id: string) {
    const row = await this.prisma.customer.findFirst({
      where: { id, branchId, status: { not: CustomerStatus.INACTIVE } },
    });
    if (!row) throw new NotFoundException('Customer not found');
    return mapCustomer(row);
  }

  async remove(branchId: BranchIdFilter, id: string) {
    const existing = await this.prisma.customer.findFirst({
      where: { id, branchId, status: { not: CustomerStatus.INACTIVE } },
    });
    if (!existing) throw new NotFoundException('Customer not found');
    const row = await this.prisma.customer.update({
      where: { id },
      data: { status: CustomerStatus.INACTIVE },
    });
    return mapCustomer(row);
  }

  async create(branchId: string, dto: CreateCustomerDto) {
    const dup = await this.prisma.customer.findFirst({
      where: { branchId, mobile: dto.mobile },
    });
    if (dup) {
      throw new ConflictException(
        `Duplicate mobile: already used by ${dup.customerNumber}`,
      );
    }
    const count = await this.prisma.customer.count({ where: { branchId } });
    const customerNumber = `CUS-${1000 + count + 1}`;
    const row = await this.prisma.customer.create({
      data: {
        branchId,
        customerNumber,
        firstName: dto.firstName,
        secondName: dto.secondName,
        mobile: dto.mobile,
        whatsapp: dto.whatsapp ?? dto.mobile,
        whatsappSameAsMobile: dto.whatsappSameAsMobile ?? true,
        email: dto.email ?? '',
        type: dto.type
          ? enumFromApi<CustomerType>(dto.type, Object.values(CustomerType))
          : CustomerType.INDIVIDUAL,
        status: dto.status
          ? enumFromApi<CustomerStatus>(dto.status, Object.values(CustomerStatus))
          : CustomerStatus.ACTIVE,
        notes: dto.notes ?? '',
        tags: dto.tags ?? [],
        companyName: dto.companyName ?? '',
        taxNumber: dto.taxNumber ?? '',
        nationalId: dto.nationalId ?? '',
        address: dto.address ?? '',
        city: dto.city ?? '',
        creditLimit: dto.creditLimit ?? 0,
        preferredLanguage: dto.preferredLanguage ?? 'en',
        preferredContact: dto.preferredContact ?? 'mobile',
        source: dto.source ?? 'walk-in',
        alternatePhone: dto.alternatePhone ?? '',
      },
    });
    return mapCustomer(row);
  }

  async update(branchId: BranchIdFilter, id: string, dto: UpdateCustomerDto) {
    const existing = await this.prisma.customer.findFirst({
      where: { id, branchId },
    });
    if (!existing) throw new NotFoundException('Customer not found');
    if (dto.mobile) {
      const dup = await this.prisma.customer.findFirst({
        where: {
          branchId: existing.branchId,
          mobile: dto.mobile,
          NOT: { id },
        },
      });
      if (dup) {
        throw new ConflictException(
          `Duplicate mobile: already used by ${dup.customerNumber}`,
        );
      }
    }
    const row = await this.prisma.customer.update({
      where: { id },
      data: {
        firstName: dto.firstName,
        secondName: dto.secondName,
        mobile: dto.mobile,
        whatsapp: dto.whatsapp,
        whatsappSameAsMobile: dto.whatsappSameAsMobile,
        email: dto.email,
        notes: dto.notes,
        tags: dto.tags,
        type: dto.type
          ? enumFromApi<CustomerType>(dto.type, Object.values(CustomerType))
          : undefined,
        status: dto.status
          ? enumFromApi<CustomerStatus>(dto.status, Object.values(CustomerStatus))
          : undefined,
        companyName: dto.companyName,
        taxNumber: dto.taxNumber,
        nationalId: dto.nationalId,
        address: dto.address,
        city: dto.city,
        creditLimit: dto.creditLimit,
        preferredLanguage: dto.preferredLanguage,
        preferredContact: dto.preferredContact,
        source: dto.source,
        alternatePhone: dto.alternatePhone,
      },
    });
    return mapCustomer(row);
  }
}
