import { http, unwrap } from '@/shared/api/http'
import type {
  AuthUser,
  Booking,
  Customer,
  Estimation,
  InspectionReport,
  JobCardStatus,
  RepairOrder,
  Vehicle,
} from '@/shared/types'

export async function loginRequest(
  email: string,
  password: string,
  totp?: string,
): Promise<{ accessToken: string; user: AuthUser }> {
  return unwrap(
    http.post<{ accessToken: string; user: AuthUser }>('/auth/login', {
      email,
      password,
      ...(totp ? { totp } : {}),
    }),
  )
}

export async function fetchCurrentUser() {
  return unwrap(http.get<AuthUser>('/auth/me'))
}

export async function listCustomers(query = '') {
  return unwrap(http.get<Customer[]>('/customers', { params: query ? { q: query } : {} }))
}

export async function getCustomerById(id: string) {
  return unwrap(http.get<Customer>(`/customers/${id}`))
}

export async function createCustomer(input: Omit<Customer, 'id' | 'customerNumber' | 'createdAt'>) {
  return unwrap(http.post<Customer>('/customers', input))
}

export async function updateCustomer(id: string, patch: Partial<Customer>) {
  return unwrap(http.patch<Customer>(`/customers/${id}`, patch))
}

export async function deleteCustomer(id: string) {
  return unwrap(http.delete<Customer>(`/customers/${id}`))
}

export async function listVehicles(customerId?: string) {
  return unwrap(
    http.get<Vehicle[]>('/vehicles', {
      params: customerId ? { customerId } : {},
    }),
  )
}

export async function getVehicleById(id: string) {
  return unwrap(http.get<Vehicle>(`/vehicles/${id}`))
}

export async function createVehicle(input: Omit<Vehicle, 'id'>) {
  return unwrap(http.post<Vehicle>('/vehicles', input))
}

export async function updateVehicle(id: string, patch: Partial<Vehicle>) {
  return unwrap(http.patch<Vehicle>(`/vehicles/${id}`, patch))
}

export async function deleteVehicle(id: string) {
  return unwrap(http.delete<Vehicle>(`/vehicles/${id}`))
}

export async function listBookings() {
  return unwrap(http.get<Booking[]>('/bookings'))
}

export async function getBooking(id: string) {
  return unwrap(http.get<Booking>(`/bookings/${id}`))
}

export async function createBooking(
  input: Omit<Booking, 'id' | 'bookingNumber' | 'createdAt' | 'status'> & { status?: Booking['status'] },
) {
  return unwrap(http.post<Booking>('/bookings', input))
}

export async function updateBooking(
  id: string,
  input: Partial<
    Omit<Booking, 'id' | 'bookingNumber' | 'createdAt'> & { status?: Booking['status'] }
  >,
) {
  return unwrap(http.patch<Booking>(`/bookings/${id}`, input))
}

export async function deleteBooking(id: string) {
  return unwrap(http.delete<Booking>(`/bookings/${id}`))
}

export async function convertBookingToRo(
  bookingId: string,
  opts: {
    paymentType: RepairOrder['paymentType']
    customerWaiting: boolean
    creator?: AuthUser
  },
) {
  return unwrap(
    http.post<{ repairOrder: RepairOrder; wipWarnings: RepairOrder[] }>(
      `/bookings/${bookingId}/convert`,
      {
        paymentType: opts.paymentType,
        customerWaiting: opts.customerWaiting,
      },
    ),
  )
}

export async function listRepairOrders(query = '') {
  return unwrap(
    http.get<RepairOrder[]>('/repair-orders', { params: query ? { q: query } : {} }),
  )
}

export async function getRepairOrder(id: string) {
  return unwrap(
    http.get<{
      repairOrder: RepairOrder
      customer: Customer | null
      vehicle: Vehicle | null
      history: RepairOrder[]
      openWip: RepairOrder[]
      duplicateWarnings: string[]
      linkedInvoices: Array<{
        id: string
        invoiceNumber: string
        status: string
        paidAmount: number
        totalAmount: number
      }>
    }>(`/repair-orders/${id}`),
  )
}

