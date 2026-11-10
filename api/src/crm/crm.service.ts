import { Injectable, NotFoundException } from '@nestjs/common';
import { CampaignChannel } from '@prisma/client';
import { enumFromApi, enumToApi, isoDate } from '../common/enum.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { CreateCampaignDto } from './dto/create-campaign.dto';

@Injectable()
export class CrmService {
  constructor(private readonly prisma: PrismaService) {}

  async listLeads(branchId: string) {
    const rows = await this.prisma.lead.findMany({
      where: { OR: [{ branchId }, { branchId: null }] },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((l) => this.mapLead(l));
  }

  async getLead(branchId: string, id: string) {
    const row = await this.prisma.lead.findFirst({
      where: {
        id,
        OR: [{ branchId }, { branchId: null }],
      },
    });
    if (!row) throw new NotFoundException('Lead not found');
    return this.mapLead(row);
  }

  async createLead(branchId: string, dto: CreateLeadDto) {
    const row = await this.prisma.lead.create({
      data: {
        branchId,
        customerId: dto.customerId,
        name: dto.name,
        phone: dto.phone,
        source: dto.source ?? 'walk-in',
        stage: dto.stage ?? 'new',
        notes: dto.notes ?? '',
        email: dto.email ?? '',
        company: dto.company ?? '',
        expectedValue: dto.expectedValue ?? 0,
        nextFollowUp: dto.nextFollowUp
          ? new Date(dto.nextFollowUp)
          : undefined,
        assignedTo: dto.assignedTo ?? '',
      },
    });
    return this.mapLead(row);
  }

  async updateLead(branchId: string, id: string, dto: UpdateLeadDto) {
    const existing = await this.prisma.lead.findFirst({
      where: {
        id,
        OR: [{ branchId }, { branchId: null }],
      },
    });
    if (!existing) throw new NotFoundException('Lead not found');
    const row = await this.prisma.lead.update({
      where: { id },
      data: {
        ...(dto.customerId !== undefined ? { customerId: dto.customerId } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.source !== undefined ? { source: dto.source } : {}),
        ...(dto.stage !== undefined ? { stage: dto.stage } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.company !== undefined ? { company: dto.company } : {}),
        ...(dto.expectedValue !== undefined
          ? { expectedValue: dto.expectedValue }
          : {}),
        ...(dto.nextFollowUp !== undefined
          ? {
              nextFollowUp: dto.nextFollowUp
                ? new Date(dto.nextFollowUp)
                : null,
            }
          : {}),
        ...(dto.assignedTo !== undefined ? { assignedTo: dto.assignedTo } : {}),
      },
    });
    return this.mapLead(row);
  }

  async listCampaigns(branchId: string) {
    const rows = await this.prisma.campaign.findMany({
      where: { branchId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((c) => this.mapCampaign(c));
  }

  async createCampaign(branchId: string, dto: CreateCampaignDto) {
    const row = await this.prisma.campaign.create({
      data: {
        branchId,
        name: dto.name,
        channel: enumFromApi<CampaignChannel>(
          dto.channel,
          Object.values(CampaignChannel),
        ),
        message: dto.message,
        audience: dto.audience ?? 'all',
        sentCount: dto.sentCount ?? 0,
        scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
        segmentFilter: dto.segmentFilter ?? '',
        offerCode: dto.offerCode ?? '',
      },
    });
    return this.mapCampaign(row);
  }

  private mapLead(l: {
    id: string;
    branchId: string | null;
    customerId: string | null;
    name: string;
    phone: string;
    source: string;
    stage: string;
    notes: string;
    email: string;
    company: string;
    expectedValue: number;
    nextFollowUp: Date | null;
    assignedTo: string;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: l.id,
      branchId: l.branchId,
      customerId: l.customerId,
      name: l.name,
      phone: l.phone,
      source: l.source,
      stage: l.stage,
      notes: l.notes,
      email: l.email,
      company: l.company,
      expectedValue: l.expectedValue,
      nextFollowUp: l.nextFollowUp ? isoDate(l.nextFollowUp) : undefined,
      assignedTo: l.assignedTo,
      createdAt: isoDate(l.createdAt),
      updatedAt: isoDate(l.updatedAt),
    };
  }

  private mapCampaign(c: {
    id: string;
    name: string;
    channel: CampaignChannel;
    message: string;
    audience: string;
    sentCount: number;
    scheduledAt: Date | null;
    segmentFilter: string;
    offerCode: string;
    createdAt: Date;
  }) {
    return {
      id: c.id,
      name: c.name,
      channel: enumToApi(c.channel),
      message: c.message,
      audience: c.audience,
      sentCount: c.sentCount,
      scheduledAt: c.scheduledAt ? isoDate(c.scheduledAt) : undefined,
      segmentFilter: c.segmentFilter,
      offerCode: c.offerCode,
      createdAt: isoDate(c.createdAt),
    };
  }
}
