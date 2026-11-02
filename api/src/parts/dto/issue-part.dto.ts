import { IsBoolean, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class IssuePartDto {
  @IsString()
  repairOrderId!: string;

  @IsOptional()
  @IsString()
  sparePartId?: string;

  @IsString()
  partNumber!: string;

  @IsString()
  partName!: string;

  @IsNumber()
  @Min(0.01)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitCost!: number;

  @IsOptional()
  @IsBoolean()
  fromInventory?: boolean;
}
