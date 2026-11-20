import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { MediaOpenapiController } from './media.openapi.controller';
import { MediaService } from './media.service';
@Module({imports:[HttpModule],controllers:[MediaOpenapiController],providers:[MediaService]})
export class MediaModule {}
