import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { memoryStorage } from 'multer';
import type { RequestUser } from '../auth/auth.types';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import {
  PermissionsMode,
  RequirePermissions,
} from '../common/decorators/permissions.decorator';
import { SystemService } from '../system/system.service';
import { PlatformService } from './platform.service';
import type { BrandingPatch, LogoSlot } from '../system/system.service';

@Controller()
export class PlatformController {
  constructor(
    private readonly platform: PlatformService,
    private readonly system: SystemService,
  ) {}

  @Public()
  @Get('health')
  health() {
    return this.platform.health();
  }

  @Get('platform/overview')
  @RequirePermissions('platform:admin')
  overview() {
    return this.platform.commercialOverview();
  }

  // ----- Owners (paying workshop customers) -----
  @Get('platform/owners')
  @RequirePermissions('platform:admin')
  owners() {
    return this.platform.listOwners();
  }

  @Get('platform/owners/:id')
  @RequirePermissions('platform:admin')
  owner(@Param('id') id: string) {
    return this.platform.getOwner(id);
  }

  @Post('platform/owners')
  @RequirePermissions('platform:admin')
  createOwner(
    @Body()
    body: {
      companyName: string;
      ownerName: string;
      ownerEmail: string;
      ownerPassword: string;
      ownerPhone?: string;
      planCode?: string;
      currency?: string;
      language?: string;
      timezone?: string;
      subscriptionEndsAt?: string;
      notes?: string;
    },
  ) {
    return this.platform.createOwner(body);
  }

  @Patch('platform/owners/:id')
  @RequirePermissions('platform:admin')
  updateOwner(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.platform.updateOwner(id, body as never);
  }

  @Post('platform/owners/:id/subscription')
  @RequirePermissions('platform:admin')
  changeSubscription(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body()
    body: {
      action: 'renew' | 'upgrade' | 'downgrade' | 'suspend' | 'reactivate';
      planCode?: string;
      endsAt?: string;
      months?: number;
      amount?: number;
      note?: string;
    },
  ) {
    return this.platform.changeSubscription(id, body.action, {
      ...body,
      actorId: user.id,
    });
  }

  @Get('platform/owners/:id/subscriptions')
  @RequirePermissions('platform:admin')
  subscriptionHistory(@Param('id') id: string) {
    return this.platform.listSubscriptionHistory(id);
  }

  // ----- Whitelabel branding per owner -----
  @Get('platform/owners/:id/branding')
  @RequirePermissions('platform:admin')
  ownerBranding(@Param('id') id: string) {
    return this.system.getSettingsForTenant(id);
  }

  @Patch('platform/owners/:id/branding')
  @RequirePermissions('platform:admin')
  updateOwnerBranding(
    @Param('id') id: string,
    @Body() body: BrandingPatch,
  ) {
    return this.system.updateSettingsForTenant(id, body);
  }

  @Post('platform/owners/:id/branding/logo')
  @RequirePermissions('platform:admin')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  uploadOwnerLogo(
    @Param('id') id: string,
    @Query('slot') slot: string,
    @UploadedFile() file: Parameters<SystemService['uploadLogoForTenant']>[2],
  ) {
    if (!file) throw new BadRequestException('file is required');
    return this.system.uploadLogoForTenant(id, this.logoSlot(slot), file);
  }

  @Delete('platform/owners/:id/branding/logo')
  @RequirePermissions('platform:admin')
  clearOwnerLogo(@Param('id') id: string, @Query('slot') slot: string) {
    return this.system.clearLogoForTenant(id, this.logoSlot(slot));
  }

  // ----- Seller (platform) branding -----
  @Get('platform/branding')
  @RequirePermissions('platform:admin')
  platformBranding(@CurrentUser() user: RequestUser) {
    return this.system.getSettingsForTenant(user.tenantId);
  }

  @Patch('platform/branding')
  @RequirePermissions('platform:admin')
  updatePlatformBranding(
    @CurrentUser() user: RequestUser,
    @Body() body: BrandingPatch,
  ) {
    return this.system.updateSettingsForTenant(user.tenantId, body);
  }

