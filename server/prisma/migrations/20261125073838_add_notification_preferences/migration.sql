-- AlterTable
ALTER TABLE "User" ADD COLUMN     "receivePickupNotifications" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receiveRequestNotifications" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "receiveSavedSearchNotifications" BOOLEAN NOT NULL DEFAULT true;
