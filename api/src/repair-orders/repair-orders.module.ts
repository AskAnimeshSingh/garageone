import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { RepairOrdersController } from './repair-orders.controller';
import { RepairOrdersService } from './repair-orders.service';

@Module({
  imports: [RealtimeModule, AccountingModule],
  controllers: [RepairOrdersController],
  providers: [RepairOrdersService],
})
export class RepairOrdersModule {}
