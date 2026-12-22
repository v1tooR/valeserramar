import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const out = process.argv.includes("--stage") ? "dist/seo-next" : "dist/client";
process.env.EXPO_PUBLIC_API_URL ||= "/vsm-api";
execFileSync(
  process.execPath,
  [
    "node_modules/expo/bin/cli",
    "export",
    "--output-dir",
    out,
    "--platform",
    "web",
    "--max-workers",
    "4",
  ],
  { stdio: "inherit" },
);
const file = out + "/index.html";
fs.writeFileSync(
  file,
  fs
    .readFileSync(file, "utf8")
    .replace('lang="en"', 'lang="pt-BR"')
    .replace(
      "</head>",
      '<link rel="icon" href="/fotos-v1/favicon.png"><link rel="preload" as="image" href="/fotos-v1/litoral.webp" media="(min-width: 1024px)" fetchpriority="high"><link rel="stylesheet" href="/guia.css?v=seo1"><meta name="theme-color" content="#075448"></head>',
    )
    .replace(
      "You need to enable JavaScript to run this app.",
      "Ative o JavaScript para abrir o guia.",
    ),
);

fs.copyFileSync(file, out + "/.shell");
const { generate } = await import("./seo/generate.mjs");
await generate(out, true);

for (const path of fs.readdirSync(out, { recursive: true })) {
  if (!path.endsWith(".js") && !path.endsWith(".css")) continue;
  const target = out + "/" + path;
  const source = fs.readFileSync(target);
  fs.writeFileSync(
    target + ".br",
    brotliCompressSync(source, {
      params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
    }),
  );
  fs.writeFileSync(target + ".gz", gzipSync(source));
}
