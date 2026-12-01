import { http, unwrap } from '@/shared/api/http'

export type PlatformOverview = {
  owners: number
  activeOwners: number
  suspendedOwners: number
  expiredOwners: number
  workshops: number
  activeWorkshops: number
  renewalsDue: number
  planMix: Array<{ code: string; name: string; owners: number; priceMonthly: number }>
  recentOwners: Array<{
    id: string
    name: string
    ownerName: string
    ownerEmail: string
    planCode: string
    status: string
    subscriptionState: string
    subscriptionEndsAt: string | null
    workshops: number
    users: number
    createdAt: string
  }>
}

export type OwnerRow = {
  id: string
  name: string
  companyName: string
  ownerName: string
  ownerEmail: string
  ownerPhone: string
  status: string
  planCode: string
  subscriptionState: string
  subscriptionStartedAt: string | null
  subscriptionEndsAt: string | null
  suspendedReason: string
  currency: string
  language: string
  timezone: string
  demoMode: boolean
  maxUsers: number
  maxVehicles: number
  maxLocations: number
  workshops: number
  users: number
  createdAt: string | null
  lastEvent?: {
    action: string
    planCode: string
    amount: number
    createdAt: string
    note: string
  } | null
}

export type PlatformWorkshopRow = {
  id: string
  tenantId: string
  name: string
  code: string
  address: string
  city: string
  phone: string
  bayCount: number
  isActive: boolean
  tenant?: {
    id: string
    name: string
    companyName: string
    planCode: string
    status: string
  }
  _count?: { users: number }
}

export type PlatformUserRow = {
  id: string
  email: string
  name: string
  role: string
  roleName?: string | null
  branchId: string
  branchName: string
  isActive: boolean
  twoFactorEnabled?: boolean
  createdAt: string
}

export type PlatformAuditRow = {
  id: string
  action: string
  entity: string
  entityId?: string | null
  createdAt: string
  user?: { id: string; email: string; name: string } | null
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  return unwrap(http.get<PlatformOverview>('/platform/overview'))
}

export async function listOwners(): Promise<OwnerRow[]> {
  return unwrap(http.get<OwnerRow[]>('/platform/owners'))
}

export async function getOwner(id: string): Promise<OwnerRow> {
  return unwrap(http.get<OwnerRow>(`/platform/owners/${id}`))
}

export async function createOwner(input: {
  companyName: string
  ownerName: string
  ownerEmail: string
  ownerPassword: string
  ownerPhone?: string
  planCode?: string
  currency?: string
  language?: string
  timezone?: string
  subscriptionEndsAt?: string
  notes?: string
}): Promise<OwnerRow> {
  return unwrap(http.post<OwnerRow>('/platform/owners', input))
}

export async function updateOwner(
  id: string,
  patch: Partial<{
    companyName: string
    ownerName: string
    ownerEmail: string
    ownerPhone: string
    status: string
    planCode: string
    subscriptionEndsAt: string | null
    subscriptionStartedAt: string | null
    suspendedReason: string
    maxUsers: number
    maxVehicles: number
    maxLocations: number
  }>,
): Promise<OwnerRow> {
  return unwrap(http.patch<OwnerRow>(`/platform/owners/${id}`, patch))
}

export async function changeSubscription(
  id: string,
  input: {
    action: 'renew' | 'upgrade' | 'downgrade' | 'suspend' | 'reactivate'
    planCode?: string
    endsAt?: string
    months?: number
    amount?: number
    note?: string
  },
): Promise<OwnerRow> {
  return unwrap(http.post<OwnerRow>(`/platform/owners/${id}/subscription`, input))
}

export async function listSubscriptionHistory(id: string) {
  return unwrap(http.get(`/platform/owners/${id}/subscriptions`))
}

export async function listAllWorkshops(tenantId?: string): Promise<PlatformWorkshopRow[]> {
  return unwrap(
    http.get<PlatformWorkshopRow[]>('/platform/workshops', {
      params: tenantId ? { tenantId } : {},
    }),
  )
}

