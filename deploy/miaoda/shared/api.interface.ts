export interface ResolveMediaRequest { url: string; }
export interface MediaQuery { p?: number; url?: string; refresh?: string; }
export interface MediaHealth { ok: boolean; runtime?: string; chunkBytes?: number; portableGrants?: boolean; anonymousVisitor?: {ready:boolean;status:number}; }
export interface MediaMetadata {
  bvid?: string; page?: number; cid?: number; provider?: string;
  sourceId?: string; videoId?: string; source: string; title: string;
  author?: string; duration?: number; cover?: string | null;
  choices?: Array<{videoId:string;title:string;date:string;source:string;locked:boolean}>;
}
export interface MediaPlayback { url: string; duration?: number; quality?: number | string; type?: string; }
