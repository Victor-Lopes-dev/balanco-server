import { Controller, Get, Param } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('inventories/:id')
  async getInventoryReport(@Param('id') id: string) {
    return this.reportsService.getInventoryReport(id);
  }
}
