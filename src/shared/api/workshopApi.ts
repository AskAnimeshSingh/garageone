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

export async function listBookings() {
  return unwrap(http.get<Booking[]>('/bookings'))
}

export async function createBooking(
  input: Omit<Booking, 'id' | 'bookingNumber' | 'createdAt' | 'status'> & { status?: Booking['status'] },
) {
  return unwrap(http.post<Booking>('/bookings', input))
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

export async function updateJobStatus(id: string, status: JobCardStatus, percentComplete?: number) {
  return unwrap(
    http.patch<RepairOrder>(`/repair-orders/${id}/status`, {
      status,
      ...(percentComplete !== undefined ? { percentComplete } : {}),
    }),
  )
}

export async function listEstimations() {
  return unwrap(http.get<Estimation[]>('/estimations'))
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

export async function listInspections() {
  return unwrap(http.get<InspectionReport[]>('/inspections'))
}

export async function createInspection(
  input: Omit<InspectionReport, 'id' | 'inspectionNumber' | 'createdAt'>,
) {
  return unwrap(http.post<InspectionReport>('/inspections', input))
}

export async function getDashboardStats() {
  return unwrap(
    http.get<{
      byStatus: Record<JobCardStatus, number>
      activeCount: number
      waitingCustomers: number
      bookingsToday: number
      avgComplete: number
      technicians: import('@/shared/types').Technician[]
      recentRos: RepairOrder[]
    }>('/dashboard/stats'),
  )
}

export async function listTechnicians() {
  return unwrap(http.get<import('@/shared/types').Technician[]>('/technicians'))
}
