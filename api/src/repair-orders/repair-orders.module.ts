import { Module } from '@nestjs/common';
import { RealtimeModule } from '../realtime/realtime.module';
import { RepairOrdersController } from './repair-orders.controller';
import { RepairOrdersService } from './repair-orders.service';

@Module({
  imports: [RealtimeModule],
  controllers: [RepairOrdersController],
  providers: [RepairOrdersService],
})
export class RepairOrdersModule {}
