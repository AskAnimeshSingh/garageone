import {
  BookingStatus,
  CustomerStatus,
  CustomerType,
  EmploymentType,
  EstimationStatus,
  InspectionLevel,
  JobCardStatus,
  PaymentType,
  PrismaClient,
  TechnicianStatus,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction([
    prisma.partsIssue.deleteMany(),
    prisma.partLine.deleteMany(),
    prisma.laborLine.deleteMany(),
    prisma.payment.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.ledgerEntry.deleteMany(),
    prisma.purchaseOrderLine.deleteMany(),
    prisma.purchaseOrder.deleteMany(),
    prisma.inspectionItem.deleteMany(),
    prisma.inspectionReport.deleteMany(),
    prisma.estimation.deleteMany(),
    prisma.repairOrder.deleteMany(),
    prisma.booking.deleteMany(),
    prisma.lead.deleteMany(),
    prisma.campaign.deleteMany(),
    prisma.attendance.deleteMany(),
    prisma.leaveRequest.deleteMany(),
    prisma.technician.deleteMany(),
    prisma.employee.deleteMany(),
    prisma.sparePart.deleteMany(),
    prisma.supplier.deleteMany(),
    prisma.vehicle.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.user.deleteMany(),
    prisma.branch.deleteMany(),
    prisma.tenant.deleteMany(),
  ]);

  const passwordHash = await bcrypt.hash('password', 10);

  const tenant = await prisma.tenant.create({
    data: { name: 'GarageOne Demo' },
  });

  const branch = await prisma.branch.create({
    data: { name: 'Main Workshop – Riyadh', tenantId: tenant.id },
  });

  await prisma.user.create({
    data: {
      email: 'superadmin@gmail.com',
      passwordHash,
      name: 'System Super Admin',
      role: UserRole.SUPER_ADMIN,
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  const owner = await prisma.user.create({
    data: {
      email: 'owner@garageone.com',
      passwordHash,
      name: 'Ahmed Al-Rashid',
      role: UserRole.GARAGE_OWNER,
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  const advisor = await prisma.user.create({
    data: {
      email: 'advisor@garageone.com',
      passwordHash,
      name: 'Sara Nasser',
      role: UserRole.SERVICE_ADVISOR,
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  await prisma.user.create({
    data: {
      email: 'controller@garageone.com',
      passwordHash,
      name: 'Omar Khalid',
      role: UserRole.CONTROLLER,
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  await prisma.user.create({
    data: {
      email: 'parts@garageone.com',
      passwordHash,
      name: 'Layla Parts',
      role: UserRole.PARTS_MANAGER,
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  const c1 = await prisma.customer.create({
    data: {
      branchId: branch.id,
      customerNumber: 'CUS-1001',
      firstName: 'Fahad',
      secondName: 'Al-Mutairi',
      mobile: '0501234567',
      whatsapp: '0501234567',
      email: 'fahad@example.com',
      type: CustomerType.INDIVIDUAL,
      status: CustomerStatus.ACTIVE,
      notes: 'Prefers morning appointments',
      tags: ['VIP', 'Repeat'],
      createdAt: new Date('2025-11-02T08:00:00.000Z'),
    },
  });

  const c2 = await prisma.customer.create({
    data: {
      branchId: branch.id,
      customerNumber: 'CUS-1002',
      firstName: 'Noura',
      secondName: 'Hassan',
      mobile: '0559876543',
      whatsapp: '0559876543',
      email: 'noura@fleetco.sa',
      type: CustomerType.FLEET,
      status: CustomerStatus.ACTIVE,
      notes: 'Fleet account – Net 30',
      tags: ['Fleet', 'Corporate'],
      createdAt: new Date('2025-12-10T10:30:00.000Z'),
    },
  });

  const c3 = await prisma.customer.create({
    data: {
      branchId: branch.id,
      customerNumber: 'CUS-1003',
      firstName: 'Yousef',
      secondName: 'Ibrahim',
      mobile: '0533332211',
      whatsapp: '0533332299',
      whatsappSameAsMobile: false,
      email: 'yousef@mail.com',
      type: CustomerType.INDIVIDUAL,
      status: CustomerStatus.ACTIVE,
      tags: ['New'],
      createdAt: new Date('2026-02-14T12:00:00.000Z'),
    },
  });

  const v1 = await prisma.vehicle.create({
    data: {
      branchId: branch.id,
      customerId: c1.id,
      chassis: 'JTDBR32E720123456',
      plateNumber: 'ABC 1234',
      manufacturer: 'Toyota',
      model: 'Camry',
      year: 2022,
      registrationDate: new Date('2022-03-15'),
      preferences: ['Do not wash', 'Contact before road test'],
      mileageKm: 48200,
    },
  });

  const v2 = await prisma.vehicle.create({
    data: {
      branchId: branch.id,
      customerId: c1.id,
      chassis: 'JTEBU5JR8K5123456',
      plateNumber: 'XYZ 7788',
      manufacturer: 'Toyota',
      model: 'Land Cruiser',
      year: 2021,
      registrationDate: new Date('2021-08-20'),
      mileageKm: 71500,
    },
  });

  const v3 = await prisma.vehicle.create({
    data: {
      branchId: branch.id,
      customerId: c2.id,
      chassis: '5NPE34AF4FH123456',
      plateNumber: 'FLT 001',
      manufacturer: 'Hyundai',
      model: 'Elantra',
      year: 2023,
      registrationDate: new Date('2023-01-10'),
      mileageKm: 22100,
    },
  });

  const v4 = await prisma.vehicle.create({
    data: {
      branchId: branch.id,
      customerId: c3.id,
      chassis: 'WBA8E9G50JNU12345',
      plateNumber: 'BMW 9090',
      manufacturer: 'BMW',
      model: '5 Series',
      year: 2020,
      registrationDate: new Date('2020-06-01'),
      preferences: ['Contact before road test'],
      mileageKm: 89300,
    },
  });

  const supplier = await prisma.supplier.create({
    data: {
      branchId: branch.id,
      name: 'Gulf Auto Parts',
      type: 'CREDIT',
      creditLimit: 50000,
      phone: '0112345678',
      email: 'orders@gulfparts.sa',
    },
  });

  await prisma.sparePart.createMany({
    data: [
      {
        branchId: branch.id,
        name: 'Oil Filter',
        partNumber: 'OF-TY-001',
        purchasePrice: 30,
        profitPercent: 50,
        sellingPrice: 45,
        supplierId: supplier.id,
        quantity: 24,
        minReorderQty: 5,
      },
      {
        branchId: branch.id,
        name: 'Engine Oil 5W-30 (5L)',
        partNumber: 'OIL-5W30',
        purchasePrice: 140,
        profitPercent: 28,
        sellingPrice: 180,
        supplierId: supplier.id,
        quantity: 18,
        minReorderQty: 4,
      },
      {
        branchId: branch.id,
        name: 'Brake Pads Front',
        partNumber: 'BP-HY-220',
        purchasePrice: 220,
        profitPercent: 45,
        sellingPrice: 320,
        supplierId: supplier.id,
        quantity: 6,
        minReorderQty: 4,
      },
      {
        branchId: branch.id,
        name: 'AGM Battery 70Ah',
        partNumber: 'BAT-AGM-70',
        purchasePrice: 480,
        profitPercent: 35,
        sellingPrice: 650,
        quantity: 3,
        minReorderQty: 2,
      },
    ],
  });

  const ro1 = await prisma.repairOrder.create({
    data: {
      branchId: branch.id,
      roNumber: 'RO-2026-0881',
      customerId: c1.id,
      vehicleId: v1.id,
      paymentType: PaymentType.CASH,
      customerWaiting: true,
      status: JobCardStatus.ONGOING,
      percentComplete: 45,
      creatorId: advisor.id,
      creatorName: advisor.name,
      advisorId: advisor.id,
      advisorName: advisor.name,
      discountPercent: 5,
      complaints: 'Engine oil due; slight brake squeal',
      technicianIds: [],
      createdAt: new Date('2026-10-30T07:15:00.000Z'),
      updatedAt: new Date('2026-10-30T09:40:00.000Z'),
      laborLines: {
        create: [
          {
            description: 'Oil change & filter',
            hours: 1,
            rate: 120,
            amount: 120,
          },
          { description: 'Brake inspection', hours: 0.5, rate: 150, amount: 75 },
        ],
      },
      partLines: {
        create: [
          {
            partNumber: 'OF-TY-001',
            partName: 'Oil Filter',
            qty: 1,
            unitPrice: 45,
            amount: 45,
          },
          {
            partNumber: 'OIL-5W30',
            partName: 'Engine Oil 5W-30 (5L)',
            qty: 1,
            unitPrice: 180,
            amount: 180,
          },
        ],
      },
    },
  });

  const ro2 = await prisma.repairOrder.create({
    data: {
      branchId: branch.id,
      roNumber: 'RO-2026-0882',
      customerId: c2.id,
      vehicleId: v3.id,
      paymentType: PaymentType.CREDIT,
      customerWaiting: false,
      status: JobCardStatus.WAITING_FOR_PARTS,
      percentComplete: 30,
      creatorId: advisor.id,
      creatorName: advisor.name,
      advisorId: advisor.id,
      advisorName: advisor.name,
      complaints: 'Front brake vibration',
      technicianIds: [],
      createdAt: new Date('2026-10-29T08:00:00.000Z'),
      laborLines: {
        create: [
          {
            description: 'Front pad replacement',
            hours: 1.5,
            rate: 140,
            amount: 210,
          },
        ],
      },
      partLines: {
        create: [
          {
            partNumber: 'BP-HY-220',
            partName: 'Brake Pads Front',
            qty: 1,
            unitPrice: 320,
            amount: 320,
          },
        ],
      },
    },
  });

  await prisma.repairOrder.create({
    data: {
      branchId: branch.id,
      roNumber: 'RO-2026-0875',
      customerId: c1.id,
      vehicleId: v2.id,
      paymentType: PaymentType.SERVICE_CONTRACT,
      status: JobCardStatus.NOT_STARTED,
      creatorId: advisor.id,
      creatorName: advisor.name,
      advisorId: advisor.id,
      advisorName: advisor.name,
      complaints: 'Routine contract service',
      laborLines: {
        create: [
          {
            description: 'Multi-point inspection',
            hours: 1,
            rate: 100,
            amount: 100,
          },
        ],
      },
    },
  });

  await prisma.repairOrder.create({
    data: {
      branchId: branch.id,
      roNumber: 'RO-2026-0860',
      customerId: c3.id,
      vehicleId: v4.id,
      paymentType: PaymentType.CASH,
      status: JobCardStatus.READY_FOR_DELIVERY,
      percentComplete: 100,
      creatorId: advisor.id,
      creatorName: advisor.name,
      advisorId: advisor.id,
      advisorName: advisor.name,
      complaints: 'Hard starting',
      laborLines: {
        create: [
          {
            description: 'Battery replacement',
            hours: 0.5,
            rate: 120,
            amount: 60,
          },
        ],
      },
      partLines: {
        create: [
          {
            partNumber: 'BAT-AGM-70',
            partName: 'AGM Battery 70Ah',
            qty: 1,
            unitPrice: 650,
            amount: 650,
          },
        ],
      },
    },
  });

  await prisma.booking.create({
    data: {
      branchId: branch.id,
      bookingNumber: 'BK-2026-0142',
      customerId: c3.id,
      vehicleId: v4.id,
      date: new Date('2026-10-30'),
      time: '10:30',
      advisorId: advisor.id,
      advisorName: advisor.name,
      status: BookingStatus.CONFIRMED,
      notes: 'Brake noise complaint',
      createdAt: new Date('2026-10-28T09:00:00.000Z'),
    },
  });

  await prisma.booking.create({
    data: {
      branchId: branch.id,
      bookingNumber: 'BK-2026-0143',
      customerId: c2.id,
      vehicleId: v3.id,
      date: new Date('2026-10-31'),
      time: '09:00',
      advisorId: advisor.id,
      advisorName: advisor.name,
      status: BookingStatus.SCHEDULED,
      notes: 'Routine 20k service',
      createdAt: new Date('2026-10-29T11:20:00.000Z'),
    },
  });

  await prisma.estimation.create({
    data: {
      branchId: branch.id,
      estimationNumber: 'EST-2026-0310',
      customerId: c3.id,
      vehicleId: v4.id,
      discountPercent: 10,
      status: EstimationStatus.SENT,
      creatorId: advisor.id,
      creatorName: advisor.name,
      sharedVia: ['whatsapp', 'email'],
      createdAt: new Date('2026-10-29T14:00:00.000Z'),
      laborLines: {
        create: [
          {
            description: 'Brake overhaul front',
            hours: 2,
            rate: 150,
            amount: 300,
          },
        ],
      },
      partLines: {
        create: [
          {
            partNumber: 'BP-BMW-5',
            partName: 'BMW Front Pads',
            qty: 1,
            unitPrice: 480,
            amount: 480,
          },
          {
            partNumber: 'BR-BMW-5',
            partName: 'Brake Rotors (pair)',
            qty: 1,
            unitPrice: 920,
            amount: 920,
          },
        ],
      },
    },
  });

  await prisma.inspectionReport.create({
    data: {
      branchId: branch.id,
      inspectionNumber: 'INS-2026-0199',
      repairOrderId: ro1.id,
      customerId: c1.id,
      vehicleId: v1.id,
      complaints: 'Brake squeal on light braking',
      mediaNotes: '2 photos attached (mock)',
      signed: false,
      creatorName: advisor.name,
      createdAt: new Date('2026-10-30T08:00:00.000Z'),
      items: {
        create: [
          {
            area: 'Engine oil',
            level: InspectionLevel.REQUIRED_REPLACE,
            comments: 'Due for change',
          },
          {
            area: 'Front brakes',
            level: InspectionLevel.REPLACE_NEXT_TIME,
            comments: 'Pads at 40%',
          },
          {
            area: 'Tires',
            level: InspectionLevel.GOOD_CONDITION,
            comments: 'Even wear',
          },
        ],
      },
    },
  });

  const emp1 = await prisma.employee.create({
    data: {
      branchId: branch.id,
      employeeNumber: 'EMP-101',
      name: 'Khaled Mansour',
      role: 'Technician',
      department: 'Workshop',
      employmentType: EmploymentType.FULL_TIME,
      joiningDate: new Date('2024-01-15'),
      phone: '0501112233',
    },
  });

  await prisma.technician.createMany({
    data: [
      {
        branchId: branch.id,
        name: 'Khaled Mansour',
        specialty: 'Engine / Diagnostics',
        status: TechnicianStatus.WORKING,
        currentRoId: ro1.id,
        employeeId: emp1.id,
      },
      {
        branchId: branch.id,
        name: 'Ali Hassan',
        specialty: 'Electrical',
        status: TechnicianStatus.IDLE,
      },
      {
        branchId: branch.id,
        name: 'Pedro Santos',
        specialty: 'Body / General',
        status: TechnicianStatus.WORKING,
        currentRoId: ro2.id,
      },
      {
        branchId: branch.id,
        name: 'Rami Saleh',
        specialty: 'AC / Cooling',
        status: TechnicianStatus.IDLE,
      },
      {
        branchId: branch.id,
        name: 'John Okello',
        specialty: 'Transmission',
        status: TechnicianStatus.OFF,
      },
    ],
  });

  await prisma.repairOrder.update({
    where: { id: ro1.id },
    data: {
      technicianIds: [
        (
          await prisma.technician.findFirst({
            where: { branchId: branch.id, name: 'Khaled Mansour' },
          })
        )!.id,
      ],
    },
  });

  await prisma.lead.create({
    data: {
      branchId: branch.id,
      name: 'Walk-in prospect',
      phone: '0540001122',
      source: 'walk-in',
      stage: 'new',
    },
  });

  console.log('Seed complete. Tenant:', tenant.name, 'Branch:', branch.name);
  console.log('Login users (password: password):');
  console.log('  superadmin@gmail.com (protected SUPER_ADMIN)');
  console.log('  owner@garageone.com, advisor@garageone.com, controller@garageone.com, parts@garageone.com');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
