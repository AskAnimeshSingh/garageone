import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { REPORT_CATALOG, type ReportType } from './report.types';

const REPORT_TYPES = REPORT_CATALOG.map((r) => r.type);

export class ReportQueryDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  advisorName?: string;

  @IsOptional()
  @IsString()
  serviceType?: string;

  @IsOptional()
  @IsString()
  paymentType?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  channel?: string;

  @IsOptional()
  @IsString()
  invoiceStatus?: string;

  @IsOptional()
  @IsString()
  customerStatus?: string;

  @IsOptional()
  @IsString()
  stage?: string;
}

export class ReportTypeParamDto {
  @IsIn(REPORT_TYPES)
  type!: ReportType;
}

export class ReportExportQueryDto extends ReportQueryDto {
  @IsIn(['pdf', 'xlsx', 'excel'])
  format!: 'pdf' | 'xlsx' | 'excel';
}
