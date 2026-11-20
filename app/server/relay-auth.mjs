import { timingSafeEqual } from "node:crypto";
export function relayAuth(key) {
  if (!/^[a-f0-9]{64}$/.test(key || ""))
    throw new Error("MEDIA_BACKEND_KEY must be 32 random bytes in hex");
  const expected = Buffer.from(key);
  return (req, res, next) => {
    const input = String(req.get("X-Banlian-Relay-Key") || "");
    if (
      !/^[a-f0-9]{64}$/.test(input) ||
      !timingSafeEqual(Buffer.from(input), expected)
    )
      return res.status(401).json({ error: "视频服务需要授权" });
    next();
  };
}
