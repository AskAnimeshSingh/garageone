import axios from 'axios'
import { ApiError, http, unwrap } from '@/shared/api/http'
import type {
  AccountingSummary,
  Campaign,
  Employee,
  Invoice,
  Lead,
  PurchaseOrder,
  SparePart,
  Supplier,
} from '@/shared/types/admin'

export type IssuePartResult = {
  id: string
  repairOrderId: string
  partNumber: string
  partName: string
  qty: number
  unitCost: number
  fromInventory: boolean
  createdAt: string
  lowStockWarning?: string
}

export async function issuePart(input: {
  repairOrderId: string
  sparePartId?: string
  partNumber: string
  partName: string
  qty: number
  unitCost: number
  fromInventory?: boolean
}) {
  return unwrap(http.post<IssuePartResult>('/parts/issue', input))
}

export async function createInvoiceFromRepairOrder(
  repairOrderId: string,
  opts?: { email?: boolean },
) {
  return unwrap(
    http.post<Invoice>(`/invoices/from-repair-order/${repairOrderId}`, {
      email: opts?.email !== false,
    }),
  )
}

export async function getInvoice(id: string) {
  return unwrap(http.get<Invoice>(`/invoices/${id}`))
}

export async function emailInvoice(id: string) {
  return unwrap(
    http.post<{
      ok: boolean
      to: string
      message: string
      messageId?: string
      invoice: Invoice
    }>(`/invoices/${id}/email`),
  )
}

export type OperationsReport = {
  jobStatusCounts: Record<string, number>
  wipAging: Array<{
    id: string
    roNumber: string
    status: string
    daysOpen: number
    createdAt: string
  }>
  advisorStats: Array<{
    creatorName: string
    repairOrders: number
    estimationsApproved: number
    estimationsDenied: number
  }>
  unpaidInvoices: { count: number; amount: number }
  lowStockParts: SparePart[]
  technicianLoad: Array<{
    id: string
    name: string
    specialty: string
    status: string
    currentRoId?: string
  }>
}

export type ReportFilterKey =
  | 'dateFrom'
  | 'dateTo'
  | 'status'
  | 'advisorName'
  | 'serviceType'
  | 'paymentType'
  | 'location'
  | 'department'
  | 'channel'
  | 'invoiceStatus'
  | 'customerStatus'
  | 'stage'

export type ReportDefinition = {
  type: string
  module: 'operations' | 'parts' | 'accounting' | 'hr' | 'crm'
  title: string
  description: string
  filters: ReportFilterKey[]
}

export type ReportFilters = Partial<Record<ReportFilterKey, string>>

export type ReportResult = {
  type: string
  module: string
  title: string
  generatedAt: string
  filtersApplied: Record<string, string>
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>
  rows: Array<Record<string, string | number | boolean | null | undefined>>
  summary: Array<{ label: string; value: string | number }>
}

export async function getOperationsReport() {
  return unwrap(http.get<OperationsReport>('/reports/operations'))
}

export async function getReportCatalog() {
  return unwrap(http.get<ReportDefinition[]>('/reports/catalog'))
}

export async function runReport(type: string, filters: ReportFilters = {}) {
  return unwrap(
    http.get<ReportResult>(`/reports/${type}`, {
      params: Object.fromEntries(
        Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''),
      ),
    }),
  )
}

export async function downloadReport(
  type: string,
  format: 'pdf' | 'xlsx',
  filters: ReportFilters = {},
) {
  try {
    const response = await http.get<Blob>(`/reports/${type}/export`, {
      params: {
        format,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''),
        ),
      },
      responseType: 'blob',
    })
    const disposition = String(response.headers['content-disposition'] ?? '')
    const match = /filename="?([^"]+)"?/i.exec(disposition)
    const filename =
      match?.[1] ?? `garageone-${type}.${format === 'pdf' ? 'pdf' : 'xlsx'}`
    const url = URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (e) {
    if (axios.isAxiosError(e) && e.response?.data instanceof Blob) {
      const text = await e.response.data.text()
      try {
        const parsed = JSON.parse(text) as { message?: string | string[] }
        const msg = Array.isArray(parsed.message)
          ? parsed.message.join(', ')
          : parsed.message
        throw new ApiError(msg || 'Export failed', e.response.status)
      } catch (inner) {
        if (inner instanceof ApiError) throw inner
        throw new ApiError(text || 'Export failed', e.response.status)
      }
    }
    throw e
  }
}

export type AuditLogEntry = {
  id: string
  userId?: string
  userName?: string
  userEmail?: string
  action: string
  entity: string
  entityId?: string
  meta?: Record<string, unknown>
  createdAt: string
}

