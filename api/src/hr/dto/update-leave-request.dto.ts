import { IsOptional, IsString } from 'class-validator';

export class UpdateLeaveRequestDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
