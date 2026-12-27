import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class ManualAdjustmentDto {
  @IsInt()
  @Min(0)
  quantity!: number;

  @IsString()
  reason!: string;

  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsString()
  deviceId?: string;
}
