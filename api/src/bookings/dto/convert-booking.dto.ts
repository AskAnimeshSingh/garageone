import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class ConvertBookingDto {
  @IsString()
  paymentType!: string;

  @IsOptional()
  @IsBoolean()
  customerWaiting?: boolean;
}
