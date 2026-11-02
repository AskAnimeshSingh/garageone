import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

class InspectionItemDto {
  @IsString()
  area!: string;

  @IsString()
  level!: string;

  @IsOptional()
  @IsString()
  comments?: string;
}

export class CreateInspectionDto {
  @IsString()
  repairOrderId!: string;

  @IsString()
  customerId!: string;

  @IsString()
  vehicleId!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectionItemDto)
  items?: InspectionItemDto[];

  @IsOptional()
  @IsString()
  complaints?: string;

  @IsOptional()
  @IsString()
  mediaNotes?: string;

  @IsOptional()
  @IsBoolean()
  signed?: boolean;

  @IsString()
  creatorName!: string;

  @IsOptional()
  @IsInt()
  odometerKm?: number;

  @IsOptional()
  @IsString()
  fuelLevel?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sharedVia?: string[];
}
