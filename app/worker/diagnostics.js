// A bounded source connectivity check. No visitor data, signed streams or cookies.
export async function probeBilibili(env) {
  if (!env.BUCKET) return;
  const name = "diagnostics/bilibili-v031";
  const claimed = await env.BUCKET.put(
    name,
    JSON.stringify({ startedAt: Date.now() }),
    { onlyIf: new Headers({ "If-None-Match": "*" }) },
  );
  if (!claimed) return;
  const targets = [
    [
      "api-view",
      "https://api.bilibili.com/x/web-interface/view?bvid=BV1GQgg6yEy5",
    ],
    ["web-page", "https://www.bilibili.com/video/BV1GQgg6yEy5/"],
    [
      "player-page",
      "https://player.bilibili.com/player.html?bvid=BV1GQgg6yEy5",
    ],
  ];
  const results = await Promise.all(
    targets.map(async ([name, url]) => {
      try {
        const r = await fetch(url, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
            Referer: "https://www.bilibili.com/",
          },
          signal: AbortSignal.timeout(12000),
          redirect: "manual",
        });
        const info = {
          name,
          status: r.status,
          server: r.headers.get("server"),
          type: r.headers.get("content-type"),
        };
        if (name === "api-view" && info.type?.includes("application/json")) {
          try {
            const data = await r.json();
            info.code = data.code;
            info.message = String(data.message || "").slice(0, 120);
          } catch {}
        } else await r.body?.cancel();
        return info;
      } catch {
        return { name, error: "connection-failed" };
      }
    }),
  );
  console.log("bilibili-connectivity", JSON.stringify(results));
  await env.BUCKET.put(
    name,
    JSON.stringify({ checkedAt: Date.now(), results }),
  );
}
