import { Controller, Get, Post, Body, Req, Res, HttpCode } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
import type { ResolveMediaRequest } from '../../../shared/api.interface';
import { MediaService } from './media.service';
class ResolveMediaDto implements ResolveMediaRequest {
  @IsString() @MaxLength(4096) url!: string;
}
@Controller('openapi/media')
export class MediaOpenapiController {
  constructor(private readonly media: MediaService) {}
  @Get('health') health(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Post('resolve') @HttpCode(200) resolve(@Body() _body:ResolveMediaDto,@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Post('direct/playback') @HttpCode(200) directPlayback(@Body() _body:ResolveMediaDto,@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('direct') direct(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('playback/:bvid') playback(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('cover/:bvid') cover(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('stream/:bvid') stream(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('mango/playback/:id') mangoPlayback(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('mango/cover/:id') mangoCover(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
  @Get('hls/:token') hls(@Req() req:Request,@Res() res:Response):Promise<void>{return this.media.forward(req,res);}
}
