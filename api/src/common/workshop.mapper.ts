import type {
  Booking,
  Customer,
  Estimation,
  InspectionReport,
  LaborLine,
  PartLine,
  RepairOrder,
  SparePart,
  Technician,
  Vehicle,
} from '@prisma/client';
import { dateOnly, enumToApi, isoDate } from './enum.util';

type CustomerRow = Customer;
type VehicleRow = Vehicle;
type BookingRow = Booking;
type RoRow = RepairOrder & {
  laborLines?: LaborLine[];
  partLines?: PartLine[];
};
type EstRow = Estimation & {
  laborLines?: LaborLine[];
  partLines?: PartLine[];
};
type InspRow = InspectionReport & {
  items?: Array<{
    id: string;
    area: string;
    level: string;
    comments: string;
  }>;
};

export function mapCustomer(c: CustomerRow) {
  return {
    id: c.id,
    customerNumber: c.customerNumber,
    firstName: c.firstName,
    secondName: c.secondName,
    mobile: c.mobile,
    whatsapp: c.whatsapp,
    whatsappSameAsMobile: c.whatsappSameAsMobile,
    email: c.email,
    type: enumToApi(c.type),
    status: enumToApi(c.status),
    notes: c.notes,
    tags: c.tags,
    companyName: c.companyName,
    taxNumber: c.taxNumber,
    nationalId: c.nationalId,
    address: c.address,
    city: c.city,
    creditLimit: c.creditLimit,
    preferredLanguage: c.preferredLanguage,
    preferredContact: c.preferredContact,
    source: c.source,
    alternatePhone: c.alternatePhone,
    createdAt: isoDate(c.createdAt),
  };
}

export function mapVehicle(v: VehicleRow) {
  return {
    id: v.id,
    customerId: v.customerId,
    chassis: v.chassis,
    plateNumber: v.plateNumber,
    manufacturer: v.manufacturer,
    model: v.model,
    year: v.year,
    registrationDate: dateOnly(v.registrationDate),
    preferences: v.preferences,
    mileageKm: v.mileageKm ?? undefined,
    color: v.color,
    fuelType: v.fuelType,
    transmission: v.transmission,
    engineNumber: v.engineNumber,
    nextServiceDueKm: v.nextServiceDueKm ?? undefined,
    nextServiceDueDate: v.nextServiceDueDate
      ? isoDate(v.nextServiceDueDate)
      : undefined,
    insuranceExpiry: v.insuranceExpiry ? isoDate(v.insuranceExpiry) : undefined,
    vinNotes: v.vinNotes,
  };
}

export function mapLaborLine(l: LaborLine) {
  return {
    id: l.id,
    description: l.description,
    hours: l.hours,
    rate: l.rate,
    amount: l.amount,
    laborCode: l.laborCode,
    serviceCategory: l.serviceCategory,
  };
}

export function mapPartLine(p: PartLine) {
  return {
    id: p.id,
    partNumber: p.partNumber,
    partName: p.partName,
    qty: p.qty,
    unitPrice: p.unitPrice,
    amount: p.amount,
    warehouseLocation: p.warehouseLocation,
  };
}

export function mapRepairOrder(ro: RoRow) {
  return {
    id: ro.id,
    roNumber: ro.roNumber,
    customerId: ro.customerId,
    vehicleId: ro.vehicleId,
    bookingId: ro.bookingId ?? undefined,
    paymentType: enumToApi(ro.paymentType),
    customerWaiting: ro.customerWaiting,
    status: enumToApi(ro.status),
    percentComplete: ro.percentComplete,
    creatorId: ro.creatorId,
    creatorName: ro.creatorName,
    advisorId: ro.advisorId,
    advisorName: ro.advisorName,
    laborLines: (ro.laborLines ?? []).map(mapLaborLine),
    partLines: (ro.partLines ?? []).map(mapPartLine),
    discountPercent: ro.discountPercent,
    complaints: ro.complaints,
    technicianIds: ro.technicianIds,
    serviceType: ro.serviceType,
    priority: ro.priority,
    bayNumber: ro.bayNumber,
    odometerIn: ro.odometerIn ?? undefined,
    odometerOut: ro.odometerOut ?? undefined,
    fuelLevel: ro.fuelLevel,
    promisedDeliveryAt: ro.promisedDeliveryAt
      ? isoDate(ro.promisedDeliveryAt)
      : undefined,
    internalNotes: ro.internalNotes,
    checkInNotes: ro.checkInNotes,
    isWarranty: ro.isWarranty,
    isBackJob: ro.isBackJob,
    serviceReminderMonths: ro.serviceReminderMonths ?? undefined,
    gatePassIssuedAt: ro.gatePassIssuedAt
      ? isoDate(ro.gatePassIssuedAt)
      : undefined,
    gatePassIssuedBy: ro.gatePassIssuedBy ?? undefined,
    createdAt: isoDate(ro.createdAt),
    updatedAt: isoDate(ro.updatedAt),
  };
}

