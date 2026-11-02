import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateVehicleDto {
  @IsString()
  customerId!: string;

  @IsString()
  @Length(17, 17)
  chassis!: string;

  @IsString()
  plateNumber!: string;

  @IsString()
  manufacturer!: string;

  @IsString()
  model!: string;

  @IsInt()
  @Min(1980)
  year!: number;

  @IsString()
  registrationDate!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preferences?: string[];

  @IsOptional()
  @IsInt()
  mileageKm?: number;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsString()
  fuelType?: string;

  @IsOptional()
  @IsString()
  transmission?: string;

  @IsOptional()
  @IsString()
  engineNumber?: string;

  @IsOptional()
  @IsInt()
  nextServiceDueKm?: number;

  @IsOptional()
  @IsString()
  nextServiceDueDate?: string;

  @IsOptional()
  @IsString()
  insuranceExpiry?: string;

  @IsOptional()
  @IsString()
  vinNotes?: string;
}
