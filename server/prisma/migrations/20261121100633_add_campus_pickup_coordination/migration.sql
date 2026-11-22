-- CreateEnum
CREATE TYPE "PickupStatus" AS ENUM ('NOT_SCHEDULED', 'PROPOSED', 'CONFIRMED', 'COMPLETED');

-- AlterTable
ALTER TABLE "Request" ADD COLUMN     "buyerHandoverConfirmedAt" TIMESTAMP(3),
ADD COLUMN     "pickupDateTime" TIMESTAMP(3),
ADD COLUMN     "pickupLocation" TEXT,
ADD COLUMN     "pickupProposedById" TEXT,
ADD COLUMN     "pickupStatus" "PickupStatus" NOT NULL DEFAULT 'NOT_SCHEDULED',
ADD COLUMN     "sellerHandoverConfirmedAt" TIMESTAMP(3);
