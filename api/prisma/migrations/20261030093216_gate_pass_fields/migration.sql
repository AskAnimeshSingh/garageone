-- AlterTable
ALTER TABLE "RepairOrder" ADD COLUMN     "gatePassIssuedAt" TIMESTAMP(3),
ADD COLUMN     "gatePassIssuedBy" TEXT;
