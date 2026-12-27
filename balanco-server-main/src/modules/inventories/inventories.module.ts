import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PrismaService } from '../../config/prisma.service';
import { InventoriesController } from './inventories.controller';
import { InventoriesService } from './inventories.service';

@Module({
  imports: [HttpModule],
  controllers: [InventoriesController],
  providers: [InventoriesService, PrismaService],
  exports: [InventoriesService],
})
export class InventoriesModule {}