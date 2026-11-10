import { IsInt, IsOptional, IsString } from 'class-validator';

export class UpdateBookingDto {
  @IsOptional()
  @IsString()
  customerId?: string;

  @IsOptional()
  @IsString()
  vehicleId?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  time?: string;

  @IsOptional()
  @IsString()
  advisorId?: string;

  @IsOptional()
  @IsString()
  advisorName?: string;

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
