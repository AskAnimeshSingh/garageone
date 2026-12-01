import { Module } from '@nestjs/common';
import { RolesModule } from '../roles/roles.module';
import { SystemModule } from '../system/system.module';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';

@Module({
  imports: [RolesModule, SystemModule],
  controllers: [PlatformController],
  providers: [PlatformService],
  exports: [PlatformService],
})
export class PlatformModule {}