export async function createWorkshop(input: {
  tenantId: string
  name: string
  code?: string
  address?: string
  city?: string
  phone?: string
  bayCount?: number
}): Promise<PlatformWorkshopRow> {
  return unwrap(http.post<PlatformWorkshopRow>('/platform/workshops', input))
}

export async function updateWorkshop(
  id: string,
  patch: Partial<{
    name: string
    code: string
    address: string
    city: string
    phone: string
    bayCount: number
    isActive: boolean
  }>,
): Promise<PlatformWorkshopRow> {
  return unwrap(http.patch<PlatformWorkshopRow>(`/platform/workshops/${id}`, patch))
}

export async function listPlatformUsers(): Promise<PlatformUserRow[]> {
  return unwrap(http.get<PlatformUserRow[]>('/platform/users'))
}

export async function createPlatformUser(input: {
  email: string
  name: string
  password: string
}): Promise<PlatformUserRow> {
  return unwrap(http.post<PlatformUserRow>('/platform/users', input))
}

export async function updatePlatformUser(
  id: string,
  patch: Partial<{ name: string; email: string; password: string; isActive: boolean }>,
): Promise<PlatformUserRow> {
  return unwrap(http.patch<PlatformUserRow>(`/platform/users/${id}`, patch))
}

export async function listPlatformAudit(limit = 100): Promise<PlatformAuditRow[]> {
  return unwrap(
    http.get<PlatformAuditRow[]>('/platform/audit', { params: { limit } }),
  )
}

export async function bootstrapPlatform() {
  return unwrap(http.post('/platform/bootstrap'))
}

export async function listTenants() {
  return unwrap(http.get('/platform/tenants'))
}

export async function createTenant(input: {
  name: string
  planCode?: string
  adminEmail: string
  adminName: string
  adminPassword: string
  currency?: string
  language?: string
  timezone?: string
}) {
  return unwrap(http.post('/platform/tenants', input))
}

export async function updateTenant(id: string, patch: Record<string, unknown>) {
  return unwrap(http.patch(`/platform/tenants/${id}`, patch))
}

export async function listBranches() {
  return unwrap(http.get('/platform/branches'))
}

export type BranchRow = {
  id: string
  name: string
  code: string
  address?: string
  city: string
  phone?: string
  bayCount: number
  isActive: boolean
}

export async function createBranch(input: {
  name: string
  code?: string
  address?: string
  city?: string
  phone?: string
  bayCount?: number
}) {
  return unwrap(http.post<BranchRow>('/platform/branches', input))
}

export async function updateBranch(
  id: string,
  patch: {
    name?: string
    code?: string
    address?: string
    city?: string
    phone?: string
    bayCount?: number
    isActive?: boolean
  },
) {
  return unwrap(http.patch<BranchRow>(`/platform/branches/${id}`, patch))
}

export async function listPlans() {
  return unwrap(http.get('/platform/plans'))
}

export async function upsertPlan(input: {
  code: string
  name: string
  description?: string
  priceMonthly?: number
  billingCycle?: string
  maxUsers?: number
  maxVehicles?: number
  maxLocations?: number
  storageGb?: number
  features?: string[]
  isActive?: boolean
}) {
  return unwrap(http.post('/platform/plans', input))
}

export async function getTenantSettings() {
  return unwrap(http.get('/platform/settings'))
}

export async function updateTenantSettings(patch: Record<string, unknown>) {
  return unwrap(http.patch('/platform/settings', patch))
}

export async function listFeatureFlags() {
  return unwrap(http.get('/platform/feature-flags'))
}

export async function upsertFeatureFlag(input: {
  key: string
  enabled: boolean
  note?: string
}) {
  return unwrap(http.post('/platform/feature-flags', input))
}

export async function listLaborCatalog() {
  return unwrap(http.get('/catalog/labor'))
}

export async function createLaborItem(input: {
  code: string
  name: string
  category?: string
  durationMin?: number
  laborRate: number
  taxRate?: number
}) {
  return unwrap(http.post('/catalog/labor', input))
}

