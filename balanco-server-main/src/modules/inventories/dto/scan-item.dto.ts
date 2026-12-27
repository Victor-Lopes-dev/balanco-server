import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class ScanItemDto {
  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsString()
  codeOrEan?: string;

  @IsOptional()
  @IsString()
  barcode?: string;

  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsString()
  deviceId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantityDelta?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}
