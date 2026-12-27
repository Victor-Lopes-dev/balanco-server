import { Injectable } from '@nestjs/common';
import { InventoriesService } from '../inventories/inventories.service';

@Injectable()
export class ReportsService {
  constructor(private readonly inventoriesService: InventoriesService) { }

  async getInventoryReport(inventoryId: string) {
    const [inventory, progress, divergences] = await Promise.all([
      this.inventoriesService.getInventoryById(inventoryId),
      this.inventoriesService.getInventoryProgress(inventoryId),
      this.inventoriesService.getDivergences(inventoryId, undefined, 50, 0),
    ]);

    return {
      inventory,
      progress,
      divergences,
    };
  }
}
