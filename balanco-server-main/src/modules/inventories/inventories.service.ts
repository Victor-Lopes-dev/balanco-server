import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  CountStatus,
  InventoryStatus,
  Prisma,
  ScanActionType,
} from "@prisma/client";
import { PrismaService } from "../../config/prisma.service";
import { CreateInventoryDto } from "./dto/create-inventory.dto";
import { ManualAdjustmentDto } from "./dto/manual-adjustment.dto";
import { ScanItemDto } from "./dto/scan-item.dto";

@Injectable()
export class InventoriesService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private formatInventoryLine(
    storeCode: string,
    productCode: string,
    quantity: number,
  ) {
    const loja = storeCode.padStart(4, "0").slice(0, 4);
    const produto = productCode.padStart(10, "0").slice(0, 10);
    const qtd = String(quantity).padStart(4, "0").slice(0, 4);

    return `${loja}${produto}${qtd}`;
  }

  private normalizeQuantity(value: string): number {
    const parsed = Math.floor(Number(value));

    if (isNaN(parsed) || parsed < 0) {
      return 0;
    }

    return parsed;
  }

  private buildProductSearchWhere(
    search?: string,
  ): Prisma.ProductWhereInput | undefined {
    const term = search?.trim();
    if (!term) return undefined;

    return {
      OR: [
        { code: { contains: term, mode: "insensitive" } },
        { ean: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
      ],
    };
  }

  private async getDefaultOpenedByUserId() {
    const admin = await this.prisma.user.findFirst({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (admin) return admin.id;

    const anyUser = await this.prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (!anyUser) {
      throw new BadRequestException(
        "Nenhum usuário encontrado para abrir o inventário.",
      );
    }

    return anyUser.id;
  }

  async createInventory(dto: CreateInventoryDto) {
    const store = await this.prisma.store.findUnique({
      where: {
        id: dto.storeId,
      },
    });

    if (!store) {
      throw new NotFoundException("Loja não encontrada.");
    }

    const users = await this.prisma.user.findMany({
      where: {
        email: {
          in: dto.teamEmails,
        },
      },
    });

    const openedByUserId =
      dto.openedByUserId ?? (await this.getDefaultOpenedByUserId());

    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    const inventoryCode = `INV-${store.code}-${dateStr}-${Math.floor(
      Math.random() * 1000,
    )}`;

    const inventory = await this.prisma.inventoryBatch.create({
      data: {
        inventoryCode,

        storeId: dto.storeId,

        expectedFileName: dto.expectedFileName,

        openedByUserId,

        status: InventoryStatus.SYNCING,

        teamMembers: {
          create: users.map((user) => ({
            userId: user.id,
          })),
        },
      },

      include: {
        store: true,

        openedByUser: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },

        teamMembers: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
    });

    try {
      await Promise.all([
        this.syncInventoryScope(inventory.id, inventory.store.code),

        this.syncInventoryScopeLV(inventory.id, inventory.store.code),
      ]);

      await this.prisma.inventoryBatch.update({
        where: {
          id: inventory.id,
        },

        data: {
          status: InventoryStatus.OPEN,
        },
      });

      console.log(`Inventário ${inventory.inventoryCode} sincronizado`);
    } catch (error) {
      console.error("Erro ao sincronizar inventário:", error);

      await this.prisma.inventoryBatch.update({
        where: {
          id: inventory.id,
        },

        data: {
          status: InventoryStatus.CLOSED,
        },
      });

      throw new BadRequestException("Falha ao sincronizar estoque da loja.");
    }

    return inventory;
  }

  private async syncInventoryScope(inventoryId: string, storeCode: string) {
    const response = await fetch(
      `https://portal.farmaponte.com.br/api/inventario/estoqueConvencional.php?loja=${storeCode}`,
    );

    if (!response.ok) {
      throw new Error("Erro ao buscar estoque convencional da API");
    }

    const data: Array<{
      produto: string;
      centroEstoque: string;
      saldo: string;
    }> = await response.json();

    if (!data.length) {
      throw new Error("API retornou estoque convencional vazio");
    }

    const productCodes = [...new Set(data.map((item) => item.produto))];

    const products = await this.prisma.product.findMany({
      where: {
        code: {
          in: productCodes,
        },
      },

      select: {
        id: true,
        code: true,
      },
    });

    const productMap = new Map(products.map((p) => [p.code, p.id]));
    const scopeItems: Prisma.InventoryScopeItemCreateManyInput[] = [];
    let line = 1;

    for (const item of data) {
      const productId = productMap.get(item.produto);

      if (!productId) {
        continue;
      }

      const quantity = Math.max(0, Math.floor(Number(item.saldo || 0)));

      scopeItems.push({
        inventoryBatchId: inventoryId,
        productId,
        expectedQuantity: quantity,
        lineNumber: line++,
      });
    }

    console.log(`Escopo convencional preparado: ${scopeItems.length}`);

    const BATCH_SIZE = 5000;

    for (let i = 0; i < scopeItems.length; i += BATCH_SIZE) {
      const batch = scopeItems.slice(i, i + BATCH_SIZE);

      await this.prisma.inventoryScopeItem.createMany({
        data: batch,
        skipDuplicates: true,
      });

      console.log(`Convencional lote ${Math.floor(i / BATCH_SIZE) + 1}`);
    }
  }

  private parseApiDate(dateString?: string): Date | null {
    if (!dateString) {
      return null;
    }

    try {
      const regex =
        /^([A-Za-z]{3})\s(\d{1,2})\s(\d{4})\s(\d{2}):(\d{2}):(\d{2}):\d+(AM|PM)$/;

      const match = dateString.match(regex);

      if (!match) {
        return null;
      }

      const [, monthStr, day, year, hour, minute, second, period] = match;

      const months: Record<string, number> = {
        Jan: 0,
        Feb: 1,
        Mar: 2,
        Apr: 3,
        May: 4,
        Jun: 5,
        Jul: 6,
        Aug: 7,
        Sep: 8,
        Oct: 9,
        Nov: 10,
        Dec: 11,
      };

      let parsedHour = Number(hour);

      if (period === "PM" && parsedHour < 12) {
        parsedHour += 12;
      }

      if (period === "AM" && parsedHour === 12) {
        parsedHour = 0;
      }

      return new Date(
        Number(year),
        months[monthStr],
        Number(day),
        parsedHour,
        Number(minute),
        Number(second),
      );
    } catch {
      return null;
    }
  }

  private async syncInventoryScopeLV(inventoryId: string, storeCode: string) {
    const response = await fetch(
      `https://portal.farmaponte.com.br/api/inventario/estoqueLoteValidade.php?loja=${storeCode}`,
    );

    if (!response.ok) {
      throw new Error("Erro ao buscar estoque LV da API");
    }

    const data: Array<{
      produto: string;
      centroEstoque: string;
      saldo: string;
      lote_validade: string;
      lote: string;
      validade: string;
      validadeDigitacao: string;
      barras: string | null;
    }> = await response.json();

    if (!data.length) {
      throw new Error("API retornou estoque LV vazio");
    }

    const productCodes = [...new Set(data.map((item) => item.produto))];
    const products = await this.prisma.product.findMany({
      where: {
        code: {
          in: productCodes,
        },
      },
      select: {
        id: true,
        code: true,
      },
    });

    const productMap = new Map(products.map((p) => [p.code, p.id]));
    const scopeLV: Prisma.InventoryScopeLVCreateManyInput[] = [];

    for (const item of data) {
      const productId = productMap.get(item.produto);

      if (!productId) {
        continue;
      }

      const quantity = Math.max(0, Math.floor(Number(item.saldo || 0)));
      const batchVal = Math.max(0, Math.floor(Number(item.lote_validade || 0)));
      const expirationDate = this.parseApiDate(item.validade);

      scopeLV.push({
        inventoryBatchId: inventoryId,
        productId,
        expectedQuantity: quantity,
        batchVal,
        barCode: item.barras,
        expirationDate,
        expirationLabel: item.validadeDigitacao || null,
        batch: item.lote || null,
      });
    }

    console.log(`Escopo LV preparado: ${scopeLV.length}`);

    const BATCH_SIZE = 5000;

    for (let i = 0; i < scopeLV.length; i += BATCH_SIZE) {
      const batch = scopeLV.slice(i, i + BATCH_SIZE);

      await this.prisma.inventoryScopeLV.createMany({
        data: batch,
        skipDuplicates: true,
      });

      console.log(`LV lote ${Math.floor(i / BATCH_SIZE) + 1}`);
    }
  }

  async sendInventoryToErp(inventoryId: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      include: {
        store: true,
        countItems: {
          include: {
            product: true,
          },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const payload = inventory.countItems.map((item) => ({
      produto: item.product.code,
      centroEstoque: inventory.store.code,
      saldo: item.countedQuantity,
    }));

    return payload;
  }

  async listInventories(
    userId: string,
    userRole: string,
    status?: InventoryStatus,
  ) {
    const where: Prisma.InventoryBatchWhereInput = {
      ...(status ? { status } : {}),
    };
    if (userRole !== "ADMIN") {
      where.teamMembers = {
        some: {
          userId: userId,
        },
      };
    }

    return this.prisma.inventoryBatch.findMany({
      where,
      include: {
        store: true,
        openedByUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: {
            scopeItems: true,
            countItems: true,
          },
        },
      },
      orderBy: [{ openedAt: "desc" }],
    });
  }

  async getInventoryById(inventoryId: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      include: {
        store: true,
        openedByUser: {
          select: { id: true, name: true, email: true, role: true },
        },
        _count: {
          select: {
            scopeItems: true,
            countItems: true,
            scanLogs: true,
            exports: true,
          },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    return inventory;
  }

  async getInventoryProgress(inventoryId: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      include: { store: true },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const countedIdsRows = await this.prisma.inventoryCountItem.findMany({
      where: { inventoryBatchId: inventoryId },
      select: { productId: true },
    });

    const countedProductIds = countedIdsRows.map((item) => item.productId);

    const [
      totalScopeItems,
      totalCountItems,
      countedUnitsAgg,
      divergentItems,
      adjustedItems,
      recountItems,
      outOfScopeItems,
      pendingItems,
    ] = await Promise.all([
      this.prisma.inventoryScopeItem.count({
        where: { inventoryBatchId: inventoryId },
      }),
      this.prisma.inventoryCountItem.count({
        where: { inventoryBatchId: inventoryId },
      }),
      this.prisma.inventoryCountItem.aggregate({
        where: { inventoryBatchId: inventoryId },
        _sum: { countedQuantity: true },
      }),
      this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS total
        FROM "InventoryCountItem" ci
        INNER JOIN "InventoryScopeItem" si
          ON si."inventoryBatchId" = ci."inventoryBatchId"
         AND si."productId" = ci."productId"
        WHERE ci."inventoryBatchId" = ${inventoryId}
          AND ci.status <> 'OUT_OF_SCOPE'
          AND ci."countedQuantity" <> si."expectedQuantity"
      `),
      this.prisma.inventoryCountItem.count({
        where: { inventoryBatchId: inventoryId, status: CountStatus.ADJUSTED },
      }),
      this.prisma.inventoryCountItem.count({
        where: { inventoryBatchId: inventoryId, status: CountStatus.RECOUNTED },
      }),
      this.prisma.inventoryCountItem.count({
        where: {
          inventoryBatchId: inventoryId,
          status: CountStatus.OUT_OF_SCOPE,
        },
      }),
      this.prisma.inventoryScopeItem.count({
        where: {
          inventoryBatchId: inventoryId,
          productId: countedProductIds.length
            ? { notIn: countedProductIds }
            : undefined,
        },
      }),
    ]);

    return {
      inventoryId: inventory.id,
      inventoryCode: inventory.inventoryCode,
      status: inventory.status,
      store: {
        id: inventory.store.id,
        code: inventory.store.code,
        name: inventory.store.name,
      },
      summary: {
        totalScopeItems,
        totalCountItems,
        totalPendingItems: pendingItems,
        totalCountedUnits: countedUnitsAgg._sum.countedQuantity ?? 0,
        divergentItems: Number(divergentItems[0]?.total ?? 0),
        adjustedItems,
        recountItems,
        outOfScopeItems,
        completionPercent:
          totalScopeItems > 0
            ? Number(((totalCountItems / totalScopeItems) * 100).toFixed(2))
            : 0,
      },
    };
  }

  async getPendingItems(
    inventoryId: string,
    search?: string,
    take = 100,
    skip = 0,
  ) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      select: { id: true },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const counted = await this.prisma.inventoryCountItem.findMany({
      where: { inventoryBatchId: inventoryId },
      select: { productId: true },
    });

    const countedIds = counted.map((item) => item.productId);

    const where: Prisma.InventoryScopeItemWhereInput = {
      inventoryBatchId: inventoryId,
      ...(countedIds.length ? { productId: { notIn: countedIds } } : {}),
      ...(this.buildProductSearchWhere(search)
        ? { product: this.buildProductSearchWhere(search) }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryScopeItem.findMany({
        where,
        include: { product: true },
        orderBy: [{ lineNumber: "asc" }, { createdAt: "asc" }],
        skip,
        take,
      }),
      this.prisma.inventoryScopeItem.count({ where }),
    ]);

    return {
      total,
      skip,
      take,
      items: items.map((item) => ({
        id: item.id,
        lineNumber: item.lineNumber,
        expectedQuantity: item.expectedQuantity,
        product: {
          id: item.product.id,
          code: item.product.code,
          ean: item.product.ean,
          description: item.product.description,
        },
      })),
    };
  }

  async getDivergences(
    inventoryId: string,
    search?: string,
    take = 100,
    skip = 0,
  ) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      select: { id: true },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const whereSearch = search?.trim()
      ? Prisma.sql`
          AND (
            p.code ILIKE ${`%${search.trim()}%`}
            OR COALESCE(p.ean, '') ILIKE ${`%${search.trim()}%`}
            OR p.description ILIKE ${`%${search.trim()}%`}
          )
        `
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<
      Array<{
        count_item_id: string;
        product_id: string;
        product_code: string;
        product_ean: string | null;
        product_description: string;
        expected_quantity: number;
        counted_quantity: number;
        status: CountStatus;
        adjustment_reason: string | null;
        difference: number;
      }>
    >(Prisma.sql`
      SELECT
        ci.id AS count_item_id,
        p.id AS product_id,
        p.code AS product_code,
        p.ean AS product_ean,
        p.description AS product_description,
        si."expectedQuantity" AS expected_quantity,
        ci."countedQuantity" AS counted_quantity,
        ci.status AS status,
        ci."adjustmentReason" AS adjustment_reason,
        (ci."countedQuantity" - si."expectedQuantity") AS difference
      FROM "InventoryCountItem" ci
      INNER JOIN "InventoryScopeItem" si
        ON si."inventoryBatchId" = ci."inventoryBatchId"
       AND si."productId" = ci."productId"
      INNER JOIN "Product" p
        ON p.id = ci."productId"
      WHERE ci."inventoryBatchId" = ${inventoryId}
        AND ci.status <> 'OUT_OF_SCOPE'
        AND ci."countedQuantity" <> si."expectedQuantity"
        ${whereSearch}
      ORDER BY ABS(ci."countedQuantity" - si."expectedQuantity") DESC, p.code ASC
      OFFSET ${skip}
      LIMIT ${take}
    `);

    const totalRows = await this.prisma.$queryRaw<
      Array<{ total: bigint }>
    >(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM "InventoryCountItem" ci
      INNER JOIN "InventoryScopeItem" si
        ON si."inventoryBatchId" = ci."inventoryBatchId"
       AND si."productId" = ci."productId"
      INNER JOIN "Product" p
        ON p.id = ci."productId"
      WHERE ci."inventoryBatchId" = ${inventoryId}
        AND ci.status <> 'OUT_OF_SCOPE'
        AND ci."countedQuantity" <> si."expectedQuantity"
        ${whereSearch}
    `);

    return {
      total: Number(totalRows[0]?.total ?? 0),
      skip,
      take,
      items: rows.map((row) => ({
        id: row.count_item_id,
        expectedQuantity: row.expected_quantity,
        countedQuantity: row.counted_quantity,
        difference: row.difference,
        status: row.status,
        adjustmentReason: row.adjustment_reason,
        product: {
          id: row.product_id,
          code: row.product_code,
          ean: row.product_ean,
          description: row.product_description,
        },
      })),
    };
  }

  async continueInventory(inventoryId: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      include: { store: true },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    if (
      inventory.status !== InventoryStatus.OPEN &&
      inventory.status !== InventoryStatus.FIRST_RECOUNT
    ) {
      throw new BadRequestException(
        "Somente inventários em aberto ou recontagem podem ser continuados.",
      );
    }

    const progress = await this.getInventoryProgress(inventoryId);
    const pendingItems = await this.getPendingItems(
      inventoryId,
      undefined,
      20,
      0,
    );

    return {
      inventory: {
        id: inventory.id,
        inventoryCode: inventory.inventoryCode,
        status: inventory.status,
        expectedFileName: inventory.expectedFileName,
        openedAt: inventory.openedAt,
        store: inventory.store,
      },
      progress: progress.summary,
      nextPendingItems: pendingItems.items,
    };
  }

  async listCountItems(
    inventoryId: string,
    search?: string,
    status?: CountStatus,
    take = 100,
    skip = 0,
  ) {
    const where: Prisma.InventoryCountItemWhereInput = {
      inventoryBatchId: inventoryId,
      ...(status ? { status } : {}),
      ...(this.buildProductSearchWhere(search)
        ? { product: this.buildProductSearchWhere(search) }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.inventoryCountItem.findMany({
        where,
        include: { product: true },
        orderBy: [{ updatedAt: "desc" }],
        take,
        skip,
      }),
      this.prisma.inventoryCountItem.count({ where }),
    ]);

    return {
      total,
      take,
      skip,
      items: items.map((item) => ({
        id: item.id,
        countedQuantity: item.countedQuantity,
        manualAdjustmentQuantity: item.manualAdjustmentQuantity,
        adjustmentReason: item.adjustmentReason,
        status: item.status,
        updatedAt: item.updatedAt,
        product: {
          id: item.product.id,
          code: item.product.code,
          ean: item.product.ean,
          description: item.product.description,
        },
      })),
    };
  }

  async scanItem(inventoryId: string, dto: ScanItemDto) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      select: {
        id: true,
        status: true,
      },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const allowedStatuses: InventoryStatus[] = [
      InventoryStatus.OPEN,
      InventoryStatus.FIRST_RECOUNT,
      InventoryStatus.SECOND_RECOUNT,
    ];

    if (!allowedStatuses.includes(inventory.status)) {
      throw new BadRequestException(
        "Inventário não está disponível para contagem.",
      );
    }

    const quantityDelta = Math.max(0, dto.quantityDelta ?? dto.quantity ?? 1);

    const normalized = dto.codeOrEan?.trim() || dto.barcode?.trim();

    const product = dto.productId
      ? await this.prisma.product.findUnique({
          where: { id: dto.productId },
          select: {
            id: true,
            code: true,
            ean: true,
            description: true,
          },
        })
      : await this.prisma.product.findFirst({
          where: {
            OR: [{ code: normalized }, { ean: normalized }],
          },
          select: {
            id: true,
            code: true,
            ean: true,
            description: true,
          },
        });

    if (!product) {
      throw new NotFoundException(
        "Produto não encontrado para o código/EAN informado.",
      );
    }

    const scopeItem = await this.prisma.inventoryScopeItem.findUnique({
      where: {
        inventoryBatchId_productId: {
          inventoryBatchId: inventoryId,
          productId: product.id,
        },
      },
      select: {
        id: true,
      },
    });

    const status = !scopeItem
      ? CountStatus.OUT_OF_SCOPE
      : inventory.status === InventoryStatus.OPEN
        ? CountStatus.COUNTED
        : CountStatus.RECOUNTED;

    const now = new Date();

    await this.prisma.inventoryCountItem.upsert({
      where: {
        inventoryBatchId_productId: {
          inventoryBatchId: inventoryId,
          productId: product.id,
        },
      },

      update: {
        countedQuantity: {
          increment: quantityDelta,
        },

        lastScannedAt: now,
        lastScannedBy: dto.userId,
        status,
      },

      create: {
        inventoryBatchId: inventoryId,
        productId: product.id,

        countedQuantity: quantityDelta,

        lastScannedAt: now,
        lastScannedBy: dto.userId,

        status,
      },
    });

    await this.prisma.inventoryScanLog.create({
      data: {
        inventoryBatchId: inventoryId,
        productId: product.id,

        eanRead: normalized ?? product.ean ?? undefined,

        actionType:
          inventory.status === InventoryStatus.OPEN
            ? ScanActionType.SCAN
            : ScanActionType.RECOUNT,

        quantityDelta,

        deviceId: dto.deviceId,
        userId: dto.userId,
      },
    });

    const updatedItem = await this.prisma.inventoryCountItem.findUnique({
      where: {
        inventoryBatchId_productId: {
          inventoryBatchId: inventoryId,
          productId: product.id,
        },
      },
    });

    return {
      inventoryId,

      product: {
        id: product.id,
        code: product.code,
        ean: product.ean,
        description: product.description,
      },

      countItem: {
        countedQuantity: updatedItem?.countedQuantity ?? 0,

        status: updatedItem?.status ?? status,
      },

      inScope: Boolean(scopeItem),
      outOfScope: !scopeItem,
    };
  }

  async closeInventory(inventoryId: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    if (inventory.status === InventoryStatus.FINISHED) {
      throw new BadRequestException("Inventário já foi exportado.");
    }

    return this.prisma.inventoryBatch.update({
      where: { id: inventoryId },
      data: {
        status: InventoryStatus.CLOSED,
        closedAt: new Date(),
      },
    });
  }

  async exportInventoryTxt(inventoryId: string, generatedBy: string) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
      include: {
        store: true,
        countItems: {
          include: { product: true },
          orderBy: {
            product: { code: "asc" },
          },
        },
      },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    if (!inventory.countItems.length) {
      throw new BadRequestException(
        "Não há itens contados para gerar o arquivo TXT.",
      );
    }

    const lines = inventory.countItems.map((item) =>
      this.formatInventoryLine(
        inventory.store.code,
        item.product.code,
        item.countedQuantity,
      ),
    );

    const fileContent = lines.join("\n");
    const fileName = `inventario-${inventory.inventoryCode}.txt`;

    const exportRow = await this.prisma.inventoryExport.create({
      data: {
        inventoryBatchId: inventory.id,
        fileName,
        fileContent,
        generatedBy,
        layoutVersion: "1.0",
      },
    });

    await this.prisma.inventoryBatch.update({
      where: { id: inventory.id },
      data: {
        status: InventoryStatus.FINISHED,
        closedAt: inventory.closedAt ?? new Date(),
      },
    });

    return {
      exportId: exportRow.id,
      inventoryId: inventory.id,
      inventoryCode: inventory.inventoryCode,
      fileName,
      lineCount: lines.length,
      fileContent,
    };
  }

  async scanItemsBatch(
  inventoryId: string,
  payload: {
    userId: string;
    deviceId?: string;

    scans: Array<{
      productId: string;
      quantityDelta: number;
    }>;
  },
) {
  const inventory = await this.prisma.inventoryBatch.findUnique({
    where: {
      id: inventoryId,
    },

    select: {
      id: true,
      status: true,
    },
  });

  if (!inventory) {
    throw new NotFoundException(
      "Inventário não encontrado.",
    );
  }

  const allowedStatuses: InventoryStatus[] = [
    InventoryStatus.OPEN,
    InventoryStatus.FIRST_RECOUNT,
    InventoryStatus.SECOND_RECOUNT,
  ];

  if (!allowedStatuses.includes(inventory.status)) {
    throw new BadRequestException(
      "Inventário não disponível para contagem.",
    );
  }

  if (!payload.scans.length) {
    return {
      success: true,
      processed: 0,
    };
  }

  const grouped = new Map<
    string,
    number
  >();

  for (const scan of payload.scans) {
    const current =
      grouped.get(scan.productId) || 0;

    grouped.set(
      scan.productId,
      current + Math.max(0, scan.quantityDelta || 1),
    );
  }

  const productIds = [...grouped.keys()];

  const products = await this.prisma.product.findMany({
    where: {
      id: {
        in: productIds,
      },
    },

    select: {
      id: true,
      code: true,
      ean: true,
      description: true,
    },
  });

  const productMap = new Map(
    products.map((p) => [p.id, p]),
  );

  const scopeItems =
    await this.prisma.inventoryScopeItem.findMany({
      where: {
        inventoryBatchId: inventoryId,

        productId: {
          in: productIds,
        },
      },

      select: {
        productId: true,
      },
    });

  const scopeSet = new Set(
    scopeItems.map((s) => s.productId),
  );

  const now = new Date();

  await this.prisma.$transaction(async (tx) => {
    for (const [productId, quantity] of grouped) {
      const inScope =
        scopeSet.has(productId);

      const status = !inScope
        ? CountStatus.OUT_OF_SCOPE
        : inventory.status ===
            InventoryStatus.OPEN
          ? CountStatus.COUNTED
          : CountStatus.RECOUNTED;

      await tx.inventoryCountItem.upsert({
        where: {
          inventoryBatchId_productId: {
            inventoryBatchId: inventoryId,
            productId,
          },
        },

        update: {
          countedQuantity: {
            increment: quantity,
          },

          lastScannedAt: now,
          lastScannedBy: payload.userId,

          status,
        },

        create: {
          inventoryBatchId: inventoryId,
          productId,

          countedQuantity: quantity,

          lastScannedAt: now,
          lastScannedBy: payload.userId,

          status,
        },
      });
    }

    await tx.inventoryScanLog.createMany({
      data: payload.scans.map((scan) => {
        const product =
          productMap.get(scan.productId);

        return {
          inventoryBatchId: inventoryId,

          productId: scan.productId,

          eanRead:
            product?.ean || undefined,

          actionType:
            inventory.status ===
            InventoryStatus.OPEN
              ? ScanActionType.SCAN
              : ScanActionType.RECOUNT,

          quantityDelta: Math.max(
            0,
            scan.quantityDelta || 1,
          ),

          deviceId: payload.deviceId,

          userId: payload.userId,
        };
      }),
    });
  });

  return {
    success: true,
    processed: payload.scans.length,
    groupedProducts: grouped.size,
  };
}

  async getLatestExport(inventoryId: string) {
    const exportRow = await this.prisma.inventoryExport.findFirst({
      where: { inventoryBatchId: inventoryId },
      orderBy: { generatedAt: "desc" },
    });

    if (!exportRow) {
      throw new NotFoundException(
        "Nenhum arquivo de exportação encontrado para este inventário.",
      );
    }

    return exportRow;
  }

  async markManualAdjustment(
    inventoryId: string,
    productId: string,
    dto: ManualAdjustmentDto,
  ) {
    const inventory = await this.prisma.inventoryBatch.findUnique({
      where: { id: inventoryId },
    });

    if (!inventory) {
      throw new NotFoundException("Inventário não encontrado.");
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
    });
    if (!product) {
      throw new NotFoundException("Produto não encontrado.");
    }

    const countItem = await this.prisma.inventoryCountItem.upsert({
      where: {
        inventoryBatchId_productId: {
          inventoryBatchId: inventoryId,
          productId,
        },
      },
      update: {
        countedQuantity: dto.quantity,
        manualAdjustmentQuantity: dto.quantity,
        adjustmentReason: dto.reason,
        status: CountStatus.ADJUSTED,
        lastScannedAt: new Date(),
        lastScannedBy: dto.userId,
      },
      create: {
        inventoryBatchId: inventoryId,
        productId,
        countedQuantity: dto.quantity,
        manualAdjustmentQuantity: dto.quantity,
        adjustmentReason: dto.reason,
        status: CountStatus.ADJUSTED,
        lastScannedAt: new Date(),
        lastScannedBy: dto.userId,
      },
      include: { product: true },
    });

    await this.prisma.inventoryScanLog.create({
      data: {
        inventoryBatchId: inventoryId,
        productId,
        eanRead: product.ean ?? undefined,
        actionType: ScanActionType.MANUAL_ADJUSTMENT,
        quantityDelta: dto.quantity,
        userId: dto.userId,
        deviceId: dto.deviceId,
      },
    });

    return {
      id: countItem.id,
      countedQuantity: countItem.countedQuantity,
      manualAdjustmentQuantity: countItem.manualAdjustmentQuantity,
      adjustmentReason: countItem.adjustmentReason,
      status: countItem.status,
      product: {
        id: countItem.product.id,
        code: countItem.product.code,
        ean: countItem.product.ean,
        description: countItem.product.description,
      },
    };
  }
}
