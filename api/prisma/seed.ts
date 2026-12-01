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
    prisma.mediaAttachment.deleteMany(),
    prisma.systemConfig.deleteMany(),
    prisma.syncConflict.deleteMany(),
    prisma.mobileDevice.deleteMany(),
    prisma.backgroundJob.deleteMany(),
    prisma.appRelease.deleteMany(),
    prisma.systemHealthSnapshot.deleteMany(),
    prisma.inAppNotification.deleteMany(),
    prisma.notificationLog.deleteMany(),
    prisma.alertRule.deleteMany(),
    prisma.notificationTemplate.deleteMany(),
    prisma.webhookEndpoint.deleteMany(),
    prisma.integration.deleteMany(),
    prisma.translationOverride.deleteMany(),
    prisma.savedReportView.deleteMany(),
    prisma.privacyRequest.deleteMany(),
    prisma.customerConsent.deleteMany(),
    prisma.npsSurvey.deleteMany(),
    prisma.serviceReminder.deleteMany(),
    prisma.loyaltyProgram.deleteMany(),
    prisma.userSession.deleteMany(),
    prisma.impersonationLog.deleteMany(),
    prisma.apiCredential.deleteMany(),
    prisma.commissionRule.deleteMany(),
    prisma.exchangeRate.deleteMany(),
    prisma.creditNote.deleteMany(),
    prisma.chartAccount.deleteMany(),
    prisma.approvalRequest.deleteMany(),
    prisma.cycleCount.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.inspectionTemplate.deleteMany(),
    prisma.laborCatalogItem.deleteMany(),
    prisma.featureFlag.deleteMany(),
    prisma.tenantSettings.deleteMany(),
    prisma.subscriptionPlan.deleteMany(),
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
    prisma.role.deleteMany(),
    prisma.branch.deleteMany(),
    prisma.tenant.deleteMany(),
  ]);

  await prisma.subscriptionPlan.createMany({
    data: [
      {
        code: 'starter',
        name: 'Starter',
        description: 'Single location starter plan',
        priceMonthly: 299,
        maxUsers: 10,
        maxVehicles: 200,
        maxLocations: 1,
        features: ['operations', 'parts', 'reports'],
      },
      {
        code: 'professional',
        name: 'Professional',
        description: 'Multi-location with accounting & HR',
        priceMonthly: 799,
        maxUsers: 50,
        maxVehicles: 2000,
        maxLocations: 5,
        features: [
          'operations',
          'parts',
          'accounting',
          'hr',
          'crm',
          'reports',
          'integrations',
        ],
      },
      {
        code: 'enterprise',
        name: 'Enterprise',
        description: 'Full platform with custom limits',
        priceMonthly: 1999,
        maxUsers: 500,
        maxVehicles: 50000,
        maxLocations: 50,
        features: ['all'],
      },
    ],
  });

  const passwordHash = await bcrypt.hash('password', 10);

  // ----- Platform Seller tenant (Super Panel only) -----
  const platformTenant = await prisma.tenant.create({
    data: {
      name: 'GarageOne Platform',
      companyName: 'GarageOne',
      ownerName: 'GarageOne Platform',
      ownerEmail: 'superadmin@gmail.com',
      status: 'active',
      planCode: 'enterprise',
      isPlatform: true,
      currency: 'SAR',
      language: 'en',
      timezone: 'Asia/Riyadh',
      subscriptionStartedAt: new Date(),
      subscriptionEndsAt: new Date('2099-12-31'),
      maxUsers: 50,
      maxVehicles: 0,
      maxLocations: 0,
    },
  });
  const platformBranch = await prisma.branch.create({
    data: {
      name: 'Platform HQ',
      tenantId: platformTenant.id,
      code: 'HQ',
      city: '',
      bayCount: 0,
    },
  });

  // ----- Workshop Owner tenant (paying customer) -----
  const tenant = await prisma.tenant.create({
    data: {
      name: 'GarageOne Demo',
      companyName: 'GarageOne Demo',
      ownerName: 'Ahmed Al-Rashid',
      ownerEmail: 'owner@garageone.com',
      ownerPhone: '0551234567',
      status: 'active',
      planCode: 'professional',
      demoMode: true,
      currency: 'SAR',
      language: 'en',
      timezone: 'Asia/Riyadh',
      subscriptionStartedAt: new Date(),
      subscriptionEndsAt: new Date('2027-12-31'),
      maxUsers: 50,
      maxVehicles: 2000,
      maxLocations: 5,
    },
  });

  const branch = await prisma.branch.create({
    data: {
      name: 'Main Workshop – Riyadh',
      tenantId: tenant.id,
      code: 'RYD-01',
      city: 'Riyadh',
      bayCount: 6,
    },
  });

  const branchJeddah = await prisma.branch.create({
    data: {
      name: 'Branch Workshop – Jeddah',
      tenantId: tenant.id,
      code: 'JED-01',
      city: 'Jeddah',
      bayCount: 4,
    },
  });

  await prisma.tenantSettings.create({
    data: {
      tenantId: tenant.id,
      require2faAdmins: false,
      poApprovalThreshold: 5000,
      taxJurisdiction: 'SA-VAT',
    },
  });

  await prisma.systemConfig.create({
    data: {
      tenantId: tenant.id,
      appName: 'GarageOne',
      tagline: 'Workshop Management',
      primaryColor: '#3075D4',
      supportEmail: 'support@garageone.local',
      mailMailer: 'smtp',
      mailHost: '',
      mailPort: 587,
      mailEncryption: 'tls',
      mailFromName: 'GarageOne',
      mailFromAddress: '',
      timezone: 'Asia/Riyadh',
      currency: 'SAR',
      defaultLanguage: 'en',
    },
  });

  await prisma.tenantSettings.create({
    data: { tenantId: platformTenant.id },
  });
  await prisma.systemConfig.create({
    data: {
      tenantId: platformTenant.id,
      appName: 'GarageOne',
      tagline: 'Workshop Management SaaS',
      primaryColor: '#3075D4',
      supportEmail: 'support@garageone.local',
      mailFromName: 'GarageOne',
      timezone: 'Asia/Riyadh',
      currency: 'SAR',
      defaultLanguage: 'en',
    },
  });
  await prisma.subscriptionEvent.create({
    data: {
      tenantId: tenant.id,
      action: 'created',
      planCode: tenant.planCode,
      startsAt: tenant.subscriptionStartedAt,
      endsAt: tenant.subscriptionEndsAt,
      note: 'Demo owner seeded',
    },
  });

  // System roles are synced at runtime by RolesService; seed placeholders with empty
  // permissions so users can link roleId. Runtime ensureSystemRoles fills permissions.
  const roleDefs: Array<{ key: UserRole; name: string; description: string }> = [
    {
      key: UserRole.PLATFORM_ADMIN,
      name: 'Platform Admin',
      description: 'GarageOne seller staff — Super Panel only',
    },
    {
      key: UserRole.SUPER_ADMIN,
      name: 'Workshop Owner',
      description: 'Paying customer — all workshops in the owner account',
    },
    {
      key: UserRole.GARAGE_OWNER,
      name: 'Workshop in-charge',
      description: 'Branch admin — assigned workshop operations only',
    },
    {
      key: UserRole.SERVICE_ADVISOR,
      name: 'Service Advisor',
      description: 'Front office',
    },
    {
      key: UserRole.CONTROLLER,
      name: 'Workshop Controller',
      description: 'Workshop floor',
    },
    {
      key: UserRole.RECEPTIONIST,
      name: 'Receptionist',
      description: 'Reception desk',
    },
    {
      key: UserRole.CRM_EXECUTIVE,
      name: 'CRM & Marketing executive',
      description: 'CRM & marketing',
    },
    {
      key: UserRole.PARTS_MANAGER,
      name: 'Parts & Purchasing In-Charge',
      description: 'Parts & POs',
    },
    {
      key: UserRole.PARTS_ADVISOR,
      name: 'Workshop Parts advisor',
      description: 'Workshop parts support',
    },
    {
      key: UserRole.PARTS_COUNTER,
      name: 'Parts Counter Sales Advisor',
      description: 'Parts counter sales',
    },
    {
      key: UserRole.ACCOUNTANT,
      name: 'Accountant / Cashier',
      description: 'Invoicing',
    },
    {
      key: UserRole.HR_ADMIN,
      name: 'HR',
      description: 'HR',
    },
    {
      key: UserRole.TECHNICIAN,
      name: 'Technician',
      description: 'Workshop technician portal',
    },
    {
      key: UserRole.QC_TESTER,
      name: 'QC Tester',
      description: 'QC portal',
    },
  ];
  const roleByKey: Partial<Record<UserRole, string>> = {};
  for (const def of roleDefs) {
    // Platform Admin lives in the platform tenant, not the demo owner tenant.
    if (def.key === UserRole.PLATFORM_ADMIN) continue;
    const row = await prisma.role.create({
      data: {
        tenantId: tenant.id,
        key: def.key,
        name: def.name,
        description: def.description,
        permissions: [],
        isSystem: true,
        isActive: true,
      },
    });
    roleByKey[def.key] = row.id;
  }

  // Platform seller role lives in the platform tenant only.
  const platformAdminRole = await prisma.role.create({
    data: {
      tenantId: platformTenant.id,
      key: UserRole.PLATFORM_ADMIN,
      name: 'Platform Admin',
      description: 'GarageOne seller staff — Super Panel only',
      permissions: ['platform:admin'],
      isSystem: true,
      isActive: true,
    },
  });

  await prisma.user.create({
    data: {
      email: 'superadmin@gmail.com',
      passwordHash,
      name: 'Platform Admin',
      role: UserRole.PLATFORM_ADMIN,
      roleId: platformAdminRole.id,
      tenantId: platformTenant.id,
      branchId: platformBranch.id,
    },
  });

  // Tenant Owner (multi-workshop) — PRD role #1
  await prisma.user.create({
    data: {
      email: 'owner@garageone.com',
      passwordHash,
      name: 'Ahmed Al-Rashid',
      role: UserRole.SUPER_ADMIN,
      roleId: roleByKey[UserRole.SUPER_ADMIN],
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  // Workshop in-charge / branch admin — PRD role #2 (assigned branch only)
  const owner = await prisma.user.create({
    data: {
      email: 'admin@garageone.com',
      passwordHash,
      name: 'Workshop In-Charge',
      role: UserRole.GARAGE_OWNER,
      roleId: roleByKey[UserRole.GARAGE_OWNER],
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
      roleId: roleByKey[UserRole.SERVICE_ADVISOR],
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
      roleId: roleByKey[UserRole.CONTROLLER],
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
      roleId: roleByKey[UserRole.PARTS_MANAGER],
      tenantId: tenant.id,
      branchId: branch.id,
    },
  });

  // Deploy docs alias — same Garage Owner (multi-workshop)
  // Jeddah branch sample — so owners can compare workshop-wise KPIs
  const jeddahCustomer = await prisma.customer.create({
    data: {
      branchId: branchJeddah.id,
      customerNumber: 'CUS-2001',
      firstName: 'Khalid',
      secondName: 'Al-Harbi',
      mobile: '0559876543',
      whatsapp: '0559876543',
      email: 'khalid.jeddah@example.com',
      type: CustomerType.INDIVIDUAL,
      status: CustomerStatus.ACTIVE,
      notes: 'Jeddah branch regular',
      tags: ['Jeddah'],
    },
  });

  const jeddahVehicle = await prisma.vehicle.create({
    data: {
      branchId: branchJeddah.id,
      customerId: jeddahCustomer.id,
      plateNumber: 'JED 4521',
      chassis: 'JTDKN3DU5A0123456',
      manufacturer: 'Toyota',
      model: 'Camry',
      year: 2021,
      registrationDate: new Date('2021-05-12'),
      mileageKm: 54000,
    },
  });

  await prisma.booking.create({
    data: {
      branchId: branchJeddah.id,
      bookingNumber: 'BK-2026-J01',
      customerId: jeddahCustomer.id,
      vehicleId: jeddahVehicle.id,
      date: new Date(),
      time: '10:00',
      advisorId: owner.id,
      advisorName: owner.name,
      status: BookingStatus.SCHEDULED,
      notes: 'Oil service',
    },
  });

  await prisma.repairOrder.create({
    data: {
      branchId: branchJeddah.id,
      roNumber: 'RO-2026-J001',
      customerId: jeddahCustomer.id,
      vehicleId: jeddahVehicle.id,
      paymentType: PaymentType.CASH,
      customerWaiting: true,
      status: JobCardStatus.ONGOING,
      percentComplete: 45,
      creatorId: owner.id,
      creatorName: owner.name,
      advisorId: owner.id,
      advisorName: owner.name,
      complaints: 'Noise from engine bay',
    },
  });

  await prisma.technician.create({
    data: {
      branchId: branchJeddah.id,
      name: 'Yasser Jeddah',
      specialty: 'General / Oil',
      status: TechnicianStatus.WORKING,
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

  await prisma.laborCatalogItem.createMany({
    data: [
      {
        branchId: branch.id,
        code: 'OIL-CHG',
        name: 'Oil change',
        category: 'routine',
        durationMin: 45,
        laborRate: 120,
      },
      {
        branchId: branch.id,
        code: 'BRAKE-INSP',
        name: 'Brake inspection',
        category: 'brakes',
        durationMin: 60,
        laborRate: 150,
      },
      {
        branchId: branch.id,
        code: 'DIAG',
        name: 'Full diagnostics',
        category: 'diagnostics',
        durationMin: 90,
        laborRate: 200,
      },
    ],
  });

  await prisma.inspectionTemplate.create({
    data: {
      branchId: branch.id,
      name: 'Standard DVI',
      description: 'Pre-service digital vehicle inspection',
      areas: [
        'Exterior',
        'Tires',
        'Brakes',
        'Engine bay',
        'Undercarriage',
        'Interior',
        'Battery',
        'Lights',
      ],
    },
  });

  await prisma.chartAccount.createMany({
    data: [
      { tenantId: tenant.id, code: '1000', name: 'Cash', type: 'asset' },
      { tenantId: tenant.id, code: '1100', name: 'Accounts Receivable', type: 'asset' },
      { tenantId: tenant.id, code: '2000', name: 'Accounts Payable', type: 'liability' },
      { tenantId: tenant.id, code: '4000', name: 'Service Revenue', type: 'revenue' },
      { tenantId: tenant.id, code: '4100', name: 'Parts Revenue', type: 'revenue' },
      { tenantId: tenant.id, code: '5000', name: 'Parts COGS', type: 'expense' },
    ],
  });

  await prisma.integration.createMany({
    data: [
      { tenantId: tenant.id, provider: 'stripe', category: 'payment', sandboxMode: true },
      { tenantId: tenant.id, provider: 'whatsapp_cloud', category: 'messaging', sandboxMode: true },
      { tenantId: tenant.id, provider: 'quickbooks', category: 'accounting', sandboxMode: true },
    ],
  });

  await prisma.notificationTemplate.createMany({
    data: [
      {
        tenantId: tenant.id,
        key: 'job_ready',
        channel: 'whatsapp',
        subject: 'Vehicle ready',
        body: 'Your vehicle {{roNumber}} is ready for delivery.',
      },
      {
        tenantId: tenant.id,
        key: 'low_stock',
        channel: 'push',
        subject: 'Low stock',
        body: 'Part {{partNumber}} is at or below reorder level.',
      },
    ],
  });

  const inboxSamples = [
    {
      title: 'New booking received',
      body: 'Customer booked a service for tomorrow morning.',
      type: 'info',
      link: '/bookings',
    },
    {
      title: 'Repair order RO-1001 awaiting parts',
      body: 'Brake pads are on backorder. Advisor follow-up needed.',
      type: 'warning',
      link: '/repair-orders',
    },
    {
      title: 'Low stock: Oil filter OF-204',
      body: 'Quantity is at reorder level in main workshop.',
      type: 'alert',
      link: '/parts',
    },
    {
      title: 'Invoice INV-204 paid',
      body: 'Payment of SAR 1,250 received via card.',
      type: 'success',
      link: '/accounting',
    },
    {
      title: 'Inspection completed',
      body: 'Digital inspection for plate ABC-1234 is ready for customer approval.',
      type: 'info',
      link: '/inspections',
    },
    {
      title: 'Job board update',
      body: 'Bay 2 marked a job as ready for QC.',
      type: 'info',
      link: '/job-board',
    },
    {
      title: 'Purchase order approved',
      body: 'PO-88 for supplier AutoParts Co. is approved.',
      type: 'success',
      link: '/purchase-orders',
    },
    {
      title: 'Staff leave request',
      body: 'A technician submitted leave for next week.',
      type: 'info',
      link: '/hr',
    },
    {
      title: 'CRM campaign started',
      body: 'Spring service reminder campaign is live.',
      type: 'info',
      link: '/crm',
    },
    {
      title: 'System settings updated',
      body: 'SMTP configuration was saved successfully.',
      type: 'success',
      link: '/settings/system',
    },
    {
      title: 'Weekly report ready',
      body: 'Workshop performance report for last week is available.',
      type: 'info',
      link: '/reports',
    },
    {
      title: 'Welcome to GarageOne',
      body: 'Your workshop admin inbox is ready. Use the bell for latest updates.',
      type: 'info',
      link: '/notifications',
    },
  ];

  for (const user of [owner, advisor]) {
    await prisma.inAppNotification.createMany({
      data: inboxSamples.map((n, i) => ({
        tenantId: tenant.id,
        userId: user.id,
        title: n.title,
        body: n.body,
        type: n.type,
        link: n.link,
        readAt: i > 7 ? new Date() : null,
        createdAt: new Date(Date.now() - i * 36e5),
      })),
    });
  }

  await prisma.alertRule.createMany({
    data: [
      {
        tenantId: tenant.id,
        branchId: branch.id,
        name: 'Low stock alert',
        eventType: 'low_stock',
        threshold: 1,
        channels: ['push'],
      },
      {
        tenantId: tenant.id,
        branchId: branch.id,
        name: 'Job overdue 72h',
        eventType: 'job_overdue',
        threshold: 72,
        channels: ['push', 'email'],
      },
    ],
  });

  await prisma.loyaltyProgram.create({
    data: { tenantId: tenant.id, name: 'GarageOne Rewards', pointsPerSar: 1 },
  });

  await prisma.featureFlag.createMany({
    data: [
      { tenantId: tenant.id, key: 'offline_sync', enabled: true, note: 'Mobile offline sync' },
      { tenantId: tenant.id, key: 'e_invoicing', enabled: false, note: 'KSA e-invoicing' },
      { tenantId: tenant.id, key: 'ai_assist', enabled: false, note: 'AI report assistance' },
    ],
  });

  await prisma.appRelease.create({
    data: {
      platform: 'admin',
      version: '1.0.0',
      notes: 'Initial admin panel release',
      rolloutPct: 100,
    },
  });

  await prisma.commissionRule.create({
    data: {
      branchId: branch.id,
      name: 'Technician upsell 5%',
      roleTarget: 'technician',
      percent: 5,
    },
  });

  console.log(
    'Seed complete. Tenant:',
    tenant.name,
    'Workshops:',
    branch.name,
    '+',
    branchJeddah.name,
  );
  console.log('Login users (password: password):');
  console.log('  superadmin@gmail.com / owner@garageone.com (Owner — multi-workshop)');
  console.log('  admin@garageone.com (Workshop in-charge — assigned branch only)');
  console.log('  advisor@garageone.com, controller@garageone.com, parts@garageone.com');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
