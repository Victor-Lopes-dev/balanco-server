import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { PrismaService } from "../../config/prisma.service";

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(search?: string) {
    return this.prisma.product.findMany({
      where: search
        ? {
            OR: [
              { code: { contains: search, mode: "insensitive" } },
              { ean: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: [{ code: "asc" }],
    });
  }
}

interface ApiProduto {
  produto: string;
  descricao: string;
  quantidade: number;
}

interface ApiBarra {
  barras: string;
  produto: string;
}

@Injectable()
export class ProductSyncService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductSyncService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap() {
    this.logger.log("Iniciando rotina de sincronização de produtos...");

    this.syncProducts().catch((error) => {
      this.logger.error("Erro fatal na sincronização de produtos", error);
    });
  }

  async syncProducts() {
    try {
      this.logger.log("Buscando produtos...");

      const [responseProdutos, responseBarras] = await Promise.all([
        fetch("https://portal.farmaponte.com.br/api/inventario/produtos.php"),
        fetch("https://portal.farmaponte.com.br/api/inventario/barras.php"),
      ]);

      if (!responseProdutos.ok || !responseBarras.ok) {
        throw new Error("Erro ao consultar APIs.");
      }

      const produtosApi: ApiProduto[] = await responseProdutos.json();
      const barrasApi: ApiBarra[] = await responseBarras.json();

      this.logger.log(`Produtos recebidos: ${produtosApi.length}`);

      const barrasMap = new Map<string, string>();

      for (const barra of barrasApi) {
        if (!barrasMap.has(barra.produto)) {
          barrasMap.set(barra.produto, barra.barras);
        }
      }

      const existingProducts = await this.prisma.$queryRaw<
        Array<{
          code: string;
          ean: string | null;
          description: string;
          active: boolean;
        }>
      >`SELECT code, ean, description, active FROM "Product"`;

      const existingMap = new Map(existingProducts.map((p) => [p.code, p]));

      const inserts: any[] = [];
      const updates: any[] = [];

      for (const item of produtosApi) {
        const existing = existingMap.get(item.produto);

        const ean = barrasMap.get(item.produto) || null;

        const active = !item.descricao.toUpperCase().includes("INATIVO");

        if (!existing) {
          inserts.push({
            code: item.produto,
            description: item.descricao,
            ean,
            active,
          });

          continue;
        }

        const changed =
          existing.description !== item.descricao ||
          existing.ean !== ean ||
          existing.active !== active;

        if (changed) {
          updates.push({
            code: item.produto,
            description: item.descricao,
            ean,
            active,
          });
        }
      }

      this.logger.log(
        `Novos: ${inserts.length} | Atualizações: ${updates.length}`,
      );

      const chunkSize = 5000;

      for (let i = 0; i < inserts.length; i += chunkSize) {
        const chunk = inserts.slice(i, i + chunkSize);

        await this.prisma.product.createMany({
          data: chunk,
          skipDuplicates: true,
        });

        this.logger.log(
          `INSERT ${Math.min(i + chunkSize, inserts.length)}/${inserts.length}`,
        );
      }

      for (let i = 0; i < updates.length; i += chunkSize) {
        const chunk = updates.slice(i, i + chunkSize);

        await this.prisma.$transaction(
          chunk.map((item) =>
            this.prisma.product.update({
              where: {
                code: item.code,
              },
              data: {
                description: item.description,
                ean: item.ean,
                active: item.active,
              },
            }),
          ),
        );

        this.logger.log(
          `UPDATE ${Math.min(i + chunkSize, updates.length)}/${updates.length}`,
        );
      }

      this.logger.log("✅ Sincronização concluída!");
    } catch (error) {
      this.logger.error("Erro ao sincronizar produtos", error);
    }
  }
}
