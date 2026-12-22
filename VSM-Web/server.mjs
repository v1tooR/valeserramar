import { publicResponse, negotiate } from "./seo/http.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { gateway } from "./gateway.mjs";
const root = resolve("dist/client");
const mime = {
  ".html": "text/html;charset=utf-8",
  ".js": "application/javascript",
  ".webp": "image/webp",
  ".txt": "text/plain;charset=utf-8",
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
    res.once("finish", () => {
      if (res.statusCode >= 400)
        console.warn("VSM_HTTP", res.statusCode, req.method);
    });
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
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405, { Allow: "GET, HEAD" });
      res.end();
      return;
    }
    try {
      if (await publicResponse(root, url, req, res)) return;
    } catch (error) {
      res.writeHead(error instanceof URIError ? 400 : 503, {
        "Cache-Control": "no-store",
        "Retry-After": "60",
      });
      res.end();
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
    const immutable = ["/fotos-v1/", "/_expo/static/", "/assets/"].some(
      (prefix) => url.pathname.startsWith(prefix),
    );
    const headers = {
      "Content-Type": mime[extname(file)],
      "Cache-Control": immutable
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    };
    let data;
    if ([".js", ".css"].includes(extname(file))) {
      headers.Vary = "Accept-Encoding";
      const encoding = negotiate(req.headers["accept-encoding"]);
      if (encoding) {
        const suffix = encoding === "br" ? ".br" : ".gz";
        try {
          data = await readFile(file + suffix);
          headers["Content-Encoding"] = encoding;
        } catch (error) {
          if (error.code !== "ENOENT") throw error;
        }
      }
    }
    data ??= await readFile(file);
    res.writeHead(200, { ...headers, "Content-Length": data.length });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(
  Number(
    process.argv.includes("--port")
      ? process.argv[process.argv.indexOf("--port") + 1]
      : process.env.PORT || 4173,
  ),
  process.env.HOST || "127.0.0.1",
);
