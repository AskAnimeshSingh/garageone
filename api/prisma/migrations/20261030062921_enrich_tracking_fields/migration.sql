-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "bayNumber" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactPhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "estimatedDurationMin" INTEGER NOT NULL DEFAULT 60,
ADD COLUMN     "odometerKm" INTEGER,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "serviceType" TEXT NOT NULL DEFAULT 'general',
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'phone';

-- AlterTable
ALTER TABLE "Campaign" ADD COLUMN     "offerCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "scheduledAt" TIMESTAMP(3),
ADD COLUMN     "segmentFilter" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "alternatePhone" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "city" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "companyName" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "creditLimit" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "nationalId" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "preferredContact" TEXT NOT NULL DEFAULT 'mobile',
ADD COLUMN     "preferredLanguage" TEXT NOT NULL DEFAULT 'en',
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'walk-in',
ADD COLUMN     "taxNumber" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Employee" ADD COLUMN     "bankIban" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "baseSalary" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "emergencyContact" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "licenseExpiry" TIMESTAMP(3),
ADD COLUMN     "nationalId" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "skills" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "visaExpiry" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Estimation" ADD COLUMN     "customerNotes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "internalNotes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "taxPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "validUntil" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "InspectionReport" ADD COLUMN     "fuelLevel" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "odometerKm" INTEGER,
ADD COLUMN     "sharedVia" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "dueDate" TIMESTAMP(3),
ADD COLUMN     "invoiceType" TEXT NOT NULL DEFAULT 'service',
ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 15;

-- AlterTable
ALTER TABLE "LaborLine" ADD COLUMN     "laborCode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "serviceCategory" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "assignedTo" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "company" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "email" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "expectedValue" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "nextFollowUp" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "PartLine" ADD COLUMN     "warehouseLocation" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "PurchaseOrder" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'SAR',
ADD COLUMN     "expectedDate" TIMESTAMP(3),
ADD COLUMN     "taxAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "RepairOrder" ADD COLUMN     "bayNumber" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "checkInNotes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fuelLevel" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "internalNotes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "isBackJob" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isWarranty" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "odometerIn" INTEGER,
ADD COLUMN     "odometerOut" INTEGER,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "promisedDeliveryAt" TIMESTAMP(3),
ADD COLUMN     "serviceReminderMonths" INTEGER,
ADD COLUMN     "serviceType" TEXT NOT NULL DEFAULT 'general';

-- AlterTable
ALTER TABLE "SparePart" ADD COLUMN     "barcode" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "batchTracked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "binLocation" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "brand" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "category" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "maxStock" DOUBLE PRECISION,
ADD COLUMN     "serialTracked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "taxRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "unit" TEXT NOT NULL DEFAULT 'PCS';

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "address" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "contactPerson" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "paymentTermsDays" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "taxNumber" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Vehicle" ADD COLUMN     "color" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "engineNumber" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "fuelType" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "insuranceExpiry" TIMESTAMP(3),
ADD COLUMN     "nextServiceDueDate" TIMESTAMP(3),
ADD COLUMN     "nextServiceDueKm" INTEGER,
ADD COLUMN     "transmission" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "vinNotes" TEXT NOT NULL DEFAULT '';
