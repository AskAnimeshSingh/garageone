import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreatePartDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  partNumber!: string;

  @IsNumber()
  @Min(0)
  purchasePrice!: number;

  @IsOptional()
  @IsNumber()
  profitPercent?: number;

  @IsOptional()
  @IsNumber()
  profitAmount?: number;

  @IsOptional()
  @IsNumber()
  sellingPrice?: number;

  @IsOptional()
  @IsString()
  supplierId?: string;

  @IsOptional()
  @IsNumber()
  minReorderQty?: number;

  @IsOptional()
  @IsNumber()
  quantity?: number;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  barcode?: string;

  @IsOptional()
  @IsString()
  unit?: string;

  @IsOptional()
  @IsNumber()
  taxRate?: number;

  @IsOptional()
  @IsString()
  binLocation?: string;

  @IsOptional()
  @IsBoolean()
  serialTracked?: boolean;

  @IsOptional()
  @IsBoolean()
  batchTracked?: boolean;

  @IsOptional()
  @IsNumber()
  maxStock?: number;
}
