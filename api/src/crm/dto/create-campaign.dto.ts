import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateCampaignDto {
  @IsString()
  name!: string;

  @IsString()
  channel!: string;

  @IsString()
  message!: string;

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
