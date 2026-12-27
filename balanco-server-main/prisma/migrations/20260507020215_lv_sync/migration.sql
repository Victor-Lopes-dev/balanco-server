-- CreateTable
CREATE TABLE "InventoryScopeLV" (
    "id" TEXT NOT NULL,
    "inventoryBatchId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "expectedQuantity" INTEGER NOT NULL,
    "batchVal" INTEGER,
    "barCode" TEXT,
    "expirationDate" TIMESTAMP(3),
    "expirationLabel" TEXT,
    "batch" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryScopeLV_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InventoryScopeLV_inventoryBatchId_idx" ON "InventoryScopeLV"("inventoryBatchId");

-- CreateIndex
CREATE INDEX "InventoryScopeLV_productId_idx" ON "InventoryScopeLV"("productId");

-- CreateIndex
CREATE INDEX "InventoryScopeLV_batch_idx" ON "InventoryScopeLV"("batch");

-- CreateIndex
CREATE INDEX "InventoryScopeLV_expirationDate_idx" ON "InventoryScopeLV"("expirationDate");

-- CreateIndex
CREATE INDEX "InventoryScopeLV_barCode_idx" ON "InventoryScopeLV"("barCode");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryScopeLV_inventoryBatchId_productId_batch_expiratio_key" ON "InventoryScopeLV"("inventoryBatchId", "productId", "batch", "expirationLabel");

-- AddForeignKey
ALTER TABLE "InventoryScopeLV" ADD CONSTRAINT "InventoryScopeLV_inventoryBatchId_fkey" FOREIGN KEY ("inventoryBatchId") REFERENCES "InventoryBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryScopeLV" ADD CONSTRAINT "InventoryScopeLV_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
