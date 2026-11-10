import { IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpdateJobStatusDto {
  @IsString()
  status!: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  percentComplete?: number;

  /** Optional workshop note appended to internal notes on status change. */
  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  odometerOut?: number;
}
