import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, IsUUID, Min, ValidateNested, ArrayMinSize } from 'class-validator';

export class CreateInventoryDto {
  @IsUUID('4', { message: 'O ID da loja (storeId) deve ser um UUID válido.' })
  storeId!: string;

  @IsOptional()
  @IsString()
  expectedFileName?: string;

  @IsOptional()
  @IsUUID('4')
  openedByUserId?: string;

  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1, { message: 'Informe pelo menos um e-mail de operador.' })
  teamEmails!: string[];
}

export class ImportScopeItemDto {
  @IsString()
  productCode!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  expectedQuantity!: number;
}

export class ImportScopeDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ImportScopeItemDto)
  items!: ImportScopeItemDto[];
}

export class ScanProductDto {
  @IsString()
  barcode!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @IsString()
  deviceId?: string;
}

export class ManualAdjustmentDto {
  @IsString()
  barcode!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  quantity!: number;

  @IsString()
  reason!: string;
}
