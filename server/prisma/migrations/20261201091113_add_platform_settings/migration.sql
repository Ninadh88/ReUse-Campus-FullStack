-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "platformName" TEXT NOT NULL DEFAULT 'ReUse Campus',
    "platformDescription" TEXT NOT NULL DEFAULT 'A student-driven campus reuse marketplace.',
    "contactEmail" TEXT NOT NULL DEFAULT '',
    "allowNewListings" BOOLEAN NOT NULL DEFAULT true,
    "allowNewRequests" BOOLEAN NOT NULL DEFAULT true,
    "allowRegistration" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);
