import { Module } from '@nestjs/common';
import { PrismaService } from '../../config/prisma.service';
import { ProductsController } from './products.controller';
import { ProductsService, ProductSyncService } from './products.service';

@Module({
  controllers: [ProductsController],
  // providers: [ProductsService, PrismaService, ProductSyncService],
  providers: [ProductsService, PrismaService],
  exports: [ProductsService],
})
export class ProductsModule { }
