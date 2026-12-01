export type UserRole =
  | 'platform_admin'
  | 'super_admin'
  | 'garage_owner'
  | 'service_advisor'
  | 'controller'
  | 'receptionist'
  | 'crm_executive'
  | 'parts_manager'
  | 'parts_advisor'
  | 'parts_counter'
  | 'accountant'
  | 'hr_admin'
  | 'technician'
  | 'qc_tester'
  | 'custom'

export type CustomerType = 'individual' | 'corporate' | 'fleet'
export type CustomerStatus = 'active' | 'inactive' | 'blacklisted'

export type PaymentType =
  | 'cash'
  | 'credit'
  | 'internal'
  | 'service_contract'
  | 'workshop'
  | 'back_job'

export type JobCardStatus =
  | 'not_started'
  | 'ongoing'
  | 'waiting_for_parts'
  | 'waiting_for_approval'
  | 'ready_for_delivery'
  | 'delivered'

export type EstimationStatus = 'draft' | 'sent' | 'approved' | 'denied'

export type InspectionLevel = 'required_replace' | 'replace_next_time' | 'good_condition'

export type BookingStatus = 'scheduled' | 'confirmed' | 'converted' | 'cancelled' | 'no_show'

export interface AuthWorkshop {
  id: string
  name: string
  code: string
  city: string
}

export type AppPortal = 'platform' | 'workshop'
export type SubscriptionState = 'active' | 'trial' | 'suspended' | 'expired' | 'inactive'

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  roleId?: string | null
  roleName?: string | null
  branchId: string
  branchName: string
  tenantId: string
  tenantName: string
  twoFactorEnabled?: boolean
  /** Returned by API login/me; falls back to role matrix on client if missing */
  permissions?: import('@/shared/rbac/permissions').Permission[]
  roleIds?: string[]
  assignedRoleKeys?: string[]
  /** Garage Owner / Super Admin: monitor all workshops or one */
  canSwitchWorkshops?: boolean
  workshops?: AuthWorkshop[]
  /** Which product this login belongs to. */
  portal?: AppPortal
  isPlatformAdmin?: boolean
  tenantStatus?: string
  subscriptionState?: SubscriptionState
  subscriptionEndsAt?: string | null
  planCode?: string
  planFeatures?: string[]
}

export interface Customer {
  id: string
  customerNumber: string
  firstName: string
  secondName: string
  mobile: string
  whatsapp: string
  whatsappSameAsMobile: boolean
  email: string
  type: CustomerType
  status: CustomerStatus
  notes: string
  tags: string[]
  companyName?: string
  taxNumber?: string
  nationalId?: string
  alternatePhone?: string
  address?: string
  city?: string
  creditLimit?: number
  preferredLanguage?: string
  preferredContact?: string
  source?: string
  createdAt: string
}

export interface Vehicle {
  id: string
  customerId: string
  chassis: string
  plateNumber: string
  manufacturer: string
  model: string
  year: number
  registrationDate: string
  preferences: string[]
  mileageKm?: number
  color?: string
  fuelType?: string
  transmission?: string
  engineNumber?: string
  nextServiceDueKm?: number
  nextServiceDueDate?: string
  insuranceExpiry?: string
  vinNotes?: string
}

export interface Booking {
  id: string
  bookingNumber: string
  customerId: string
  vehicleId: string
  branchId?: string
  branchName?: string
  date: string
  time: string
  advisorId: string
  advisorName: string
  status: BookingStatus
  notes: string
  serviceType?: string
  priority?: string
  estimatedDurationMin?: number
  source?: string
  odometerKm?: number
  bayNumber?: string
  contactPhone?: string
  createdAt: string
}

export interface LaborLine {
  id: string
  description: string
  hours: number
  rate: number
  amount: number
  laborCode?: string
  serviceCategory?: string
}

