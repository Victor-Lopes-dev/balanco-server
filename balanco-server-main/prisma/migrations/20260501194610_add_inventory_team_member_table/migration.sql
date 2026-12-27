-- CreateTable
CREATE TABLE "InventoryTeamMember" (
    "id" TEXT NOT NULL,
    "inventoryBatchId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryTeamMember_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InventoryTeamMember_inventoryBatchId_userId_key" ON "InventoryTeamMember"("inventoryBatchId", "userId");

-- AddForeignKey
ALTER TABLE "InventoryTeamMember" ADD CONSTRAINT "InventoryTeamMember_inventoryBatchId_fkey" FOREIGN KEY ("inventoryBatchId") REFERENCES "InventoryBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryTeamMember" ADD CONSTRAINT "InventoryTeamMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
