-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "isRemoved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "removalReason" VARCHAR(500),
ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "removedBy" TEXT;

-- CreateTable
CREATE TABLE "ListingModerationAction" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "reason" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingModerationAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ListingModerationAction_itemId_createdAt_idx" ON "ListingModerationAction"("itemId", "createdAt");

-- CreateIndex
CREATE INDEX "ListingModerationAction_adminId_idx" ON "ListingModerationAction"("adminId");

-- AddForeignKey
ALTER TABLE "ListingModerationAction" ADD CONSTRAINT "ListingModerationAction_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingModerationAction" ADD CONSTRAINT "ListingModerationAction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
