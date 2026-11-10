import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermissions } from '../common/decorators/permissions.decorator';
import type { RequestUser } from '../auth/auth.types';
import { CreateAttendanceDto } from './dto/create-attendance.dto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { UpdateLeaveRequestDto } from './dto/update-leave-request.dto';
import { HrService } from './hr.service';

@Controller()
export class HrController {
  constructor(private readonly hr: HrService) {}

  @Get('employees')
  @RequirePermissions('hr:read')
  listEmployees(@CurrentUser() user: RequestUser) {
    return this.hr.listEmployees(user.branchId);
  }

  @Get('employees/:id')
  @RequirePermissions('hr:read')
  getEmployee(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.hr.getEmployee(user.branchId, id);
  }

  @Post('employees')
  @RequirePermissions('hr:write')
  createEmployee(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateEmployeeDto,
  ) {
    return this.hr.createEmployee(user.branchId, dto);
  }

  @Patch('employees/:id')
  @RequirePermissions('hr:write')
  updateEmployee(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
  ) {
    return this.hr.updateEmployee(user.branchId, id, dto);
  }

  @Get('attendance')
  @RequirePermissions('hr:read')
  listAttendance(@CurrentUser() user: RequestUser) {
    return this.hr.listAttendance(user.branchId);
  }

  @Post('attendance')
  @RequirePermissions('hr:write')
  createAttendance(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateAttendanceDto,
  ) {
    return this.hr.createAttendance(user.branchId, dto);
  }

  @Get('leave-requests')
  @RequirePermissions('hr:read')
  listLeave(@CurrentUser() user: RequestUser) {
    return this.hr.listLeaveRequests(user.branchId);
  }

  @Post('leave-requests')
  @RequirePermissions('hr:write')
  createLeave(
    @CurrentUser() user: RequestUser,
    @Body() dto: CreateLeaveRequestDto,
  ) {
    return this.hr.createLeaveRequest(user.branchId, dto);
  }

  @Patch('leave-requests/:id')
  @RequirePermissions('hr:write')
  updateLeave(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: UpdateLeaveRequestDto,
  ) {
    return this.hr.updateLeaveRequest(user.branchId, id, dto);
  }
}