export async function listInspectionTemplates() {
  return unwrap(http.get('/catalog/inspection-templates'))
}

export async function createInspectionTemplate(input: {
  name: string
  description?: string
  areas: string[]
}) {
  return unwrap(http.post('/catalog/inspection-templates', input))
}

export async function listStockMovements() {
  return unwrap(http.get('/inventory/movements'))
}

export async function createStockMovement(input: {
  sparePartId: string
  type: string
  qty: number
  fromLocation?: string
  toLocation?: string
  notes?: string
}) {
  return unwrap(http.post('/inventory/movements', input))
}

export async function listCycleCounts() {
  return unwrap(http.get('/inventory/cycle-counts'))
}

export async function createCycleCount(input: {
  sparePartId: string
  countedQty: number
  notes?: string
  applyAdjustment?: boolean
}) {
  return unwrap(http.post('/inventory/cycle-counts', input))
}

export async function listApprovals(status?: string) {
  return unwrap(http.get('/approvals', { params: status ? { status } : {} }))
}

export async function decideApproval(
  id: string,
  decision: 'approved' | 'rejected',
  note?: string,
) {
  return unwrap(http.patch(`/approvals/${id}`, { decision, note }))
}

export async function listChartAccounts() {
  return unwrap(http.get('/accounting/chart-of-accounts'))
}

export async function createChartAccount(input: {
  code: string
  name: string
  type: string
}) {
  return unwrap(http.post('/accounting/chart-of-accounts', input))
}

export async function listCreditNotes() {
  return unwrap(http.get('/accounting/credit-notes'))
}

export async function createCreditNote(input: {
  customerId: string
  amount: number
  reason?: string
  invoiceId?: string
}) {
  return unwrap(http.post('/accounting/credit-notes', input))
}

export async function listExchangeRates() {
  return unwrap(http.get('/accounting/exchange-rates'))
}

export async function createExchangeRate(input: {
  fromCurrency: string
  toCurrency: string
  rate: number
}) {
  return unwrap(http.post('/accounting/exchange-rates', input))
}

export async function listCommissions() {
  return unwrap(http.get('/hr/commissions'))
}

export async function createCommission(input: {
  name: string
  roleTarget?: string
  percent?: number
  flatAmount?: number
}) {
  return unwrap(http.post('/hr/commissions', input))
}

export async function listConsents(customerId?: string) {
  return unwrap(http.get('/crm/consents', { params: customerId ? { customerId } : {} }))
}

export async function upsertConsent(input: {
  customerId: string
  channel: string
  optedIn: boolean
}) {
  return unwrap(http.post('/crm/consents', input))
}

export async function listNps() {
  return unwrap(http.get('/crm/nps'))
}

export async function createNps(input: {
  score: number
  comment?: string
  customerId?: string
}) {
  return unwrap(http.post('/crm/nps', input))
}

export async function listReminders() {
  return unwrap(http.get('/crm/reminders'))
}

export async function createReminder(input: {
  customerId: string
  dueAt: string
  channel?: string
  message?: string
  vehicleId?: string
}) {
  return unwrap(http.post('/crm/reminders', input))
}

export async function getLoyalty() {
  return unwrap(http.get('/crm/loyalty'))
}

export async function updateLoyalty(patch: {
  name?: string
  pointsPerSar?: number
  isActive?: boolean
}) {
  return unwrap(http.patch('/crm/loyalty', patch))
}

export async function listIntegrations() {
  return unwrap(http.get('/integrations'))
}

export async function upsertIntegration(input: {
  provider: string
  category: string
  enabled?: boolean
  sandboxMode?: boolean
  credentials?: object
}) {
  return unwrap(http.post('/integrations', input))
}

export async function listWebhooks() {
  return unwrap(http.get('/webhooks'))
}

export async function createWebhook(input: {
  url: string
  events: string[]
  secret?: string
}) {
  return unwrap(http.post('/webhooks', input))
}

export async function listNotificationTemplates() {
  return unwrap(http.get('/notifications/templates'))
}

