import fs from "node:fs";
import { createHash } from "node:crypto";
import { regions, ui } from "./render.mjs";
import { z } from "zod";
const { guide } = ui("src/features/cidade/schema.ts", { zod: { z } });
const read = (f) => JSON.parse(fs.readFileSync("src/" + f));
const osm = read("maps/publicPlaces.data.json").places;
const { combinePublished } = ui("src/features/cidade/published.ts", {
  "../onibus/official.json": read("features/onibus/official.json"),
  "../eventos/official.json": read("features/eventos/official.json"),
  "./schema": { guide },
});
export const slug = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const digest = (s) =>
  createHash("sha256").update(s).digest("hex").slice(0, 12);
const types = {
  ubs: "UBS",
  school: "Escolas",
  park: "Parques",
  square: "Praças",
  waterfall: "Cachoeiras",
};
const intro = {
  Caçapava:
    "Compare opções para comer no Centro e consulte os endereços das unidades de saúde da rede municipal.",
  Taubaté:
    "Para sair da Rodoviária Velha, escolha o destino e confira os horários do sentido desejado. Há quadros separados para dias úteis, sábados e domingos.",
  "São José dos Campos":
    "Consulte os parques e os pontos de cachoeira antes de planejar o passeio. Confirme as condições de acesso com o responsável pelo local.",
  Aparecida:
    "Antes da visita a Aparecida, confira os endereços dos restaurantes e as opções de transporte para a volta.",
  Cunha:
    "Para ir do Vale à serra, verifique as partidas que atendem Cunha e os dias de circulação da linha.",
  Paraibuna:
    "Para chegar a Paraibuna, confira a origem da linha cadastrada e consulte os pontos do mapa perto do seu destino.",
  "Campos do Jordão":
    "Compare a localização da hospedagem com os restaurantes e as linhas disponíveis para circular na Mantiqueira.",
  "Santo Antônio do Pinhal":
    "Localize opções para comer em Santo Antônio do Pinhal e confira o trajeto para a próxima parada na serra.",
  "São Bento do Sapucaí":
    "Na cidade da Pedra do Baú, confira os endereços para refeições e as informações de transporte antes de sair.",
  "Monteiro Lobato":
    "Confira o sentido da linha de Monteiro Lobato e planeje o retorno conforme o dia da semana.",
  Ubatuba:
    "Ao montar um roteiro entre praias e eventos culturais, confira a data e o local da programação de Ubatuba na fonte de cada evento.",
  Caraguatatuba:
    "Encontre os ônibus de Caraguatatuba pelo número e pelo destino. Compare os trajetos de ida e volta antes de escolher uma partida.",
  Ilhabela:
    "Para circular pela ilha, compare os sentidos dos ônibus com os endereços dos restaurantes e confira a última saída do dia.",
  "São Sebastião":
    "Consulte a linha que atende ao seu destino em São Sebastião e confira os endereços para comer no caminho.",
};
async function fetchCity(city) {
  const encoded = encodeURIComponent(city);
  if (process.env.VSM_TEST_GUIDES)
    return guide.parse(
      JSON.parse(
        fs.readFileSync(process.env.VSM_TEST_GUIDES + "/" + encoded + ".json"),
      ),
    );
  const r = await fetch(
    "https://api.valeserraemar.com.br/city-guide?city=" + encoded,
    { signal: AbortSignal.timeout(18000), redirect: "error" },
  );
  if (!r.ok) throw Error("Guia indisponível " + city);
  return guide.parse(await r.json());
}
export async function directory(data, old) {
  const registry = { ...old?.registry },
    occupied = new Set(Object.values(registry)),
    extras = { ...old?.extras },
    pages = [];
  const reserve = (base, id, name) => {
    const k = base + "|" + id;
    if (!registry[k]) {
      const candidate =
        base + "/" + (slug(name).slice(0, 85).replace(/-$/, "") || "item");
      registry[k] = occupied.has(candidate)
        ? candidate + "-" + digest(k)
        : candidate;
      occupied.add(registry[k]);
    }
    return registry[k];
  };
  const add = (kind, path, name, parent, props = {}) => {
    const p = {
      kind,
      path,
      name,
      links: [],
      crumbs: parent
        ? [...parent.crumbs, { name: parent.name, path: parent.path }]
        : [],
      city: parent?.city,
      land: parent?.land || "vale",
      ...props,
    };
    pages.push(p);
    parent?.links.push({ name, path });
    return p;
  };
  const businesses = data.businesses
    .filter((b) => b.status === "Aprovado")
    .filter((b) => {
      const ok =
        b.description?.trim().length >= 35 && b.address?.trim().length >= 4;
      if (!ok) console.warn("Revisar cadastro", b.id);
      return ok;
    });
  if (!businesses.length) throw Error("Catálogo vazio");
  const cities = regions.flatMap((r) => r.cities);
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  for (let i = 0; i < cities.length; i += 3)
    await Promise.all(
      cities.slice(i, i + 3).map(async (c) => {
        try {
          const remote = await fetchCity(c);
          if (remote.city !== c) throw Error("Cidade incompatível");
          const history = (extras[c]?.events || []).filter(
            (e) =>
              e.start.slice(0, 10) < today &&
              !remote.events.some((x) => x.id === e.id),
          );
          extras[c] = { ...remote, events: remote.events.concat(history) };
        } catch (err) {
          if (!extras[c]) throw err;
          console.warn("Preservando guia anterior", c);
        }
      }),
    );
  const root = add("home", "/", "Início");
  for (const r of regions) {
    const rp = add("region", "/regiao/" + slug(r.name), r.name, root, {
      land: r.name.startsWith("Vale")
        ? "vale"
        : r.name.startsWith("Serra")
          ? "serra"
          : "litoral",
    });
    for (const city of r.cities) {
      const cityPage = add("city", "/" + slug(city), city, rp, {
        city,
        summary: intro[city],
        near: r.cities
          .filter((n) => n !== city)
          .map((name) => ({ name, path: "/" + slug(name) })),
      });
      const g = combinePublished(city, extras[city]),
        base = cityPage.path;
      const records = businesses.filter((b) => b.city === city),
        labels = [...new Set(records.map((b) => b.segment))];
      for (const label of labels) {
        const rows = records
          .filter((x) => x.segment === label)
          .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        const cat = add(
          "category",
          base + "/" + slug(label),
          label + " em " + city,
          cityPage,
          {
            label,
            rows: [],
            noindex: rows.length < 2,
            other: labels
              .filter((x) => x !== label)
              .map((x) => ({
                name: x + " em " + city,
                path: base + "/" + slug(x),
              })),
          },
        );
        for (const v of rows) {
          const {
            id,
            name,
            address,
            number,
            district,
            cep,
            description,
            hours,
            latitude,
            longitude,
          } = v;
          const path = reserve(cat.path, id, name);
          const b = {
            path,
            id,
            city,
            name,
            address,
            number,
            district,
            cep,
            description,
            hours: hours || [],
            latitude,
            longitude,
            phone: String(v.phone || "").replace(/\D/g, ""),
            photo:
              /^https:\/\/api\.valeserraemar\.com\.br\/media\/[\w-]+$/.test(
                v.photo,
              )
                ? v.photo
                : undefined,
            instagram: /^@?[\w.]+$/.test(v.instagram || "")
              ? v.instagram.replace(/^@/, "")
              : undefined,
          };
          cat.rows.push(b);
          add("business", path, name, cat, { label, b, similar: cat.rows });
        }
      }
      const points = (osm[city] || []).map(
        ([id, name, k, latitude, longitude]) => ({
          id,
          name,
          latitude,
          longitude,
          category:
            k === "healthCenter" &&
            /^(ubs-|unidade-basica-de-saude)/.test(slug(name))
              ? "ubs"
              : k,
        }),
      );
      if (city === "Caçapava")
        for (const u of read("features/publico/cacapava.json"))
          if (u.name.startsWith("UBS"))
            points.unshift({
              ...u,
              id: "pref-" + slug(u.name),
              category: "ubs",
              official: true,
            });
      for (const [type, label] of Object.entries(types)) {
        const matches = [
          ...new Map(
            [...g.places, ...points]
              .filter((x) => x.category === type && x.name)
              .map((x) => [slug(x.name) + "|" + (x.address || x.latitude), x]),
          ).values(),
        ].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
        const prefix = base + "/espacos-publicos/" + slug(label),
          count = Math.ceil(matches.length / 30);
        for (let n = 1; n <= count; n++) {
          add(
            "places",
            prefix + (n === 1 ? "" : "/pagina/" + n),
            label + " em " + city + (n > 1 ? " · " + n : ""),
            cityPage,
            {
              label,
              type,
              n,
              count,
              prefix,
              points: matches.slice((n - 1) * 30, n * 30),
              noindex: matches.length < 2,
            },
          );
          if (n > 1) cityPage.links.pop();
        }
      }
      const events = g.events
        .filter((e) => e.link && !e.id.startsWith("demo-"))
        .sort((a, b) => a.start.localeCompare(b.start));
      if (events.length) {
        const group = add(
          "events",
          base + "/eventos",
          "Eventos em " + city,
          cityPage,
          { events: [] },
        );
        for (const e of events) {
          const path = reserve(
            group.path,
            e.id + "|" + e.start,
            e.title + "-" + e.start.slice(0, 10),
          );
          const event = {
            ...e,
            path,
            past: e.end
              ? Date.parse(e.end) < Date.now()
              : e.start.slice(0, 10) < today,
          };
          group.events.push(event);
          add("event", path, e.title, group, { event, events: group.events });
        }
        group.noindex = group.events.every((e) => e.past);
      }
      const lines = g.lines.filter(
        (x) => x.source && !/fictício|exemplo/i.test(x.company),
      );
      if (lines.length) {
        const group = add(
          "buses",
          base + "/onibus",
          "Horários de ônibus em " + city,
          cityPage,
          { lines: [] },
        );
        for (const line of lines) {
          const path = reserve(
              group.path,
              line.id,
              line.number + "-" + line.name + "-" + line.direction,
            ),
            name = "Linha " + line.number + " · " + line.name;
          group.lines.push({ ...line, path, name });
          add("bus", path, name, group, {
            line,
            noindex:
              !line.weekdays.length &&
              !line.saturday.length &&
              !line.sunday.length,
          });
        }
      }
    }
  }
  for (const [s, n] of Object.entries({
    anunciar: "Anunciar no guia",
    "indicar-empresa": "Indicar uma empresa",
    sobre: "Sobre o Vale, Serra e Mar",
    contato: "Contato",
  }))
    add("info", "/" + s, n, root, { cities });
  add("missing", "/404", "Página não encontrada");
  if (
    new Set(pages.map((x) => x.path)).size !== pages.length ||
    businesses.length !== pages.filter((x) => x.b).length
  )
    throw Error("Verifique rotas ou cidades");
  return { pages, registry, extras };
}
