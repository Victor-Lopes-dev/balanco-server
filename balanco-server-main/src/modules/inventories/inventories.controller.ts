import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { CountStatus, InventoryStatus } from "@prisma/client";
import { Response } from "express";
import { CreateInventoryDto } from "./dto/create-inventory.dto";
import { ExportInventoryDto } from "./dto/export-inventory.dto";
import { ManualAdjustmentDto } from "./dto/manual-adjustment.dto";
import { ScanItemDto } from "./dto/scan-item.dto";
import { InventoriesService } from "./inventories.service";
import { JwtAuthGuard } from "../../../src/common/guards/jwt-auth.guard";
import { ScanBatchDto } from "./dto/scan-batch.dto";

@Controller("inventories")
export class InventoriesController {
  constructor(private readonly inventoriesService: InventoriesService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  async list(@Query("status") status: InventoryStatus, @Req() req: any) {
    const userId = req.user.id;
    const userRole = req.user.role;

    return this.inventoriesService.listInventories(userId, userRole, status);
  }

  @Post()
  async create(@Body() body: CreateInventoryDto) {
    return this.inventoriesService.createInventory(body);
  }

  @Get(":id")
  async getById(@Param("id") id: string) {
    return this.inventoriesService.getInventoryById(id);
  }

  @Get(":id/progress")
  async getProgress(@Param("id") id: string) {
    return this.inventoriesService.getInventoryProgress(id);
  }

  @Get(":id/continue")
  async continueInventory(@Param("id") id: string) {
    return this.inventoriesService.continueInventory(id);
  }

  @Get(":id/pending")
  async getPendingItems(
    @Param("id") id: string,
    @Query("search") search?: string,
    @Query("take", new ParseIntPipe({ optional: true })) take?: number,
    @Query("skip", new ParseIntPipe({ optional: true })) skip?: number,
  ) {
    return this.inventoriesService.getPendingItems(
      id,
      search,
      take ?? 100,
      skip ?? 0,
    );
  }

  @Post(":inventoryId/scan/batch")
  scanBatch(
    @Param("inventoryId") inventoryId: string,

    @Body() dto: ScanBatchDto,
  ) {
    return this.inventoriesService.scanItemsBatch(inventoryId, dto);
  }

  @Get(":id/items")
  async listCountItems(
    @Param("id") id: string,
    @Query("search") search?: string,
    @Query("status", new ParseEnumPipe(CountStatus, { optional: true }))
    status?: CountStatus,
    @Query("take", new ParseIntPipe({ optional: true })) take?: number,
    @Query("skip", new ParseIntPipe({ optional: true })) skip?: number,
  ) {
    return this.inventoriesService.listCountItems(
      id,
      search,
      status,
      take ?? 100,
      skip ?? 0,
    );
  }

  @Get(":id/divergences")
  async getDivergences(
    @Param("id") id: string,
    @Query("search") search?: string,
    @Query("take", new ParseIntPipe({ optional: true })) take?: number,
    @Query("skip", new ParseIntPipe({ optional: true })) skip?: number,
  ) {
    return this.inventoriesService.getDivergences(
      id,
      search,
      take ?? 100,
      skip ?? 0,
    );
  }

  @Post(":id/send-erp")
  async sendToErp(@Param("id") id: string) {
    return this.inventoriesService.sendInventoryToErp(id);
  }

  @Post(":id/scan")
  async scanItem(@Param("id") id: string, @Body() body: ScanItemDto) {
    return this.inventoriesService.scanItem(id, body);
  }

  @Post(":id/close")
  async close(@Param("id") id: string) {
    return this.inventoriesService.closeInventory(id);
  }

  @Post(":id/export-txt")
  async exportTxt(@Param("id") id: string, @Body() body: ExportInventoryDto) {
    return this.inventoriesService.exportInventoryTxt(
      id,
      body.generatedByUserId ?? body.generatedBy ?? "system",
    );
  }

  @Get(":id/export-latest")
  async getLatestExport(@Param("id") id: string) {
    return this.inventoriesService.getLatestExport(id);
  }

  @Get(":id/export-download")
  async downloadLatestExport(@Param("id") id: string, @Res() res: Response) {
    const exportRow = await this.inventoriesService.getLatestExport(id);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${exportRow.fileName}"`,
    );

    return res.send(exportRow.fileContent);
  }

  @Patch(":id/manual-adjustment/:productId")
  async manualAdjustment(
    @Param("id") inventoryId: string,
    @Param("productId") productId: string,
    @Body() body: ManualAdjustmentDto,
  ) {
    return this.inventoriesService.markManualAdjustment(
      inventoryId,
      productId,
      body,
    );
  }
}
