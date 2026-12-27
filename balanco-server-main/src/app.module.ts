import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { PrismaService } from "./config/prisma.service";
import { AuthModule } from "./modules/auth/auth.module";
import { InventoriesModule } from "./modules/inventories/inventories.module";
import { ProductsModule } from "./modules/products/products.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { StoresModule } from "./modules/stores/stores.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    HttpModule,
    AuthModule,
    StoresModule,
    ProductsModule,
    InventoriesModule,
    ReportsModule,
  ],
  controllers: [],
  providers: [PrismaService],
  exports: [PrismaService],
})
export class AppModule {}
