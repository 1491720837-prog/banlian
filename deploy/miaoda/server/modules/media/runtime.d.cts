import type { RequestHandler } from 'express';
export function createApp(options:{serveClient:boolean;mediaChunkBytes:number;dataDir:string}):RequestHandler;
export function configureSourceTransport(transport:(url:string|URL,options?:RequestInit)=>Promise<Response>):void;