export async function upsertNotificationTemplate(input: {
  key: string
  channel: string
  subject?: string
  body: string
}) {
  return unwrap(http.post('/notifications/templates', input))
}

export async function listAlertRules() {
  return unwrap(http.get('/notifications/alert-rules'))
}

export async function createAlertRule(input: {
  name: string
  eventType: string
  threshold?: number
  channels?: string[]
}) {
  return unwrap(http.post('/notifications/alert-rules', input))
}

export async function listNotificationLogs() {
  return unwrap(http.get('/notifications/logs'))
}

export async function broadcastNotification(input: {
  channel: string
  recipient: string
  subject?: string
  body: string
}) {
  return unwrap(http.post('/notifications/broadcast', input))
}

export async function listTranslations(locale?: string) {
  return unwrap(
    http.get('/localization/translations', { params: locale ? { locale } : {} }),
  )
}

export async function upsertTranslation(input: {
  locale: string
  key: string
  value: string
}) {
  return unwrap(http.post('/localization/translations', input))
}

export async function listPrivacyRequests() {
  return unwrap(http.get('/privacy/requests'))
}

export async function createPrivacyRequest(input: {
  type: string
  subjectName: string
  subjectEmail?: string
  subjectMobile?: string
  notes?: string
}) {
  return unwrap(http.post('/privacy/requests', input))
}

export async function completePrivacyRequest(
  id: string,
  status: 'completed' | 'rejected',
) {
  return unwrap(http.patch(`/privacy/requests/${id}`, { status }))
}

export async function listSessions() {
  return unwrap(http.get('/security/sessions'))
}

export async function revokeSession(id: string) {
  return unwrap(http.post(`/security/sessions/${id}/revoke`))
}

export async function listApiKeys() {
  return unwrap(http.get('/security/api-keys'))
}

export async function createApiKey(input: { name: string; scopes?: string[] }) {
  return unwrap(http.post('/security/api-keys', input))
}

export async function revokeApiKey(id: string) {
  return unwrap(http.post(`/security/api-keys/${id}/revoke`))
}

export async function listDevices() {
  return unwrap(http.get('/sync/devices'))
}

export async function registerDevice(input: {
  deviceId: string
  platform?: string
  appVersion?: string
}) {
  return unwrap(http.post('/sync/devices', input))
}

export async function revokeDevice(id: string) {
  return unwrap(http.post(`/sync/devices/${id}/revoke`))
}

export async function listSyncConflicts() {
  return unwrap(http.get('/sync/conflicts'))
}

export async function resolveSyncConflict(
  id: string,
  resolution: 'server_wins' | 'client_wins' | 'merged',
) {
  return unwrap(http.patch(`/sync/conflicts/${id}`, { resolution }))
}

export async function listBackgroundJobs() {
  return unwrap(http.get('/ops/jobs'))
}

export async function listReleases() {
  return unwrap(http.get('/ops/releases'))
}

export async function createRelease(input: {
  platform: string
  version: string
  forceUpdate?: boolean
  notes?: string
}) {
  return unwrap(http.post('/ops/releases', input))
}

export async function getHealth() {
  return unwrap(http.get('/health'))
}

export async function listSavedReportViews() {
  return unwrap(http.get('/reports/saved-views'))
}

export async function createSavedReportView(input: {
  name: string
  reportType: string
  filters?: object
  scheduleCron?: string
  emailTo?: string
}) {
  return unwrap(http.post('/reports/saved-views', input))
}

export async function exportAuditLogs(format: 'pdf' | 'xlsx', params: Record<string, string>) {
  const response = await http.get('/audit-logs/export', {
    params: { format, ...params },
    responseType: 'blob',
  })
  const disposition = String(response.headers['content-disposition'] ?? '')
  const match = /filename="?([^"]+)"?/i.exec(disposition)
  const filename = match?.[1] ?? `audit.${format === 'pdf' ? 'pdf' : 'xlsx'}`
  const url = URL.createObjectURL(response.data)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