export interface PartLine {
  id: string
  partNumber: string
  partName: string
  qty: number
  unitPrice: number
  amount: number
  warehouseLocation?: string
}

export interface RepairOrder {
  id: string
  roNumber: string
  customerId: string
  vehicleId: string
  bookingId?: string
  paymentType: PaymentType
  customerWaiting: boolean
  status: JobCardStatus
  percentComplete: number
  creatorId: string
  creatorName: string
  advisorId: string
  advisorName: string
  laborLines: LaborLine[]
  partLines: PartLine[]
  discountPercent: number
  complaints: string
  technicianIds: string[]
  serviceType?: string
  priority?: string
  bayNumber?: string
  odometerIn?: number
  odometerOut?: number
  fuelLevel?: string
  promisedDeliveryAt?: string
  internalNotes?: string
  checkInNotes?: string
  isWarranty?: boolean
  isBackJob?: boolean
  serviceReminderMonths?: number
  gatePassIssuedAt?: string
  gatePassIssuedBy?: string
  createdAt: string
  updatedAt: string
}

export interface Estimation {
  id: string
  estimationNumber: string
  customerId: string
  vehicleId: string
  laborLines: LaborLine[]
  partLines: PartLine[]
  discountPercent: number
  status: EstimationStatus
  creatorId: string
  creatorName: string
  createdAt: string
  sharedVia?: Array<'whatsapp' | 'email' | 'sms'>
  validUntil?: string
  taxPercent?: number
  internalNotes?: string
  customerNotes?: string
}

export interface InspectionItem {
  id: string
  area: string
  level: InspectionLevel
  comments: string
}

export interface InspectionReport {
  id: string
  inspectionNumber: string
  repairOrderId: string
  customerId: string
  vehicleId: string
  items: InspectionItem[]
  complaints: string
  mediaNotes: string
  signed: boolean
  odometerKm?: number
  fuelLevel?: string
  sharedVia?: string[]
  createdAt: string
  creatorName: string
}

export interface Technician {
  id: string
  name: string
  specialty: string
  status: 'working' | 'idle' | 'off'
  currentRoId?: string
  employeeId?: string
  level?: string
  phone?: string
  email?: string
  nationalId?: string
  idDocType?: string
  idDocNumber?: string
  idDocExpiry?: string
  idVerified?: boolean
  idVerifiedAt?: string
  licenseNumber?: string
  licenseType?: string
  licenseExpiry?: string
  licenseVerified?: boolean
  licenseVerifiedAt?: string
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
  docsVerifiedAt?: string
  docsNotes?: string
  notes?: string
  isActive?: boolean
  createdAt?: string
  updatedAt?: string
}

export const JOB_STATUS_LABELS: Record<JobCardStatus, string> = {
  not_started: 'Not Started',
  ongoing: 'Ongoing',
  waiting_for_parts: 'Waiting for Parts',
  waiting_for_approval: 'Waiting for Approval',
  ready_for_delivery: 'Ready for Delivery',
  delivered: 'Delivered',
}

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  cash: 'Cash',
  credit: 'Credit',
  internal: 'Internal',
  service_contract: 'Service Contract',
  workshop: 'Workshop',
  back_job: 'Back Job',
}

export const ROLE_LABELS: Record<UserRole, string> = {
  platform_admin: 'Platform Admin',
  super_admin: 'Workshop Owner',
  garage_owner: 'Workshop in-charge',
  service_advisor: 'Service Advisor',
  controller: 'Workshop Controller',
  receptionist: 'Receptionist',
  crm_executive: 'CRM & Marketing executive',
  parts_manager: 'Parts & Purchasing In-Charge',
  parts_advisor: 'Workshop Parts advisor',
  parts_counter: 'Parts Counter Sales Advisor',
  accountant: 'Accountant / Cashier',
  hr_admin: 'HR',
  technician: 'Technician',
  qc_tester: 'QC Tester',
  custom: 'Custom role',
}
