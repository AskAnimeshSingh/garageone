import { IsOptional, IsString } from 'class-validator';

export class CreateLeaveRequestDto {
  @IsString()
  employeeId!: string;

  @IsString()
  type!: string;

  @IsString()
  startDate!: string;

  @IsString()
  endDate!: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
