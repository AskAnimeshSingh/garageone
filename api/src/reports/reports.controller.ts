import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import {
  readBranchFilter,
  writeBranchId,
} from '../common/workshop-scope';
import {
  ReportExportQueryDto,
  ReportQueryDto,
} from './report-filters.dto';
import type { ReportType } from './report.types';
import { REPORT_CATALOG } from './report.types';
import { ReportsService } from './reports.service';

@Controller('reports')
@RequirePermissions('dashboard:view')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('catalog')
  catalog() {
    return this.reports.catalog();
  }

  @Get('operations')
  operations(@CurrentUser() user: RequestUser) {
    return this.reports.operations(readBranchFilter(user));
  }

  @Get(':type/export')
  async export(
    @CurrentUser() user: RequestUser,
    @Param('type') type: string,
    @Query() query: ReportExportQueryDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const reportType = this.assertKnownType(type);
    const { format, ...filters } = query;
    const file = await this.reports.export(
      readBranchFilter(user),
      reportType,
      format,
      filters,
    );
    res.setHeader('Content-Type', file.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.filename}"`,
    );
    return new StreamableFile(file.buffer);
  }

  @Get(':type')
  run(
    @CurrentUser() user: RequestUser,
    @Param('type') type: string,
    @Query() query: ReportQueryDto,
  ) {
    return this.reports.build(
      readBranchFilter(user),
      this.assertKnownType(type),
      query,
    );
  }

  private assertKnownType(type: string): ReportType {
    if (!REPORT_CATALOG.some((r) => r.type === type)) {
      throw new BadRequestException(`Unknown report type: ${type}`);
    }
    return type as ReportType;
  }
}
