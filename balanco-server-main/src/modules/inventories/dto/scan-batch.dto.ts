import {
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
  IsInt,
  Min,
} from "class-validator";

import { Type } from "class-transformer";

class ScanBatchItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(1)
  quantityDelta!: number;
}

export class ScanBatchDto {
  @IsString()
  userId!: string;

  @IsOptional()
  @IsString()
  deviceId?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ScanBatchItemDto)
  scans!: ScanBatchItemDto[];
}