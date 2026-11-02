import { IsInt, IsOptional, IsString } from 'class-validator';

export class CreateBookingDto {
  @IsString()
  customerId!: string;

  @IsString()
  vehicleId!: string;

  @IsString()
  date!: string;

  @IsString()
  time!: string;

  @IsString()
  advisorId!: string;

  @IsString()
  advisorName!: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  serviceType?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @IsInt()
  estimatedDurationMin?: number;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsInt()
  odometerKm?: number;

  @IsOptional()
  @IsString()
  bayNumber?: string;

  @IsOptional()
  @IsString()
  contactPhone?: string;
}
