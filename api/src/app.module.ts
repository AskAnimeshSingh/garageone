import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { AccountingModule } from './accounting/accounting.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { BookingsModule } from './bookings/bookings.module';
import { CrmModule } from './crm/crm.module';
import { CustomerAppModule } from './customer-app/customer-app.module';
import { CustomersModule } from './customers/customers.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { EstimationsModule } from './estimations/estimations.module';
import { HrModule } from './hr/hr.module';
import { InspectionsModule } from './inspections/inspections.module';
import { PartsModule } from './parts/parts.module';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { PlanFeatureGuard } from './common/guards/plan-feature.guard';
import { AuditInterceptor } from './common/interceptors/audit.interceptor';
import { WorkshopScopeInterceptor } from './common/interceptors/workshop-scope.interceptor';
import { AuditLogsModule } from './audit-logs/audit-logs.module';
import { ReportsModule } from './reports/reports.module';
import { PlatformModule } from './platform/platform.module';
import { MediaModule } from './media/media.module';
import { SystemModule } from './system/system.module';
import { InboxModule } from './inbox/inbox.module';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RepairOrdersModule } from './repair-orders/repair-orders.module';
import { RolesModule } from './roles/roles.module';
import { TechniciansModule } from './technicians/technicians.module';
import { UsersModule } from './users/users.module';
import { VehiclesModule } from './vehicles/vehicles.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CustomerAppModule,
    UsersModule,
    RolesModule,
    CustomersModule,
    VehiclesModule,
    BookingsModule,
    RepairOrdersModule,
    EstimationsModule,
    InspectionsModule,
    TechniciansModule,
    DashboardModule,
    PartsModule,
    AccountingModule,
    HrModule,
    CrmModule,
    RealtimeModule,
    ReportsModule,
    AuditLogsModule,
    PlatformModule,
    MediaModule,
    SystemModule,
    InboxModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: PlanFeatureGuard },
    { provide: APP_INTERCEPTOR, useClass: WorkshopScopeInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}
