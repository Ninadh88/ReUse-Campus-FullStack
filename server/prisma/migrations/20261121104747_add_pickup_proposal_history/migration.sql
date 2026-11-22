/*
  Warnings:

  - You are about to drop the column `pickupDateTime` on the `Request` table. All the data in the column will be lost.
  - You are about to drop the column `pickupLocation` on the `Request` table. All the data in the column will be lost.
  - You are about to drop the column `pickupProposedById` on the `Request` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "PickupProposalStatus" AS ENUM ('PENDING', 'ACCEPTED', 'SUPERSEDED');

-- AlterTable
ALTER TABLE "Request" DROP COLUMN "pickupDateTime",
DROP COLUMN "pickupLocation",
DROP COLUMN "pickupProposedById";

-- CreateTable
CREATE TABLE "PickupProposal" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "proposedById" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "dateTime" TIMESTAMP(3) NOT NULL,
    "message" VARCHAR(300) NOT NULL,
    "status" "PickupProposalStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),

    CONSTRAINT "PickupProposal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PickupProposal_requestId_createdAt_idx" ON "PickupProposal"("requestId", "createdAt");

-- CreateIndex
CREATE INDEX "PickupProposal_proposedById_idx" ON "PickupProposal"("proposedById");

-- AddForeignKey
ALTER TABLE "PickupProposal" ADD CONSTRAINT "PickupProposal_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "Request"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PickupProposal" ADD CONSTRAINT "PickupProposal_proposedById_fkey" FOREIGN KEY ("proposedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