  @Post('platform/branding/logo')
  @RequirePermissions('platform:admin')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  uploadPlatformLogo(
    @CurrentUser() user: RequestUser,
    @Query('slot') slot: string,
    @UploadedFile() file: Parameters<SystemService['uploadLogoForTenant']>[2],
  ) {
    if (!file) throw new BadRequestException('file is required');
    return this.system.uploadLogoForTenant(
      user.tenantId,
      this.logoSlot(slot),
      file,
    );
  }

  @Delete('platform/branding/logo')
  @RequirePermissions('platform:admin')
  clearPlatformLogo(
    @CurrentUser() user: RequestUser,
    @Query('slot') slot: string,
  ) {
    return this.system.clearLogoForTenant(user.tenantId, this.logoSlot(slot));
  }

  private logoSlot(slot: string): LogoSlot {
    return slot === 'login' ||
      slot === 'sidebar' ||
      slot === 'both' ||
      slot === 'favicon' ||
      slot === 'hero'
      ? slot
      : 'both';
  }

  // ----- Workshops across all owners -----
  @Get('platform/workshops')
  @RequirePermissions('platform:admin')
  allWorkshops(@Query('tenantId') tenantId?: string) {
    return this.platform.listAllWorkshops(tenantId);
  }

  @Post('platform/workshops')
  @RequirePermissions('platform:admin')
  createWorkshop(
    @Body()
    body: {
      tenantId: string;
      name: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      bayCount?: number;
    },
  ) {
    return this.platform.createWorkshop(body.tenantId, body);
  }

  @Patch('platform/workshops/:id')
  @RequirePermissions('platform:admin')
  updateWorkshop(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.platform.updateWorkshop(id, body as never);
  }

  // ----- Platform (seller) users -----
  @Get('platform/users')
  @RequirePermissions('platform:admin')
  platformUsers() {
    return this.platform.listPlatformUsers();
  }

  @Post('platform/users')
  @RequirePermissions('platform:admin')
  createPlatformUser(
    @Body() body: { email: string; name: string; password: string },
  ) {
    return this.platform.createPlatformUser(body);
  }

  @Patch('platform/users/:id')
  @RequirePermissions('platform:admin')
  updatePlatformUser(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body()
    body: { name?: string; email?: string; password?: string; isActive?: boolean },
  ) {
    return this.platform.updatePlatformUser(id, body, user.id);
  }

  @Get('platform/audit')
  @RequirePermissions('platform:admin')
  platformAudit(@Query('limit') limit?: string) {
    return this.platform.listPlatformAudit(limit ? Number(limit) : 100);
  }

  // ----- Legacy aliases (kept for older clients) -----
  @Get('platform/tenants')
  @RequirePermissions('platform:admin')
  tenants() {
    return this.platform.listTenants();
  }

  @Post('platform/tenants')
  @RequirePermissions('platform:admin')
  async createTenant(
    @Body()
    body: {
      name: string;
      planCode?: string;
      currency?: string;
      language?: string;
      timezone?: string;
      adminEmail: string;
      adminName: string;
      adminPassword: string;
    },
  ) {
    const adminPasswordHash = await bcrypt.hash(body.adminPassword, 10);
    return this.platform.createTenant({
      ...body,
      adminPasswordHash,
    });
  }

  @Patch('platform/tenants/:id')
  @RequirePermissions('platform:admin')
  updateTenant(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.platform.updateTenant(id, body as never);
  }

  @Get('platform/branches')
  @RequirePermissions('users:read', 'platform:admin')
  @PermissionsMode('any')
  branches(@CurrentUser() user: RequestUser) {
    return this.platform.listBranches(user.tenantId);
  }

