import { Module } from '@nestjs/common';
import { RealtimeModule } from '../realtime/realtime.module';
import { PartsController } from './parts.controller';
import { PartsService } from './parts.service';

@Module({
  imports: [RealtimeModule],
  controllers: [PartsController],
  providers: [PartsService],
})
export class PartsModule {}
