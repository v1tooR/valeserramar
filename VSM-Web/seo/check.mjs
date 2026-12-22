import { strict as assert } from "node:assert";
import fs from "node:fs";
const site = "https://portal.valeserraemar.com.br",
  root = process.argv[2] || "http://127.0.0.1:4173";
const { dates } = JSON.parse(fs.readFileSync("dist/client/.seo-pack"));
const paths = Object.keys(dates),
  titles = new Set(),
  desc = new Set(),
  links = new Map(),
  sitemap = new Set(),
  alerts = [];
const loc = (s) =>
  [...s.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => {
    assert.ok(m[1].startsWith(site + "/"));
    return new URL(m[1]).pathname;
  });
async function get(path, code = 200) {
  const r = await fetch(root + path, {
    redirect: "manual",
    signal: AbortSignal.timeout(20000),
  });
  assert.equal(r.status, code, path + " HTTP " + r.status);
  return r;
}
for (const path of loc(await (await get("/sitemap.xml")).text())) {
  const xml = await (await get(path)).text();
  for (const link of loc(xml)) {
    assert.ok(Object.hasOwn(dates, link) && !sitemap.has(link), link);
    assert.ok(xml.includes("<lastmod>" + dates[link].modified + "</lastmod>"));
    sitemap.add(link);
  }
}
for (const path of paths) {
  const html = await (await get(path)).text();
  assert.equal(html.match(/<h1\b/g)?.length, 1, path);
  assert.ok(html.includes('rel="canonical" href="' + site + path + '"'), path);
  const t = html.match(/<title>(.+?)<\/title>/)[1],
    d = html.match(/name="description" content="(.+?)"/)[1];
  if (titles.has(t) || desc.has(d)) alerts.push("Metadado repetido " + path);
  titles.add(t);
  desc.add(d);
  assert.equal(sitemap.has(path), !html.includes('content="noindex'), path);
  const j = JSON.parse(
    html.match(/type="application\/ld\+json">(.+?)<\/script>/s)[1],
  );
  assert.ok(
    j["@graph"].some(
      (x) => x["@type"] === (path === "/" ? "WebSite" : "BreadcrumbList"),
    ),
    path,
  );
  const cover = new URL(html.match(/property="og:image" content="([^"]+)"/)[1]);
  assert.equal(cover.origin, site);
  const buf = Buffer.from(await (await get(cover.pathname)).arrayBuffer());
  const offset = buf.indexOf(Buffer.from([255, 192]));
  assert.ok(
    offset > 0 &&
      buf.readUInt16BE(offset + 5) === 630 &&
      buf.readUInt16BE(offset + 7) === 1200,
    path,
  );
  const next = [...html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)]
    .map((x) => x[1].split("#")[0])
    .filter(
      (x) => !["/privacidade", "/termos", "/creditos-fotos.html"].includes(x),
    );
  for (const href of next)
    assert.ok(Object.hasOwn(dates, href), path + " → " + href);
  links.set(path, next);
}
const seen = new Set(["/"]);
for (const path of seen) for (const link of links.get(path)) seen.add(link);
assert.equal(seen.size, paths.length, "Página órfã");
for (const path of [
  "/index.html",
  "/CACAPAVA/",
  "/ca%C3%A7apava",
  "/privacidade",
  "/termos",
])
  await get(path, 301);
assert.ok(
  (await (await get("/nao-existe-vsm-404", 404)).text()).includes(
    "Página não encontrada",
  ),
);
assert.ok(
  (await get("/cacapava?q=teste")).headers
    .get("x-robots-tag")
    .includes("noindex"),
);
assert.ok(
  (await (await get("/busca?q=cacapava")).text()).includes('href="/cacapava"'),
);
assert.ok(
  (await (await get("/robots.txt")).text()).includes(site + "/sitemap.xml"),
);
for (const path of [
  "/vsm-metrics.js",
  "/mapa-v1/leaflet.js",
  "/mapa-v1/cluster.js",
  "/mapa-v1/leaflet.css",
  "/creditos-fotos.html",
])
  await get(path);
await get("/.seo-pack", 404);
console.log(
  JSON.stringify({
    data: new Date().toISOString(),
    paginas: paths.length,
    sitemap: sitemap.size,
    orfas: paths.length - seen.size,
    titulos: titles.size,
    descricoes: desc.size,
    avisos: alerts,
  }),
);
if (alerts.length) process.exitCode = 1;