export function mapBooking(
  b: BookingRow & { branch?: { id: string; name: string } | null },
) {
  return {
    id: b.id,
    bookingNumber: b.bookingNumber,
    customerId: b.customerId,
    vehicleId: b.vehicleId,
    branchId: b.branchId,
    branchName: b.branch?.name,
    date: dateOnly(b.date),
    time: b.time,
    advisorId: b.advisorId,
    advisorName: b.advisorName,
    status: enumToApi(b.status),
    notes: b.notes,
    serviceType: b.serviceType,
    priority: b.priority,
    estimatedDurationMin: b.estimatedDurationMin,
    source: b.source,
    odometerKm: b.odometerKm ?? undefined,
    bayNumber: b.bayNumber,
    contactPhone: b.contactPhone,
    createdAt: isoDate(b.createdAt),
  };
}

export function mapEstimation(e: EstRow) {
  return {
    id: e.id,
    estimationNumber: e.estimationNumber,
    customerId: e.customerId,
    vehicleId: e.vehicleId,
    laborLines: (e.laborLines ?? []).map(mapLaborLine),
    partLines: (e.partLines ?? []).map(mapPartLine),
    discountPercent: e.discountPercent,
    status: enumToApi(e.status),
    creatorId: e.creatorId,
    creatorName: e.creatorName,
    createdAt: isoDate(e.createdAt),
    sharedVia: e.sharedVia as Array<'whatsapp' | 'email' | 'sms'>,
    validUntil: e.validUntil ? isoDate(e.validUntil) : undefined,
    taxPercent: e.taxPercent,
    internalNotes: e.internalNotes,
    customerNotes: e.customerNotes,
  };
}

export function mapInspection(i: InspRow) {
  return {
    id: i.id,
    inspectionNumber: i.inspectionNumber,
    repairOrderId: i.repairOrderId,
    customerId: i.customerId,
    vehicleId: i.vehicleId,
    items: (i.items ?? []).map((item) => ({
      id: item.id,
      area: item.area,
      level: enumToApi(item.level),
      comments: item.comments,
    })),
    complaints: i.complaints,
    mediaNotes: i.mediaNotes,
    signed: i.signed,
    odometerKm: i.odometerKm ?? undefined,
    fuelLevel: i.fuelLevel,
    sharedVia: i.sharedVia,
    createdAt: isoDate(i.createdAt),
    creatorName: i.creatorName,
  };
}

export function mapTechnician(t: Technician) {
  return {
    id: t.id,
    name: t.name,
    specialty: t.specialty,
    status: enumToApi(t.status),
    currentRoId: t.currentRoId ?? undefined,
    employeeId: t.employeeId ?? undefined,
    level: t.level,
    phone: t.phone,
    email: t.email,
    nationalId: t.nationalId,
    idDocType: t.idDocType,
    idDocNumber: t.idDocNumber,
    idDocExpiry: t.idDocExpiry ? isoDate(t.idDocExpiry) : undefined,
    idVerified: t.idVerified,
    idVerifiedAt: t.idVerifiedAt ? isoDate(t.idVerifiedAt) : undefined,
    licenseNumber: t.licenseNumber,
    licenseType: t.licenseType,
    licenseExpiry: t.licenseExpiry ? isoDate(t.licenseExpiry) : undefined,
    licenseVerified: t.licenseVerified,
    licenseVerifiedAt: t.licenseVerifiedAt
      ? isoDate(t.licenseVerifiedAt)
      : undefined,
    experienceYears: t.experienceYears,
    joiningDate: t.joiningDate ? isoDate(t.joiningDate) : undefined,
    baseSalary: t.baseSalary,
    hourlyRate: t.hourlyRate,
    overtimeRate: t.overtimeRate,
    skills: t.skills,
    certifications: t.certifications,
    emergencyContact: t.emergencyContact,
    bayPreference: t.bayPreference,
    docsVerified: t.docsVerified,
    docsVerifiedAt: t.docsVerifiedAt ? isoDate(t.docsVerifiedAt) : undefined,
    docsNotes: t.docsNotes,
    notes: t.notes,
    isActive: t.isActive,
    createdAt: isoDate(t.createdAt),
    updatedAt: isoDate(t.updatedAt),
  };
}

export function mapSparePart(p: SparePart) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    partNumber: p.partNumber,
    purchasePrice: p.purchasePrice,
    profitPercent: p.profitPercent,
    profitAmount: p.profitAmount,
    sellingPrice: p.sellingPrice,
    supplierId: p.supplierId ?? undefined,
    minReorderQty: p.minReorderQty,
    quantity: p.quantity,
    location: p.location,
    category: p.category,
    brand: p.brand,
    barcode: p.barcode,
    unit: p.unit,
    taxRate: p.taxRate,
    binLocation: p.binLocation,
    serialTracked: p.serialTracked,
    batchTracked: p.batchTracked,
    maxStock: p.maxStock ?? undefined,
    createdAt: isoDate(p.createdAt),
    updatedAt: isoDate(p.updatedAt),
  };
}
