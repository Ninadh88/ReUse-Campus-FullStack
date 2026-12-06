-- DropForeignKey
ALTER TABLE "ListingModerationAction" DROP CONSTRAINT "ListingModerationAction_adminId_fkey";

-- DropForeignKey
ALTER TABLE "ReportAction" DROP CONSTRAINT "ReportAction_adminId_fkey";

-- AlterTable
ALTER TABLE "ListingModerationAction" ALTER COLUMN "adminId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "ReportAction" ALTER COLUMN "adminId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "ReportAction" ADD CONSTRAINT "ReportAction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingModerationAction" ADD CONSTRAINT "ListingModerationAction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