export async function issueGatePass(repairOrderId: string, notes?: string) {
  return unwrap(
    http.post<{
      repairOrder: RepairOrder
      issuedAt: string
      issuedBy: string
    }>(`/repair-orders/${repairOrderId}/gate-pass`, notes ? { notes } : {}),
  )
}

export async function createRepairOrder(
  input: Omit<RepairOrder, 'id' | 'roNumber' | 'createdAt' | 'updatedAt' | 'percentComplete'>,
) {
  const body = {
    ...input,
    laborLines: input.laborLines?.map(
      ({ description, hours, rate, amount, laborCode, serviceCategory }) => ({
        description,
        hours,
        rate,
        amount,
        ...(laborCode ? { laborCode } : {}),
        ...(serviceCategory ? { serviceCategory } : {}),
      }),
    ),
    partLines: input.partLines?.map(
      ({ partNumber, partName, qty, unitPrice, amount, warehouseLocation }) => ({
        partNumber,
        partName,
        qty,
        unitPrice,
        amount,
        ...(warehouseLocation ? { warehouseLocation } : {}),
      }),
    ),
  }
  return unwrap(
    http.post<{ repairOrder: RepairOrder; wipWarnings: RepairOrder[] }>('/repair-orders', body),
  )
}

export async function updateRepairOrder(id: string, patch: Partial<RepairOrder>) {
  return unwrap(http.patch<RepairOrder>(`/repair-orders/${id}`, patch))
}

export async function deleteRepairOrder(id: string) {
  return unwrap(http.delete<RepairOrder>(`/repair-orders/${id}`))
}

export async function updateJobStatus(
  id: string,
  status: JobCardStatus,
  opts?: { percentComplete?: number; note?: string; odometerOut?: number },
) {
  return unwrap(
    http.patch<RepairOrder & { billing?: { created?: boolean; emailed?: boolean } }>(
      `/repair-orders/${id}/status`,
      {
        status,
        ...(opts?.percentComplete !== undefined
          ? { percentComplete: opts.percentComplete }
          : {}),
        ...(opts?.note ? { note: opts.note } : {}),
        ...(opts?.odometerOut !== undefined ? { odometerOut: opts.odometerOut } : {}),
      },
    ),
  )
}

export async function listEstimations() {
  return unwrap(http.get<Estimation[]>('/estimations'))
}

export async function getEstimation(id: string) {
  return unwrap(http.get<Estimation>(`/estimations/${id}`))
}

export async function createEstimation(
  input: Omit<Estimation, 'id' | 'estimationNumber' | 'createdAt'>,
) {
  const body = {
    ...input,
    laborLines: input.laborLines?.map(
      ({ description, hours, rate, amount, laborCode, serviceCategory }) => ({
        description,
        hours,
        rate,
        amount,
        ...(laborCode ? { laborCode } : {}),
        ...(serviceCategory ? { serviceCategory } : {}),
      }),
    ),
    partLines: input.partLines?.map(
      ({ partNumber, partName, qty, unitPrice, amount, warehouseLocation }) => ({
        partNumber,
        partName,
        qty,
        unitPrice,
        amount,
        ...(warehouseLocation ? { warehouseLocation } : {}),
      }),
    ),
  }
  return unwrap(http.post<Estimation>('/estimations', body))
}

export async function updateEstimation(
  id: string,
  input: Partial<Omit<Estimation, 'id' | 'estimationNumber' | 'createdAt'>>,
) {
  const body = {
    ...input,
    laborLines: input.laborLines?.map(
      ({ description, hours, rate, amount, laborCode, serviceCategory }) => ({
        description,
        hours,
        rate,
        amount,
        ...(laborCode ? { laborCode } : {}),
        ...(serviceCategory ? { serviceCategory } : {}),
      }),
    ),
    partLines: input.partLines?.map(
      ({ partNumber, partName, qty, unitPrice, amount, warehouseLocation }) => ({
        partNumber,
        partName,
        qty,
        unitPrice,
        amount,
        ...(warehouseLocation ? { warehouseLocation } : {}),
      }),
    ),
  }
  return unwrap(http.patch<Estimation>(`/estimations/${id}`, body))
}

