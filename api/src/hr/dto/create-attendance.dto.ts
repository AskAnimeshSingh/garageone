import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateAttendanceDto {
  @IsString()
  employeeId!: string;

  @IsString()
  date!: string;

  @IsOptional()
  @IsString()
  clockIn?: string;

  @IsOptional()
  @IsString()
  clockOut?: string;

  @IsOptional()
  @IsNumber()
  overtimeHours?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
