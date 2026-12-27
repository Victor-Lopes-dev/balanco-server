/*
  Warnings:

  - The values [RECOUNT,EXPORTED] on the enum `InventoryStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "InventoryStatus_new" AS ENUM ('SYNCING', 'OPEN', 'FIRST_RECOUNT', 'SECOND_RECOUNT', 'CLOSED', 'FINISHED');
ALTER TABLE "public"."InventoryBatch" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "InventoryBatch" ALTER COLUMN "status" TYPE "InventoryStatus_new" USING ("status"::text::"InventoryStatus_new");
ALTER TYPE "InventoryStatus" RENAME TO "InventoryStatus_old";
ALTER TYPE "InventoryStatus_new" RENAME TO "InventoryStatus";
DROP TYPE "public"."InventoryStatus_old";
ALTER TABLE "InventoryBatch" ALTER COLUMN "status" SET DEFAULT 'OPEN';
COMMIT;

-- AlterTable
ALTER TABLE "InventoryBatch" ADD COLUMN     "scopeSyncEndedAt" TIMESTAMP(3),
ADD COLUMN     "scopeSyncError" TEXT,
ADD COLUMN     "scopeSyncStartedAt" TIMESTAMP(3);
