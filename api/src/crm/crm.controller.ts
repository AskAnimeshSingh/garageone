import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { CrmService } from './crm.service';

@Controller()
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('leads')
  @RequirePermissions('crm:read')
  listLeads(@CurrentUser() user: RequestUser) {
    return this.crm.listLeads(user.branchId);
  }

  @Get('leads/:id')
  @RequirePermissions('crm:read')
  getLead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.crm.getLead(user.branchId, id);
  }

  @Post('leads')
  @RequirePermissions('crm:write')
  createLead(@CurrentUser() user: RequestUser, @Body() dto: CreateLeadDto) {
    return this.crm.createLead(user.branchId, dto);
  }

  @Patch('leads/:id')
  @RequirePermissions('crm:write')
  updateLead(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.crm.updateLead(user.branchId, id, dto);
  }

  @Get('campaigns')
  @RequirePermissions('crm:read')
  listCampaigns(@CurrentUser() user: RequestUser) {
    return this.crm.listCampaigns(user.branchId);
  }

  @Post('campaigns')
  @RequirePermissions('crm:write')
  createCampaign(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateCampaignDto,
  ) {
    return this.crm.createCampaign(user.branchId, dto);
  }
}
