import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";
const permutation = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40, 61,
  26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11, 36,
  20, 34, 44, 52,
];
export function mixinKey(img, sub) {
  const part = (url) => new URL(url).pathname.split("/").pop().split(".")[0];
  const raw = part(img) + part(sub);
  if (!/^[a-f0-9]{64}$/i.test(raw)) throw new Error("Invalid public WBI key");
  return permutation
    .map((i) => raw[i])
    .join("")
    .slice(0, 32);
}
export function signWbi(input, key, timestamp = Math.round(Date.now() / 1000)) {
  const values = { ...input, wts: timestamp };
  const params = Object.fromEntries(
    Object.keys(values)
      .sort()
      .map((k) => [k, String(values[k]).replace(/[!'()*]/g, "")]),
  );
  const query = new URLSearchParams(params).toString();
  return {
    ...params,
    w_rid: bytesToHex(md5(new TextEncoder().encode(query + key))),
  };
}
