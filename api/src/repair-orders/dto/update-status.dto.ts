import { IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateJobStatusDto {
  @IsString()
  status!: string;

  @IsOptional()
  @IsNumber()
  percentComplete?: number;
}
