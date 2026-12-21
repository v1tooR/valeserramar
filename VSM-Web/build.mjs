import { execFileSync } from "node:child_process";
import fs from "node:fs";
process.env.EXPO_PUBLIC_API_URL ||= "/vsm-api";
execFileSync(
  process.execPath,
  [
    "node_modules/expo/bin/cli",
    "export",
    "--output-dir", "dist/client",
    "--platform",
    "web",
    "--max-workers",
    "4",
  ],
  { stdio: "inherit" },
);
const file = "dist/client/index.html";
fs.writeFileSync(
  file,
  fs
    .readFileSync(file, "utf8")
    .replace('lang="en"', 'lang="pt-BR"')
    .replace(
      "</head>",
      '<link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/guia.css"><meta name="theme-color" content="#075448"></head>',
    )
    .replace(
      "You need to enable JavaScript to run this app.",
      "Ative o JavaScript para abrir o guia.",
    ),
);
