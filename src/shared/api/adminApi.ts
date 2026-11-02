import { http, unwrap } from '@/shared/api/http'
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

export async function createInvoiceFromRepairOrder(repairOrderId: string) {
  return unwrap(http.post<Invoice>(`/invoices/from-repair-order/${repairOrderId}`))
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

export async function getOperationsReport() {
  return unwrap(http.get<OperationsReport>('/reports/operations'))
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

export async function listAuditLogs(limit = 100) {
  return unwrap(http.get<AuditLogEntry[]>('/audit-logs', { params: { limit } }))
}

export async function listParts() {
  return unwrap(http.get<SparePart[]>('/parts'))
}

export async function createPart(input: Omit<SparePart, 'id' | 'createdAt' | 'updatedAt'>) {
  return unwrap(http.post<SparePart>('/parts', input))
}

export async function updatePart(id: string, patch: Partial<SparePart>) {
  return unwrap(http.patch<SparePart>(`/parts/${id}`, patch))
}

export async function listSuppliers() {
  return unwrap(http.get<Supplier[]>('/suppliers'))
}

export async function createSupplier(input: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>) {
  return unwrap(http.post<Supplier>('/suppliers', input))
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
  branchId: string
  branchName: string
  tenantId: string
  tenantName: string
  twoFactorEnabled: boolean
  isActive: boolean
  permissions: string[]
  isProtected?: boolean
}

export async function listStaffUsers() {
  return unwrap(http.get<StaffUser[]>('/users'))
}

export async function createStaffUser(input: {
  email: string
  password: string
  name: string
  role: string
  isActive?: boolean
}) {
  return unwrap(http.post<StaffUser>('/users', input))
}

export async function updateStaffUser(
  id: string,
  patch: { name?: string; role?: string; isActive?: boolean; password?: string },
) {
  return unwrap(http.patch<StaffUser>(`/users/${id}`, patch))
}
