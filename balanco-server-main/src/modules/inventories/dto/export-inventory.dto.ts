import { IsOptional, IsString, IsUUID } from 'class-validator';

export class ExportInventoryDto {
  @IsOptional()
  @IsString()
  generatedBy?: string;

  @IsOptional()
  @IsUUID()
  generatedByUserId?: string;
}
