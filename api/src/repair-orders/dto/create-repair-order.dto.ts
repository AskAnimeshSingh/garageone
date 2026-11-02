import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { LaborLineDto, PartLineDto } from './line.dto';

export class CreateRepairOrderDto {
  @IsString()
  customerId!: string;

  @IsString()
  vehicleId!: string;

  @IsOptional()
  @IsString()
  bookingId?: string;

  @IsString()
  paymentType!: string;

  @IsOptional()
  @IsBoolean()
  customerWaiting?: boolean;

  @IsOptional()
  @IsString()
  status?: string;

  @IsString()
  advisorId!: string;

  @IsString()
  advisorName!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LaborLineDto)
  laborLines?: LaborLineDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PartLineDto)
  partLines?: PartLineDto[];

  @IsOptional()
  @IsNumber()
  discountPercent?: number;

  @IsOptional()
  @IsString()
  complaints?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  technicianIds?: string[];

  @IsOptional()
  @IsString()
  serviceType?: string;

  @IsOptional()
  @IsString()
  priority?: string;

  @IsOptional()
  @IsString()
  bayNumber?: string;

  @IsOptional()
  @IsInt()
  odometerIn?: number;

  @IsOptional()
  @IsInt()
  odometerOut?: number;

  @IsOptional()
  @IsString()
  fuelLevel?: string;

  @IsOptional()
  @IsString()
  promisedDeliveryAt?: string;

  @IsOptional()
  @IsString()
  internalNotes?: string;

  @IsOptional()
  @IsString()
  checkInNotes?: string;

  @IsOptional()
  @IsBoolean()
  isWarranty?: boolean;

  @IsOptional()
  @IsBoolean()
  isBackJob?: boolean;

  @IsOptional()
  @IsInt()
  serviceReminderMonths?: number;
}
