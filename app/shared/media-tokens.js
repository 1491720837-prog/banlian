import { base64url, unbase64url } from "./crypto.js";
import { publicUrl } from "../server/sources.mjs";
import { SourceError } from "../server/bilibili.mjs";
const encoder = new TextEncoder();
const keys = new Map();
async function key(secret) {
  if (!/^[a-f0-9]{64}$/.test(secret || ""))
    throw new SourceError("云端播放密钥尚未配置", 503);
  if (!keys.has(secret))
    keys.set(
      secret,
      crypto.subtle.importKey(
        "raw",
        Uint8Array.from(secret.match(/../g), (h) => parseInt(h, 16)),
        "AES-GCM",
        false,
        ["encrypt", "decrypt"],
      ),
    );
  return keys.get(secret);
}
export async function grant(input, secret, now = Date.now()) {
  const url = publicUrl(input).href;
  if (!/(^|\.)mgtv\.com$/.test(new URL(url).hostname))
    throw new SourceError("不支持这个播放域名");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder.encode(JSON.stringify({ url, expires: now + 10800000 }));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await key(secret),
      data,
    ),
  );
  const bytes = new Uint8Array(iv.length + encrypted.length);
  bytes.set(iv);
  bytes.set(encrypted, iv.length);
  return "/api/hls/" + base64url(bytes);
}
export async function source(token, secret, now = Date.now()) {
  if (!/^[\w-]{40,10000}$/.test(token))
    throw new SourceError("播放地址无效", 410);
  let value;
  try {
    const bytes = unbase64url(token);
    const decoded = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await key(secret),
      bytes.slice(12),
    );
    value = JSON.parse(new TextDecoder().decode(decoded));
  } catch {
    throw new SourceError("播放地址已失效，请重试", 410);
  }
  if (value.expires < now) throw new SourceError("播放地址已过期，请重试", 410);
  return publicUrl(value.url).href;
}
