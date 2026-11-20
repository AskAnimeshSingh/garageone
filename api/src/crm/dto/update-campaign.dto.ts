import { IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateCampaignDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  channel?: string;

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  audience?: string;

  @IsOptional()
  @IsNumber()
  sentCount?: number;

  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  segmentFilter?: string;

  @IsOptional()
  @IsString()
  offerCode?: string;
}