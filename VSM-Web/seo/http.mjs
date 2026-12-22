import { readFile, stat } from "node:fs/promises";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
let snapshot;
async function load(root) {
  const file = root + "/.seo-pack";
  const st = await stat(file);
  const version = st.ino + ":" + st.mtimeMs;
  if (snapshot?.version === version) return snapshot;
  const { output, search } = JSON.parse(await readFile(file, "utf8"));
  if (!output?.["/"] || !output.missing) throw Error("SEO inválido");
  snapshot = { version, search, output, cache: new Map() };
  return snapshot;
}
export function negotiate(raw = "") {
  const choices = raw
    .toLowerCase()
    .split(",")
    .map((entry) => {
      const [type, q] = entry.trim().split(/\s*;\s*q\s*=\s*/);
      return [type, q === undefined ? 1 : Number(q)];
    });
  return choices
    .filter(([t, q]) => ["br", "gzip"].includes(t) && q > 0)
    .sort(
      (a, b) => b[1] - a[1] || Number(b[0] === "br") - Number(a[0] === "br"),
    )[0]?.[0];
}
export async function publicResponse(root, url, req, res) {
  const path = decodeURIComponent(url.pathname);
  const normalized =
    path
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\/{2,}/g, "/")
      .replace(/\/$/, "") || "/";
  const key = normalized === "/index.html" ? "/" : normalized;
  if (
    key !== "/" &&
    /\.[a-z0-9]+$/.test(key) &&
    !/^\/(robots\.txt|sitemap[-a-z]*\.xml|social\/(?:home|city|business|category|region)\.jpg)$/.test(
      key,
    )
  )
    return false;
  const redirects = {
    "/termos": "https://lp.valeserraemar.com.br/termos-de-uso.html",
    "/privacidade":
      "https://lp.valeserraemar.com.br/politica-de-privacidade.html",
    "/termos-de-uso": "/termos",
    "/politica-de-privacidade": "/privacidade",
  };
  if (Object.hasOwn(redirects, key)) {
    res.writeHead(301, { Location: redirects[key] });
    res.end();
    return true;
  }
  const { output, cache, search } = await load(root);
  const legacy = {
    "/social/home.jpg": "/",
    "/social/region.jpg": "/regiao/vale-do-paraiba",
    "/social/city.jpg": "/cacapava",
    "/social/category.jpg": "/cacapava/restaurantes",
    "/social/business.jpg": "/cacapava/restaurantes/kilomania-restaurante",
  };
  const image = output[legacy[key]]?.match(
    /property="og:image" content="([^"]+)"/,
  )?.[1];
  if (image) {
    res.writeHead(301, { Location: new URL(image).pathname });
    res.end();
    return true;
  }
  if (key === "/busca") {
    const clean = (x) =>
      x
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    const q = clean((url.searchParams.get("q") || "").slice(0, 90).trim());
    const esc = (x) =>
      x
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
    const found = q
      ? search
          .filter((x) =>
            q.split(/\s+/).every((w) => clean(x.join(" ")).includes(w)),
          )
          .slice(0, 60)
      : [];
    const rows = found
      .map(
        ([path, name, city]) =>
          '<a class="option" href="' +
          path +
          '">' +
          esc(name) +
          (city && !name.includes(city) ? " · " + esc(city) : "") +
          "</a>",
      )
      .join("");
    res.writeHead(200, {
      "Content-Type": "text/html;charset=utf-8",
      "X-Robots-Tag": "noindex, follow",
      "Cache-Control": "no-store",
    });
    res.end(
      '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Busca | Vale, Serra e Mar</title><link rel="stylesheet" href="/guia.css"><main class="portal guide-public"><section class="bound explore"><a href="/">Início</a><h1>Busca no guia</h1><form action="/busca"><input type="search" name="q" aria-label="Pesquisar no guia" required><button class="action">Buscar</button></form>' +
        (rows || "<p>Pesquise pelo nome ou pela cidade.</p>") +
        "</section></main></html>",
    );
    return true;
  }

  const ok = key !== "/missing" && Object.hasOwn(output, key);
  if (ok && key !== url.pathname) {
    res.writeHead(301, { Location: key + url.search });
    res.end();
    return true;
  }
  const record = ok ? key : "missing";
  const jpg = ok && key.endsWith(".jpg");
  const type = jpg
    ? "image/jpeg"
    : ok && key.endsWith(".xml")
      ? "application/xml"
      : ok && key.endsWith(".txt")
        ? "text/plain"
        : "text/html";
  const encoding = jpg ? undefined : negotiate(req.headers["accept-encoding"]);
  const headers = {
    "Content-Type": jpg ? type : type + "; charset=utf-8",
    "Cache-Control": ok ? "no-cache" : "no-store",
    Vary: "Accept-Encoding",
  };
  if (
    !ok ||
    ["q", "busca", "filtro", "page", "pagina"].some((k) =>
      url.searchParams.has(k),
    )
  )
    headers["X-Robots-Tag"] = "noindex, follow";
  if (encoding) headers["Content-Encoding"] = encoding;
  const id = record + "|" + encoding;
  if (!cache.has(id)) {
    let bytes = Buffer.from(output[record], jpg ? "base64" : "utf8");
    if (encoding === "br")
      bytes = brotliCompressSync(bytes, {
        params: { [constants.BROTLI_PARAM_QUALITY]: 4 },
      });
    if (encoding === "gzip") bytes = gzipSync(bytes);
    cache.set(id, bytes);
  }
  const data = cache.get(id);
  res.writeHead(ok ? 200 : 404, { ...headers, "Content-Length": data.length });
  res.end(req.method === "HEAD" ? undefined : data);
  return true;
}
