import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { CrmService } from './crm.service';

@Controller()
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('leads')
  @RequirePermissions('crm:read')
  listLeads(@CurrentUser() user: RequestUser) {
    return this.crm.listLeads(readBranchFilter(user));
  }

  @Get('leads/:id')
  @RequirePermissions('crm:read')
  getLead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.crm.getLead(readBranchFilter(user), id);
  }

  @Post('leads')
  @RequirePermissions('crm:write')
  createLead(@CurrentUser() user: RequestUser, @Body() dto: CreateLeadDto) {
    return this.crm.createLead(writeBranchId(user), dto);
  }

  @Patch('leads/:id')
  @RequirePermissions('crm:write')
  updateLead(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    return this.crm.updateLead(readBranchFilter(user), id, dto);
  }

  @Delete('leads/:id')
  @RequirePermissions('crm:write')
  removeLead(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.crm.removeLead(readBranchFilter(user), id);
  }

  @Get('campaigns')
  @RequirePermissions('crm:read')
  listCampaigns(@CurrentUser() user: RequestUser) {
    return this.crm.listCampaigns(readBranchFilter(user));
  }

  @Post('campaigns')
  @RequirePermissions('crm:write')
  createCampaign(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateCampaignDto,
  ) {
    return this.crm.createCampaign(writeBranchId(user), dto);
  }

  @Patch('campaigns/:id')
  @RequirePermissions('crm:write')
  updateCampaign(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateCampaignDto,
  ) {
    return this.crm.updateCampaign(readBranchFilter(user), id, dto);
  }

  @Delete('campaigns/:id')
  @RequirePermissions('crm:write')
  removeCampaign(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.crm.removeCampaign(readBranchFilter(user), id);
  }
}
