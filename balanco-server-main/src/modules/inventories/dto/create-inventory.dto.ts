import { IsOptional, IsString, IsUUID, IsArray, ArrayMinSize } from 'class-validator';

export class CreateInventoryDto {
  @IsUUID()
  storeId!: string;

  @IsOptional()
  @IsString()
  expectedFileName?: string;

  @IsOptional()
  @IsUUID()
  openedByUserId?: string;

  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1, { message: 'Informe pelo menos um e-mail de operador.' })
  teamEmails!: string[];
}
