import { Injectable, Inject, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import type { Request, Response, RequestHandler } from 'express';
import * as runtime from './runtime.cjs';

@Injectable()
export class MediaService {
  private readonly handler: RequestHandler;
  private readonly logger: Logger = new Logger(MediaService.name);
  constructor(@Inject(HttpService) http: HttpService) {
    runtime.configureSourceTransport(async (url: string | URL, options?: RequestInit): Promise<globalThis.Response> => {
      try {
        const response = await http.axiosRef.request<Buffer>({
          url: String(url), method: options?.method || 'GET',
          headers: Object.fromEntries(new Headers(options?.headers)),
          responseType: 'arraybuffer', timeout: 25000,
          maxContentLength: 8 * 1024 * 1024, maxRedirects: 0,
          signal: options?.signal, validateStatus: ():boolean => true,
        });
        const bytes: Uint8Array<ArrayBuffer> = new Uint8Array(response.data);
        const headers: Headers = new Headers();
        for(const name of ['content-type','content-range','accept-ranges','location']) {
          const value: unknown = response.headers[name];
          if(typeof value === 'string') headers.set(name,value);
        }
        if (response.status >= 400) {
          let code:unknown;
          try { if(bytes.byteLength<64000)code=JSON.parse(Buffer.from(bytes).toString('utf8')).code; } catch {}
          this.logger.warn(JSON.stringify({event:'source-upstream',path:new URL(String(url)).pathname,status:response.status,code}));
        }
        headers.set('content-length',String(bytes.byteLength));
        return new globalThis.Response(bytes,{status:response.status,headers});
      } catch(error:unknown) {
        // Log the stack, without serializing Axios config or service credentials.
        this.logger.error('Public media source request failed',error instanceof Error?error.stack:undefined);
        throw error;
      }
    });
    this.handler = runtime.createApp({serveClient:false,mediaChunkBytes:2*1024*1024,dataDir:'/tmp/banlian-media'});
  }
  forward(req: Request,res: Response):Promise<void> {
    const original: string = req.url;
    const pathname: string = new URL(req.originalUrl, 'https://media.invalid').pathname;
    const prefix: number = pathname.indexOf('/openapi/media');
    if(prefix<0) throw new Error('Invalid media route');
    const search: string = new URL(req.originalUrl,'https://media.invalid').search;
    req.url='/api'+pathname.slice(prefix+'/openapi/media'.length)+search;
    return new Promise<void>((resolve,reject):void=>{
      const done=():void=>{req.url=original;resolve();};
      res.once('finish',done);res.once('close',done);
      this.handler(req,res,(error?:unknown):void=>{
        if(error){this.logger.error('Media request failed',error instanceof Error?error.stack:undefined);reject(error);}
        else if(!res.headersSent)res.status(404).json({error:'视频接口不存在'});
      });
    });
  }
}
