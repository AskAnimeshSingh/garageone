import { IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class LaborLineDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  description!: string;

  @IsNumber()
  @Min(0)
  hours!: number;

  @IsNumber()
  @Min(0)
  rate!: number;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsString()
  laborCode?: string;

  @IsOptional()
  @IsString()
  serviceCategory?: string;
}

export class PartLineDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsString()
  partNumber!: string;

  @IsString()
  partName!: string;

  @IsNumber()
  @Min(0)
  qty!: number;

  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsOptional()
  @IsString()
  warehouseLocation?: string;
}