export async function approveEstimation(id: string, _creator?: AuthUser) {
  return unwrap(
    http.post<{ estimation: Estimation; repairOrder: RepairOrder }>(
      `/estimations/${id}/approve`,
    ),
  )
}

export async function denyEstimation(id: string) {
  return unwrap(http.post<Estimation>(`/estimations/${id}/deny`))
}

export async function deleteEstimation(id: string) {
  return unwrap(http.delete<Estimation>(`/estimations/${id}`))
}

export async function listInspections() {
  return unwrap(http.get<InspectionReport[]>('/inspections'))
}

export async function getInspection(id: string) {
  return unwrap(http.get<InspectionReport>(`/inspections/${id}`))
}

export async function createInspection(
  input: Omit<InspectionReport, 'id' | 'inspectionNumber' | 'createdAt'>,
) {
  return unwrap(http.post<InspectionReport>('/inspections', input))
}

export async function updateInspection(
  id: string,
  input: Partial<Omit<InspectionReport, 'id' | 'inspectionNumber' | 'createdAt'>>,
) {
  return unwrap(http.patch<InspectionReport>(`/inspections/${id}`, input))
}

export async function deleteInspection(id: string) {
  return unwrap(http.delete<InspectionReport>(`/inspections/${id}`))
}

export type WorkshopBranchKpi = {
  branchId: string
  branchName: string
  code: string
  city: string
  activeCount: number
  waitingCustomers: number
  bookingsToday: number
  avgComplete: number
  openRos: number
  technicians: number
}

export async function getDashboardStats(range?: { from?: string; to?: string }) {
  return unwrap(
    http.get<{
      byStatus: Record<JobCardStatus, number>
      activeCount: number
      waitingCustomers: number
      bookingsToday: number
      avgComplete: number
      technicians: import('@/shared/types').Technician[]
      recentRos: RepairOrder[]
      scope?: { mode: 'single' | 'all'; branchId?: string; branchIds?: string[] }
      byBranch?: WorkshopBranchKpi[]
    }>('/dashboard/stats', {
      params: {
        ...(range?.from ? { from: range.from } : {}),
        ...(range?.to ? { to: range.to } : {}),
      },
    }),
  )
}

export async function listTechnicians(includeInactive = false) {
  return unwrap(
    http.get<import('@/shared/types').Technician[]>('/technicians', {
      params: includeInactive ? { includeInactive: true } : undefined,
    }),
  )
}

export async function getTechnician(id: string) {
  return unwrap(http.get<import('@/shared/types').Technician>(`/technicians/${id}`))
}

export type TechnicianInput = {
  name: string
  specialty: string
  status?: string
  employeeId?: string
  level?: string
  phone?: string
  email?: string
  nationalId?: string
  idDocType?: string
  idDocNumber?: string
  idDocExpiry?: string
  idVerified?: boolean
  licenseNumber?: string
  licenseType?: string
  licenseExpiry?: string
  licenseVerified?: boolean
  experienceYears?: number
  joiningDate?: string
  baseSalary?: number
  hourlyRate?: number
  overtimeRate?: number
  skills?: string[]
  certifications?: string
  emergencyContact?: string
  bayPreference?: string
  docsVerified?: boolean
  docsNotes?: string
  notes?: string
  isActive?: boolean
}

export async function createTechnician(input: TechnicianInput) {
  return unwrap(http.post<import('@/shared/types').Technician>('/technicians', input))
}

export async function updateTechnician(id: string, input: Partial<TechnicianInput>) {
  return unwrap(http.patch<import('@/shared/types').Technician>(`/technicians/${id}`, input))
}

export async function deactivateTechnician(id: string) {
  return unwrap(http.delete<import('@/shared/types').Technician>(`/technicians/${id}`))
}