export async function listAuditLogs(
  limit = 100,
  filters: {
    userId?: string
    action?: string
    entity?: string
    dateFrom?: string
    dateTo?: string
  } = {},
) {
  return unwrap(
    http.get<AuditLogEntry[]>('/audit-logs', {
      params: {
        limit,
        ...Object.fromEntries(
          Object.entries(filters).filter(([, v]) => v !== undefined && v !== ''),
        ),
      },
    }),
  )
}

export async function listParts() {
  return unwrap(http.get<SparePart[]>('/parts'))
}

export async function getPart(id: string) {
  return unwrap(http.get<SparePart>(`/parts/${id}`))
}

export async function createPart(input: Omit<SparePart, 'id' | 'createdAt' | 'updatedAt'>) {
  return unwrap(http.post<SparePart>('/parts', input))
}

export async function updatePart(id: string, patch: Partial<SparePart>) {
  return unwrap(http.patch<SparePart>(`/parts/${id}`, patch))
}

export async function deletePart(id: string) {
  return unwrap(http.delete<SparePart>(`/parts/${id}`))
}

export async function listSuppliers() {
  return unwrap(http.get<Supplier[]>('/suppliers'))
}

export async function getSupplier(id: string) {
  return unwrap(http.get<Supplier>(`/suppliers/${id}`))
}

export async function createSupplier(input: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>) {
  return unwrap(http.post<Supplier>('/suppliers', input))
}

export async function updateSupplier(
  id: string,
  patch: Partial<Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  return unwrap(http.patch<Supplier>(`/suppliers/${id}`, patch))
}

export async function deleteSupplier(id: string) {
  return unwrap(http.delete<Supplier>(`/suppliers/${id}`))
}

export async function listPurchaseOrders() {
  return unwrap(http.get<PurchaseOrder[]>('/purchase-orders'))
}

export async function createPurchaseOrder(input: {
  supplierId: string
  notes?: string
  expectedDate?: string
  taxAmount?: number
  currency?: string
  lines: Array<{ sparePartId: string; qtyOrdered: number; unitCost: number }>
}) {
  return unwrap(http.post<PurchaseOrder>('/purchase-orders', input))
}

export async function receivePurchaseOrder(id: string) {
  return unwrap(http.post<PurchaseOrder>(`/purchase-orders/${id}/receive`))
}

export async function deletePurchaseOrder(id: string) {
  return unwrap(http.delete<PurchaseOrder>(`/purchase-orders/${id}`))
}

export async function getAccountingSummary() {
  return unwrap(http.get<AccountingSummary>('/accounting/summary'))
}

export async function listInvoices() {
  return unwrap(http.get<Invoice[]>('/invoices'))
}

export async function createInvoice(input: {
  customerId: string
  repairOrderId?: string
  laborTotal?: number
  partsTotal?: number
  taxAmount?: number
  discountAmount?: number
  invoiceType?: string
  taxRate?: number
  dueDate?: string
  notes?: string
}) {
  return unwrap(http.post<Invoice>('/invoices', input))
}

export async function recordInvoicePayment(
  invoiceId: string,
  input: { amount: number; method: string; reference?: string },
) {
  return unwrap(http.post<Invoice>(`/invoices/${invoiceId}/payments`, input))
}

export async function listEmployees() {
  return unwrap(http.get<Employee[]>('/employees'))
}

export async function getEmployee(id: string) {
  return unwrap(http.get<Employee>(`/employees/${id}`))
}

export async function createEmployee(input: {
  name: string
  role: string
  department?: string
  employmentType?: string
  joiningDate: string
  phone?: string
  email?: string
  nationalId?: string
  visaExpiry?: string
  licenseExpiry?: string
  baseSalary?: number
  emergencyContact?: string
  skills?: string[]
  bankIban?: string
}) {
  return unwrap(http.post<Employee>('/employees', input))
}

export async function updateEmployee(
  id: string,
  patch: Partial<Employee> & { employmentType?: string; isActive?: boolean },
) {
  return unwrap(http.patch<Employee>(`/employees/${id}`, patch))
}

export async function deleteEmployee(id: string) {
  return unwrap(http.delete<Employee>(`/employees/${id}`))
}

export async function listAttendance() {
  return unwrap(http.get<import('@/shared/types/admin').AttendanceRecord[]>('/attendance'))
}

export async function createAttendance(input: {
  employeeId: string
  date: string
  clockIn?: string
  clockOut?: string
  overtimeHours?: number
  notes?: string
}) {
  return unwrap(http.post('/attendance', input))
}

export async function listLeaveRequests() {
  return unwrap(http.get<import('@/shared/types/admin').LeaveRequest[]>('/leave-requests'))
}

