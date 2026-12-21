import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { gateway } from "./gateway.mjs";
const root = resolve("dist/client");
const mime = {
  ".html": "text/html;charset=utf-8",
  ".js": "application/javascript",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".css": "text/css",
  ".ttf": "font/ttf",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
};
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/vsm-api/")) {
      const reply = await gateway(
        new Request(url, {
          method: req.method,
          headers: req.headers,
          body: req.method === "GET" ? null : req,
          duplex: "half",
        }),
      );
      res.writeHead(reply.status, Object.fromEntries(reply.headers));
      res.end(Buffer.from(await reply.arrayBuffer()));
      return;
    }
    const file = resolve(
      root,
      "." +
        (url.pathname === "/"
          ? "/index.html"
          : decodeURIComponent(url.pathname)),
    );
    if (!file.startsWith(root + sep) || !mime[extname(file)]) throw Error();
    const data = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[extname(file)] });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.argv.includes("--port") ? process.argv[process.argv.indexOf("--port")+1] : process.env.PORT || 4173), process.env.HOST || "127.0.0.1");
