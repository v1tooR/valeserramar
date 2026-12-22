import { directory, digest as code } from "./region.mjs";
import { metadata, graph } from "./meta.mjs";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createCanvas, loadImage, GlobalFonts } from "@napi-rs/canvas";
import { ui, render } from "./render.mjs";

const site = "https://portal.valeserraemar.com.br";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const text = (v) => (typeof v === "string" ? v.trim() : "");
async function readCatalog() {
  if (process.env.VSM_TEST_CATALOG)
    return JSON.parse(fs.readFileSync(process.env.VSM_TEST_CATALOG, "utf8"));
  const response = await fetch("https://api.valeserraemar.com.br/catalog", {
    signal: AbortSignal.timeout(15000),
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) throw Error("Catálogo HTTP " + response.status);
  return response.json();
}
function meta(title, description, path, og) {
  const url = site + path;
  const tags = [
    ["description", description],
    ["og:title", title],
    ["og:type", "website"],
    ["og:site_name", "Vale, Serra e Mar"],
    ["og:description", description],
    ["og:url", url],
    ["og:locale", "pt_BR"],
    ["og:image", site + og],
    ["og:image:width", "1200"],
    ["og:image:height", "630"],
    ["og:image:alt", title],
    ["twitter:card", "summary_large_image"],
    ["twitter:title", title],
    ["twitter:description", description],
    ["twitter:image", site + og],
    ["twitter:image:alt", title],
  ];
  return (
    "<title>" +
    esc(title) +
    '</title><link rel="canonical" href="' +
    url +
    '">' +
    tags
      .map(
        ([k, v]) =>
          "<meta " +
          (k.startsWith("og:") ? "property" : "name") +
          '="' +
          k +
          '" content="' +
          esc(v) +
          '">',
      )
      .join("")
  );
}
async function cover(heading, land) {
  const image = await loadImage("public/fotos-v1/" + land + ".webp");
  const logo = await loadImage("public/fotos-v1/marca.webp");
  const canvas = createCanvas(1200, 630),
    ctx = canvas.getContext("2d");
  const factor = Math.max(1200 / image.width, 630 / image.height);
  ctx.drawImage(
    image,
    (1200 - image.width * factor) / 2,
    (630 - image.height * factor) / 2,
    image.width * factor,
    image.height * factor,
  );
  const grad = ctx.createLinearGradient(0, 0, 0, 630);
  grad.addColorStop(0, "rgba(2,35,32,0.12)");
  grad.addColorStop(1, "rgba(2,35,32,0.94)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);
  ctx.fillStyle = "white";
  ctx.beginPath();
  ctx.roundRect(56, 48, 348, 126, 22);
  ctx.fill();
  const f = Math.min(300 / logo.width, 100 / logo.height);
  ctx.drawImage(
    logo,
    230 - (logo.width * f) / 2,
    111 - (logo.height * f) / 2,
    logo.width * f,
    logo.height * f,
  );
  ctx.fillStyle = "#c5f66a";
  ctx.font = "bold 28px Mont";
  ctx.fillText("VALE, SERRA E MAR", 60, 441);
  ctx.fillStyle = "white";
  ctx.font = "bold 72px Mont";
  ctx.fillText(heading, 56, 538, 1090);
  return canvas.toBuffer("image/jpeg", 87);
}
function xml(body, tag = "urlset") {
  return (
    '<?xml version="1.0" encoding="UTF-8"?><' +
    tag +
    ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    body +
    "</" +
    tag +
    ">"
  );
}
function maps(output, dates, pages) {
  const groups = {
    home: "inicio",
    region: "regioes",
    city: "cidades",
    category: "categorias",
    business: "negocios",
    event: "eventos",
    events: "eventos",
    bus: "onibus",
    buses: "onibus",
    places: "espacos-publicos",
    info: "institucional",
  };
  const idx = [];
  for (const type of new Set(Object.values(groups))) {
    const rows = pages.filter((p) => groups[p.kind] === type && !p.noindex);
    if (!rows.length) continue;
    const file = "/sitemap-" + type + ".xml";
    output[file] = xml(
      rows
        .map(
          (p) =>
            "<url><loc>" +
            site +
            p.path +
            "</loc><lastmod>" +
            dates[p.path].modified +
            "</lastmod></url>",
        )
        .join(""),
    );
    idx.push(
      "<sitemap><loc>" +
        site +
        file +
        "</loc><lastmod>" +
        rows
          .map((p) => dates[p.path].modified)
          .sort()
          .at(-1) +
        "</lastmod></sitemap>",
    );
  }
  output["/sitemap.xml"] = xml(idx.join(""), "sitemapindex");
  output["/robots.txt"] = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin/",
    "Disallow: /vsm-api/auth/",
    "Disallow: /vsm-api/me",
    "Disallow: /vsm-api/guest-sessions",
    "Sitemap: " + site + "/sitemap.xml",
    "",
  ].join("\n");
}
export async function generate(dir = "dist/client", building = false) {
  const shell = fs.readFileSync(dir + "/.shell", "utf8");
  const oldFile = "dist/client/.seo-pack";
  const old = fs.existsSync(oldFile)
    ? JSON.parse(fs.readFileSync(oldFile))
    : null;
  if (!building && old && old.build !== hash(shell))
    throw Error("Build diferente");
  const output = {},
    dates = {};
  const assets = fs.readdirSync(dir + "/assets", { recursive: true });
  const font = assets.find((n) => /Feather\.[0-9a-f]+\.ttf$/.test(n));
  const wave = assets.find((n) => /waves\.[0-9a-f]+\.webp$/.test(n));
  if (!font || !wave) throw Error("Recursos do Expo ausentes");
  if (building) {
    for (const name of ["vale", "serra", "litoral"]) {
      const source = await loadImage("public/fotos-v1/" + name + "-card.webp");
      const c = createCanvas(480, 320);
      c.getContext("2d").drawImage(source, 0, 0, 480, 320);
      fs.writeFileSync(
        dir + "/fotos-v1/" + name + "-480.webp",
        c.toBuffer("image/webp", 65),
      );
    }
    const leaflet = ui("src/maps/leafletBundle.ts"),
      cluster = ui("src/maps/leafletMarkerCluster.ts");
    fs.mkdirSync(dir + "/mapa-v1", { recursive: true });
    for (const [name, data] of Object.entries({
      "leaflet.css": leaflet.leafletCSS,
      "leaflet.js": leaflet.leafletJS,
      "cluster.js": cluster.leafletMarkerClusterJS,
    })) {
      fs.writeFileSync(dir + "/mapa-v1/" + name, data);
    }
  }
  GlobalFonts.registerFromPath("public/Montserrat-Bold.ttf", "Mont");
  const { pages, registry, extras } = await directory(await readCatalog(), old);
  const config = fs.existsSync("seo/medicao.json")
    ? JSON.parse(fs.readFileSync("seo/medicao.json"))
    : {};
  const tracking =
    config.consentimentoAprovado === true &&
    /^G-[A-Z0-9]{5,20}$/.test(config.ga4)
      ? '<meta name="vsm-ga4" content="' + config.ga4 + '">'
      : "";
  fs.mkdirSync(dir + "/social", { recursive: true });
  for (const p of pages) {
    const [title, description] = metadata(p);
    const { path, land } = p,
      home = p.kind === "home",
      missing = p.kind === "missing";
    let doc = shell.replace(/<noscript>.*?<\/noscript>/s, "");
    if (!home)
      doc = doc
        .replace(/<script src="[^"]+" defer><\/script>/, "")
        .replace(
          /<link rel="preload" as="image"[^>]*>/,
          '<link rel="preload" as="image" href="/fotos-v1/vale.webp">',
        );
    const preload = home
      ? '<link rel="preload" as="image" media="(max-width:1023px)" href="/assets/' +
        wave +
        '">'
      : "";
    const responsive = home
      ? `
    @media (max-width: 1023px) {
      #root>.portal .vista {background-image:linear-gradient(90deg,rgba(2,35,32,.84),rgba(2,35,32,.42) 46%,rgba(2,35,32,.05)),url(/fotos-v1/litoral-480.webp)!important}
      ${["vale", "serra", "litoral"].map((name, i) => "#root>.portal .regions>:nth-child(" + (i + 1) + "){background-image:linear-gradient(0deg,rgba(2,27,25,.86),transparent 73%),url(/fotos-v1/" + name + "-480.webp)!important}").join("")}
    }`
      : "@media(max-width:640px){.guide-public .vista{background-image:linear-gradient(90deg,rgba(2,35,32,.84),rgba(2,35,32,.42) 46%,rgba(2,35,32,.05)),url(/fotos-v1/vale-card.webp)!important}}";
    if (!home)
      doc = doc.replace(
        'href="/fotos-v1/vale.webp"',
        'href="/fotos-v1/vale.webp" media="(min-width:641px)"',
      );
    const extra =
      '<style>@font-face{font-family:VsmIcons;src:url("/assets/' +
      font +
      '");font-display:swap}body{margin:0}#root>.portal{width:100%}' +
      responsive +
      "</style>" +
      preload +
      '<link rel="preload" href="/fotos-v1/mont.woff2" as="font" type="font/woff2" crossorigin>';
    if (!home)
      doc = doc.replaceAll(
        "/fotos-v1/vale.webp",
        "/fotos-v1/" + land + ".webp",
      );
    const og = "/social/" + code("og-v2|" + path + title + land) + ".jpg";
    if (!missing && !fs.existsSync(dir + og)) {
      const buffer = await cover(
        home ? "Guia regional" : title.split(" | ")[0],
        land,
      );
      fs.writeFileSync(dir + og + ".tmp", buffer);
      fs.renameSync(dir + og + ".tmp", dir + og);
    }
    const head =
      (missing
        ? "<title>Página não encontrada | Vale, Serra e Mar</title>"
        : meta(title, description, path, og)) +
      (missing || p.noindex
        ? '<meta name="robots" content="noindex,follow">'
        : "") +
      (missing
        ? ""
        : '<script type="application/ld+json">' + graph(p) + "</script>");
    const markup = render(p.kind, { p });
    doc = doc.replace(
      "</body>",
      '<script defer src="/vsm-metrics.js"></script></body>',
    );
    doc = doc
      .replace(
        /<title>.*?<\/title>/,
        () =>
          head +
          tracking +
          extra.replaceAll(
            "/fotos-v1/vale-card.webp",
            "/fotos-v1/" + land + "-card.webp",
          ),
      )
      .replace(
        '<div id="root"></div>',
        () => '<div id="root">' + markup + "</div>",
      );
    if (!doc.includes("<h1") || !doc.includes(head))
      throw Error("HTML inválido: " + path);
    if (missing) {
      output.missing = doc;
      continue;
    }
    output[path] = doc;
    const digest = hash(markup + head);
    dates[path] =
      old?.dates?.[path]?.digest === digest
        ? old.dates[path]
        : { digest, modified: new Date().toISOString() };
  }
  maps(output, dates, pages);
  const temp = dir + "/.seo-" + process.pid;
  fs.writeFileSync(
    temp,
    JSON.stringify({
      build: hash(shell),
      dates,
      output,
      registry,
      extras,
      search: pages
        .filter((x) => x.kind !== "missing")
        .map((x) => [x.path, x.name, x.city || ""]),
    }),
    { mode: 0o644 },
  );
  fs.renameSync(temp, dir + "/.seo-pack");
  if (building) fs.writeFileSync(dir + "/index.html", output["/"]);
  console.log("Páginas geradas:", Object.keys(dates).length);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await generate();