export async function createLeaveRequest(input: {
  employeeId: string
  type: string
  startDate: string
  endDate: string
  reason?: string
}) {
  return unwrap(http.post('/leave-requests', input))
}

export async function updateLeaveRequest(id: string, patch: { status?: string; reason?: string }) {
  return unwrap(http.patch(`/leave-requests/${id}`, patch))
}

export async function listLeads() {
  return unwrap(http.get<Lead[]>('/leads'))
}

export async function getLead(id: string) {
  return unwrap(http.get<Lead>(`/leads/${id}`))
}

export async function createLead(input: {
  name: string
  phone: string
  customerId?: string
  source?: string
  stage?: string
  notes?: string
  email?: string
  company?: string
  expectedValue?: number
  nextFollowUp?: string
  assignedTo?: string
}) {
  return unwrap(http.post<Lead>('/leads', input))
}

export async function updateLead(id: string, patch: Partial<Lead>) {
  return unwrap(http.patch<Lead>(`/leads/${id}`, patch))
}

export async function deleteLead(id: string) {
  return unwrap(http.delete<Lead>(`/leads/${id}`))
}

export async function listCampaigns() {
  return unwrap(http.get<Campaign[]>('/campaigns'))
}

export async function createCampaign(input: {
  name: string
  channel: string
  message: string
  audience?: string
  sentCount?: number
  scheduledAt?: string
  segmentFilter?: string
  offerCode?: string
}) {
  return unwrap(http.post<Campaign>('/campaigns', input))
}

export async function updateCampaign(
  id: string,
  patch: Partial<{
    name: string
    channel: string
    message: string
    audience: string
    sentCount: number
    scheduledAt: string
    segmentFilter: string
    offerCode: string
  }>,
) {
  return unwrap(http.patch<Campaign>(`/campaigns/${id}`, patch))
}

export async function deleteCampaign(id: string) {
  return unwrap(http.delete<{ deleted: boolean }>(`/campaigns/${id}`))
}

export async function setup2fa() {
  return unwrap(
    http.post<{ secret: string; otpauth: string; qrCodeDataUrl: string }>('/auth/2fa/setup'),
  )
}

export async function enable2fa(totp: string) {
  return unwrap(http.post<{ enabled: boolean }>('/auth/2fa/enable', { totp }))
}

export async function verify2fa(totp: string) {
  return unwrap(http.post<{ valid: boolean }>('/auth/2fa/verify', { totp }))
}

export type StaffUser = {
  id: string
  email: string
  name: string
  role: import('@/shared/types').UserRole
  roleId: string | null
  roleName: string | null
  roleIds?: string[]
  roleNames?: string[]
  assignedRoleKeys?: string[]
  branchId: string
  branchName: string
  tenantId: string
  tenantName: string
  twoFactorEnabled: boolean
  isActive: boolean
  permissions: string[]
  isProtected?: boolean
}

export type RoleDefinition = {
  id: string
  tenantId: string
  name: string
  description: string
  key: string | null
  permissions: string[]
  isSystem: boolean
  isActive: boolean
  userCount: number
  createdAt: string
  updatedAt: string
}

export async function listStaffUsers() {
  return unwrap(http.get<StaffUser[]>('/users'))
}

export async function createStaffUser(input: {
  email: string
  password: string
  name: string
  role?: string
  roleId?: string
  roleIds?: string[]
  branchId?: string
  isActive?: boolean
}) {
  return unwrap(http.post<StaffUser>('/users', input))
}

export async function updateStaffUser(
  id: string,
  patch: {
    name?: string
    email?: string
    role?: string
    roleId?: string
    roleIds?: string[]
    branchId?: string
    isActive?: boolean
    password?: string
  },
) {
  return unwrap(http.patch<StaffUser>(`/users/${id}`, patch))
}

export async function deleteStaffUser(id: string) {
  return unwrap(http.delete<{ deleted: boolean }>(`/users/${id}`))
}

export async function listRoles() {
  return unwrap(http.get<RoleDefinition[]>('/roles'))
}

export async function createRole(input: {
  name: string
  description?: string
  permissions: string[]
}) {
  return unwrap(http.post<RoleDefinition>('/roles', input))
}

export async function updateRole(
  id: string,
  patch: {
    name?: string
    description?: string
    permissions?: string[]
    isActive?: boolean
  },
) {
  return unwrap(http.patch<RoleDefinition>(`/roles/${id}`, patch))
}

export async function duplicateRole(id: string) {
  return unwrap(http.post<RoleDefinition>(`/roles/${id}/duplicate`))
}

export async function deleteRole(id: string) {
  return unwrap(http.delete<{ deleted: boolean }>(`/roles/${id}`))
}