  @Post('platform/branches')
  @RequirePermissions('platform:admin')
  createBranch(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      name: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      bayCount?: number;
    },
  ) {
    return this.platform.createBranch(user.tenantId, body);
  }

  @Patch('platform/branches/:id')
  @RequirePermissions('platform:admin')
  updateBranch(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      code?: string;
      address?: string;
      city?: string;
      phone?: string;
      bayCount?: number;
      isActive?: boolean;
    },
  ) {
    return this.platform.updateBranch(user.tenantId, id, body);
  }

  @Get('platform/plans')
  @RequirePermissions('platform:admin')
  plans() {
    return this.platform.listPlans();
  }

  @Post('platform/plans')
  @RequirePermissions('platform:admin')
  upsertPlan(@Body() body: Parameters<PlatformService['upsertPlan']>[0]) {
    return this.platform.upsertPlan(body);
  }

  @Get('platform/settings')
  @RequirePermissions('settings:security')
  settings(@CurrentUser() user: RequestUser) {
    return this.platform.getSettings(user.tenantId);
  }

  @Patch('platform/settings')
  @RequirePermissions('settings:security')
  updateSettings(
    @CurrentUser() user: RequestUser,
    @Body() body: Record<string, unknown>,
  ) {
    return this.platform.updateSettings(user.tenantId, body);
  }

  @Get('platform/feature-flags')
  @RequirePermissions('platform:admin')
  flags(@CurrentUser() user: RequestUser) {
    return this.platform.listFlags(user.tenantId);
  }

  @Post('platform/feature-flags')
  @RequirePermissions('platform:admin')
  upsertFlag(
    @CurrentUser() user: RequestUser,
    @Body() body: { key: string; enabled: boolean; note?: string },
  ) {
    return this.platform.upsertFlag({ ...body, tenantId: user.tenantId });
  }

  @Post('platform/bootstrap')
  @RequirePermissions('platform:admin')
  bootstrap(@CurrentUser() user: RequestUser) {
    return this.platform.ensureDefaults(user.tenantId, user.branchId);
  }

  // Catalog
  @Get('catalog/labor')
  @RequirePermissions('catalog:manage')
  @PermissionsMode('any')
  labor(@CurrentUser() user: RequestUser) {
    return this.platform.listLabor(user.branchId);
  }

  @Post('catalog/labor')
  @RequirePermissions('catalog:manage')
  createLabor(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      code: string;
      name: string;
      category?: string;
      durationMin?: number;
      laborRate: number;
      taxRate?: number;
    },
  ) {
    return this.platform.createLabor(user.branchId, body);
  }

  @Get('catalog/inspection-templates')
  @RequirePermissions('catalog:manage')
  templates(@CurrentUser() user: RequestUser) {
    return this.platform.listInspectionTemplates(user.branchId);
  }

  @Post('catalog/inspection-templates')
  @RequirePermissions('catalog:manage')
  createTemplate(
    @CurrentUser() user: RequestUser,
    @Body() body: { name: string; description?: string; areas: string[] },
  ) {
    return this.platform.createInspectionTemplate(user.branchId, body);
  }

  // Stock ops
  @Get('inventory/movements')
  @RequirePermissions('parts:read')
  movements(@CurrentUser() user: RequestUser) {
    return this.platform.listStockMovements(user.branchId);
  }

  @Post('inventory/movements')
  @RequirePermissions('parts:write')
  createMovement(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      sparePartId: string;
      type: string;
      qty: number;
      fromLocation?: string;
      toLocation?: string;
      reference?: string;
      notes?: string;
    },
  ) {
    return this.platform.createStockMovement(user.branchId, {
      ...body,
      createdBy: user.name,
    });
  }

  @Get('inventory/cycle-counts')
  @RequirePermissions('parts:read')
  cycleCounts(@CurrentUser() user: RequestUser) {
    return this.platform.listCycleCounts(user.branchId);
  }

  @Post('inventory/cycle-counts')
  @RequirePermissions('parts:write')
  createCycleCount(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      sparePartId: string;
      countedQty: number;
      notes?: string;
      applyAdjustment?: boolean;
    },
  ) {
    return this.platform.createCycleCount(user.branchId, {
      ...body,
      countedBy: user.name,
    });
  }

  // Approvals
  @Get('approvals')
  @RequirePermissions('platform:admin')
  @PermissionsMode('any')
  approvals(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: string,
  ) {
    return this.platform.listApprovals(user.tenantId, status);
  }

  @Post('approvals')
  @RequirePermissions('platform:admin')
  createApproval(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      type: string;
      entityType: string;
      entityId: string;
      title: string;
      amount?: number;
    },
  ) {
    return this.platform.createApproval({
      ...body,
      tenantId: user.tenantId,
      branchId: user.branchId,
      requestedBy: user.name,
    });
  }

  @Patch('approvals/:id')
  @RequirePermissions('platform:admin')
  decideApproval(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() body: { decision: 'approved' | 'rejected'; note?: string },
  ) {
    return this.platform.decideApproval(
      id,
      body.decision,
      user.name,
      body.note,
    );
  }

  // Accounting config
  @Get('accounting/chart-of-accounts')
  @RequirePermissions('accounting:read')
  accounts(@CurrentUser() user: RequestUser) {
    return this.platform.listAccounts(user.tenantId);
  }

  @Post('accounting/chart-of-accounts')
  @RequirePermissions('accounting:write')
  createAccount(
    @CurrentUser() user: RequestUser,
    @Body() body: { code: string; name: string; type: string },
  ) {
    return this.platform.createAccount(user.tenantId, body);
  }

  @Get('accounting/credit-notes')
  @RequirePermissions('accounting:read')
  creditNotes(@CurrentUser() user: RequestUser) {
    return this.platform.listCreditNotes(user.branchId);
  }

  @Post('accounting/credit-notes')
  @RequirePermissions('accounting:write')
  createCreditNote(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      invoiceId?: string;
      customerId: string;
      amount: number;
      reason?: string;
    },
  ) {
    return this.platform.createCreditNote(user.branchId, body);
  }

  @Get('accounting/exchange-rates')
  @RequirePermissions('accounting:read')
  rates(@CurrentUser() user: RequestUser) {
    return this.platform.listRates(user.tenantId);
  }

  @Post('accounting/exchange-rates')
  @RequirePermissions('accounting:write')
  createRate(
    @CurrentUser() user: RequestUser,
    @Body() body: { fromCurrency: string; toCurrency: string; rate: number },
  ) {
    return this.platform.createRate(user.tenantId, body);
  }

  // HR commissions
  @Get('hr/commissions')
  @RequirePermissions('hr:read')
  commissions(@CurrentUser() user: RequestUser) {
    return this.platform.listCommissions(user.branchId);
  }

  @Post('hr/commissions')
  @RequirePermissions('hr:write')
  createCommission(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      name: string;
      roleTarget?: string;
      percent?: number;
      flatAmount?: number;
    },
  ) {
    return this.platform.createCommission(user.branchId, body);
  }

  // CRM extras
  @Get('crm/consents')
  @RequirePermissions('crm:read')
  consents(@Query('customerId') customerId?: string) {
    return this.platform.listConsents(customerId);
  }

  @Post('crm/consents')
  @RequirePermissions('crm:write')
  upsertConsent(
    @Body()
    body: {
      customerId: string;
      channel: string;
      optedIn: boolean;
      source?: string;
    },
  ) {
    return this.platform.upsertConsent(body);
  }

  @Get('crm/nps')
  @RequirePermissions('crm:read')
  nps(@CurrentUser() user: RequestUser) {
    return this.platform.listNps(user.branchId);
  }

  @Post('crm/nps')
  @RequirePermissions('crm:write')
  createNps(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      score: number;
      comment?: string;
      customerId?: string;
      repairOrderId?: string;
    },
  ) {
    return this.platform.createNps(user.branchId, body);
  }

  @Get('crm/reminders')
  @RequirePermissions('crm:read')
  reminders(@CurrentUser() user: RequestUser) {
    return this.platform.listReminders(user.branchId);
  }

  @Post('crm/reminders')
  @RequirePermissions('crm:write')
  createReminder(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      customerId: string;
      vehicleId?: string;
      dueAt: string;
      channel?: string;
      message?: string;
    },
  ) {
    return this.platform.createReminder(user.branchId, body);
  }

  @Get('crm/loyalty')
  @RequirePermissions('crm:read')
  loyalty(@CurrentUser() user: RequestUser) {
    return this.platform.getLoyalty(user.tenantId);
  }

  @Patch('crm/loyalty')
  @RequirePermissions('crm:write')
  updateLoyalty(
    @CurrentUser() user: RequestUser,
    @Body() body: { name?: string; pointsPerSar?: number; isActive?: boolean },
  ) {
    return this.platform.updateLoyalty(user.tenantId, body);
  }

  // Integrations
  @Get('integrations')
  @RequirePermissions('integrations:manage')
  integrations(@CurrentUser() user: RequestUser) {
    return this.platform.listIntegrations(user.tenantId);
  }

  @Post('integrations')
  @RequirePermissions('integrations:manage')
  upsertIntegration(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      provider: string;
      category: string;
      enabled?: boolean;
      sandboxMode?: boolean;
      credentials?: object;
      healthStatus?: string;
    },
  ) {
    return this.platform.upsertIntegration(user.tenantId, body);
  }

  @Get('webhooks')
  @RequirePermissions('integrations:manage')
  webhooks(@CurrentUser() user: RequestUser) {
    return this.platform.listWebhooks(user.tenantId);
  }

  @Post('webhooks')
  @RequirePermissions('integrations:manage')
  createWebhook(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      url: string;
      events: string[];
      secret?: string;
      integrationId?: string;
    },
  ) {
    return this.platform.createWebhook(user.tenantId, body);
  }

  // Notifications
  @Get('notifications/templates')
  @RequirePermissions('notifications:manage')
  templatesNotif(@CurrentUser() user: RequestUser) {
    return this.platform.listTemplates(user.tenantId);
  }

  @Post('notifications/templates')
  @RequirePermissions('notifications:manage')
  upsertTemplate(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      key: string;
      channel: string;
      subject?: string;
      body: string;
      isActive?: boolean;
    },
  ) {
    return this.platform.upsertTemplate(user.tenantId, body);
  }

  @Get('notifications/alert-rules')
  @RequirePermissions('notifications:manage')
  alertRules(@CurrentUser() user: RequestUser) {
    return this.platform.listAlertRules(user.tenantId);
  }

  @Post('notifications/alert-rules')
  @RequirePermissions('notifications:manage')
  createAlertRule(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      name: string;
      eventType: string;
      threshold?: number;
      channels?: string[];
      branchId?: string;
    },
  ) {
    return this.platform.createAlertRule(user.tenantId, body);
  }

  @Get('notifications/logs')
  @RequirePermissions('notifications:manage')
  notifLogs(@CurrentUser() user: RequestUser) {
    return this.platform.listNotificationLogs(user.tenantId);
  }

  @Post('notifications/broadcast')
  @RequirePermissions('notifications:manage')
  broadcast(
    @CurrentUser() user: RequestUser,
    @Body()
    body: { channel: string; recipient: string; subject?: string; body: string },
  ) {
    return this.platform.broadcast(user.tenantId, body);
  }

  // Localization
  @Get('localization/translations')
  @RequirePermissions('platform:admin')
  translations(
    @CurrentUser() user: RequestUser,
    @Query('locale') locale?: string,
  ) {
    return this.platform.listTranslations(user.tenantId, locale);
  }

  @Post('localization/translations')
  @RequirePermissions('platform:admin')
  upsertTranslation(
    @CurrentUser() user: RequestUser,
    @Body() body: { locale: string; key: string; value: string },
  ) {
    return this.platform.upsertTranslation(user.tenantId, body);
  }

  // Saved report views
  @Get('reports/saved-views')
  @RequirePermissions('dashboard:view')
  savedViews(@CurrentUser() user: RequestUser) {
    return this.platform.listSavedViews(user.tenantId, user.id);
  }

  @Post('reports/saved-views')
  @RequirePermissions('dashboard:view')
  createSavedView(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      name: string;
      reportType: string;
      filters?: object;
      scheduleCron?: string;
      emailTo?: string;
    },
  ) {
    return this.platform.createSavedView({
      ...body,
      tenantId: user.tenantId,
      branchId: user.branchId,
      userId: user.id,
    });
  }

  // Privacy
  @Get('privacy/requests')
  @RequirePermissions('privacy:manage')
  privacy(@CurrentUser() user: RequestUser) {
    return this.platform.listPrivacy(user.tenantId);
  }

  @Post('privacy/requests')
  @RequirePermissions('privacy:manage')
  createPrivacy(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      type: string;
      subjectName: string;
      subjectEmail?: string;
      subjectMobile?: string;
      notes?: string;
    },
  ) {
    return this.platform.createPrivacy(user.tenantId, {
      ...body,
      branchId: user.branchId,
    });
  }

  @Patch('privacy/requests/:id')
  @RequirePermissions('privacy:manage')
  completePrivacy(
    @Param('id') id: string,
    @Body() body: { status: 'completed' | 'rejected' },
  ) {
    return this.platform.completePrivacy(id, body.status);
  }

  // Sessions / API keys / impersonation
  @Get('security/sessions')
  @RequirePermissions('settings:security')
  sessions() {
    return this.platform.listSessions();
  }

  @Post('security/sessions/:id/revoke')
  @RequirePermissions('settings:security')
  revokeSession(@Param('id') id: string) {
    return this.platform.revokeSession(id);
  }

  @Get('security/api-keys')
  @RequirePermissions('integrations:manage')
  apiKeys(@CurrentUser() user: RequestUser) {
    return this.platform.listApiKeys(user.tenantId);
  }

  @Post('security/api-keys')
  @RequirePermissions('integrations:manage')
  createApiKey(
    @CurrentUser() user: RequestUser,
    @Body() body: { name: string; scopes?: string[] },
  ) {
    return this.platform.createApiKey(user.tenantId, body);
  }

  @Post('security/api-keys/:id/revoke')
  @RequirePermissions('integrations:manage')
  revokeApiKey(@Param('id') id: string) {
    return this.platform.revokeApiKey(id);
  }

  @Post('security/impersonate')
  @RequirePermissions('platform:admin')
  impersonate(
    @CurrentUser() user: RequestUser,
    @Body() body: { targetUserId: string; reason: string },
  ) {
    return this.platform.impersonate(user.id, body.targetUserId, body.reason);
  }

  // Sync / mobile
  @Get('sync/devices')
  @RequirePermissions('platform:admin')
  devices(@CurrentUser() user: RequestUser) {
    return this.platform.listDevices(user.tenantId);
  }

  @Post('sync/devices')
  @RequirePermissions('platform:admin')
  registerDevice(
    @CurrentUser() user: RequestUser,
    @Body()
    body: {
      deviceId: string;
      platform?: string;
      appVersion?: string;
      userId?: string;
    },
  ) {
    return this.platform.registerDevice(user.tenantId, {
      ...body,
      branchId: user.branchId,
    });
  }

  @Post('sync/devices/:id/revoke')
  @RequirePermissions('platform:admin')
  revokeDevice(@Param('id') id: string) {
    return this.platform.revokeDevice(id);
  }

  @Get('sync/conflicts')
  @RequirePermissions('platform:admin')
  conflicts(@CurrentUser() user: RequestUser) {
    return this.platform.listConflicts(user.tenantId);
  }

  @Patch('sync/conflicts/:id')
  @RequirePermissions('platform:admin')
  resolveConflict(
    @Param('id') id: string,
    @Body() body: { resolution: 'server_wins' | 'client_wins' | 'merged' },
  ) {
    return this.platform.resolveConflict(id, body.resolution);
  }

  // Ops
  @Get('ops/jobs')
  @RequirePermissions('platform:admin')
  jobs(@CurrentUser() user: RequestUser) {
    return this.platform.listJobs(user.tenantId);
  }

  @Get('ops/releases')
  @RequirePermissions('platform:admin')
  releases() {
    return this.platform.listReleases();
  }

  @Post('ops/releases')
  @RequirePermissions('platform:admin')
  createRelease(
    @Body()
    body: {
      platform: string;
      version: string;
      forceUpdate?: boolean;
      notes?: string;
      rolloutPct?: number;
    },
  ) {
    return this.platform.createRelease(body);
  }
}
