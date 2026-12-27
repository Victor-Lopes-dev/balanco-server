-- CreateIndex
CREATE INDEX "InventoryCountItem_inventoryBatchId_idx" ON "InventoryCountItem"("inventoryBatchId");

-- CreateIndex
CREATE INDEX "InventoryCountItem_productId_idx" ON "InventoryCountItem"("productId");

-- CreateIndex
CREATE INDEX "InventoryCountItem_status_idx" ON "InventoryCountItem"("status");

-- CreateIndex
CREATE INDEX "InventoryScopeItem_inventoryBatchId_idx" ON "InventoryScopeItem"("inventoryBatchId");

-- CreateIndex
CREATE INDEX "InventoryScopeItem_productId_idx" ON "InventoryScopeItem"("productId");
