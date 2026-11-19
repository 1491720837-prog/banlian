import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Play } from "@phosphor-icons/react";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
await mkdir("public/icons", { recursive: true });
for (const size of [192, 512]) {
  const svg = renderToStaticMarkup(
    React.createElement(Play, {
      size: Math.round(size * 0.46),
      weight: "fill",
      color: "#181819",
    }),
  );
  await sharp({
    create: { width: size, height: size, channels: 4, background: "#ffb044" },
  })
    .composite([{ input: Buffer.from(svg), gravity: "centre" }])
    .png()
    .toFile(`public/icons/icon-${size}.png`);
}
