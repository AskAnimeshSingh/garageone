export interface SparePart {
  id: string
  name: string
  description: string
  partNumber: string
  purchasePrice: number
  profitPercent: number
  profitAmount: number
  sellingPrice: number
  supplierId?: string
  minReorderQty: number
  quantity: number
  location: string
  category?: string
  brand?: string
  barcode?: string
  unit?: string
  taxRate?: number
  binLocation?: string
  serialTracked?: boolean
  batchTracked?: boolean
  maxStock?: number
  createdAt: string
  updatedAt: string
}

export interface Supplier {
  id: string
  name: string
  type: string
  creditLimit: number
  pendingAmount: number
  phone: string
  email: string
  contactPerson?: string
  address?: string
  taxNumber?: string
  paymentTermsDays?: number
  notes?: string
  createdAt?: string
  updatedAt?: string
}

export interface PurchaseOrderLine {
  id: string
  sparePartId: string
  partNumber: string
  partName: string
  qtyOrdered: number
  qtyReceived: number
  unitCost: number
  amount: number
}

export interface PurchaseOrder {
  id: string
  poNumber: string
  supplierId: string
  supplierName: string
  status: string
  notes: string
  totalAmount: number
  expectedDate?: string
  taxAmount?: number
  currency?: string
  lines: PurchaseOrderLine[]
  createdAt: string
  updatedAt: string
}

export interface InvoicePayment {
  id: string
  amount: number
  method: string
  reference: string
  receivedAt: string
}

export interface InvoiceLine {
  kind: 'labor' | 'part'
  description: string
  qty: number
  unitPrice: number
  amount: number
}

export interface Invoice {
  id: string
  invoiceNumber: string
  customerId: string
  customerName?: string
  customerEmail?: string
  customerMobile?: string
  customerNumber?: string
  repairOrderId?: string
  roNumber?: string
  vehicleLabel?: string
  plateNumber?: string
  status: string
  laborTotal: number
  partsTotal: number
  taxAmount: number
  discountAmount: number
  totalAmount: number
  paidAmount: number
  balanceDue?: number
  payments: InvoicePayment[]
  lines?: InvoiceLine[]
  invoiceType?: string
  taxRate?: number
  dueDate?: string
  notes?: string
  emailedAt?: string
  emailTo?: string
  emailStatus?: string
  emailError?: string
  createdAt: string
  updatedAt: string
}

export interface AccountingSummary {
  revenue: number
  collected: number
  outstanding: number
  ledgerDebits: number
  ledgerCredits: number
  invoiceCount: number
  emailedCount?: number
}

export interface Employee {
  id: string
  employeeNumber: string
  name: string
  role: string
  department: string
  employmentType: string
  joiningDate: string
  phone: string
  email: string
  isActive: boolean
  nationalId?: string
  visaExpiry?: string
  licenseExpiry?: string
  baseSalary?: number
  emergencyContact?: string
  skills?: string[]
  bankIban?: string
  createdAt: string
}

export interface AttendanceRecord {
  id: string
  employeeId: string
  employeeName: string
  date: string
  clockIn: string | null
  clockOut: string | null
  overtimeHours: number
  notes: string
}

export interface LeaveRequest {
  id: string
  employeeId: string
  employeeName: string
  type: string
  startDate: string
  endDate: string
  status: string
  reason: string
  createdAt: string
}

export interface Lead {
  id: string
  branchId?: string | null
  customerId?: string | null
  name: string
  phone: string
  source: string
  stage: string
  notes: string
  email?: string
  company?: string
  expectedValue?: number
  nextFollowUp?: string
  assignedTo?: string
  createdAt?: string
  updatedAt?: string
}

export interface Campaign {
  id: string
  name: string
  channel: string
  message: string
  audience: string
  sentCount: number
  scheduledAt?: string
  segmentFilter?: string
  offerCode?: string
  createdAt: string
}
