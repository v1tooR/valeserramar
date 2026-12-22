const site = "https://portal.valeserraemar.com.br";
const coord = (o) =>
  Number.isFinite(o.latitude) && Number.isFinite(o.longitude)
    ? {
        "@type": "GeoCoordinates",
        latitude: o.latitude,
        longitude: o.longitude,
      }
    : undefined;
const addr = (city, a) => ({
  "@type": "PostalAddress",
  addressLocality: city,
  streetAddress: a || undefined,
  addressRegion: "SP",
  addressCountry: "BR",
});
const types = {
  ubs: "MedicalClinic",
  park: "Park",
  school: "School",
  waterfall: "Waterfall",
  square: "Place",
};
const days = {
  Domingo: "Sunday",
  Segunda: "Monday",
  Terça: "Tuesday",
  Quarta: "Wednesday",
  Quinta: "Thursday",
  Sexta: "Friday",
  Sábado: "Saturday",
};
const moment = (s) =>
  new Date(s).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
export function graph(p) {
  const { kind, name, city, path, b, event: e, line: l } = p,
    url = site + path,
    list = [];
  if (kind === "home")
    list.push(
      {
        "@type": "Organization",
        "@id": site + "/#org",
        name: "Vale, Serra e Mar",
        url,
        logo: site + "/fotos-v1/marca.webp",
      },
      {
        "@type": "WebSite",
        name: "Vale, Serra e Mar",
        url,
        inLanguage: "pt-BR",
        publisher: { "@id": site + "/#org" },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: site + "/busca?q={search_term_string}",
          },
          "query-input": "required name=search_term_string",
        },
      },
    );
  else
    list.push({
      "@type": "BreadcrumbList",
      itemListElement: [...p.crumbs, p].map((x, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: x.name,
        item: site + x.path,
      })),
    });
  if (b)
    list.push({
      "@type":
        {
          Restaurantes: "Restaurant",
          Cafeterias: "CafeOrCoffeeShop",
          Pizzarias: "Restaurant",
          Hospedagem: "LodgingBusiness",
        }[p.label] || "LocalBusiness",
      name,
      url,
      description: b.description,
      image: b.photo,
      telephone: b.phone || undefined,
      address: {
        ...addr(
          city,
          [b.address, b.number, b.district].filter(Boolean).join(", "),
        ),
        postalCode: b.cep || undefined,
      },
      geo: coord(b),
      sameAs: b.instagram
        ? "https://www.instagram.com/" + b.instagram + "/"
        : undefined,
      openingHoursSpecification: b.hours
        .filter((h) => h.open && days[h.day])
        .map((h) => ({
          "@type": "OpeningHoursSpecification",
          dayOfWeek: "https://schema.org/" + days[h.day],
          opens: h.from,
          closes: h.to,
        })),
    });
  if (e)
    list.push({
      "@type": "Event",
      name,
      url,
      description: e.description,
      startDate: e.start,
      endDate: e.end,
      image: e.image,
      isAccessibleForFree: e.free === true ? true : undefined,
      location: {
        "@type": "Place",
        name: e.venue,
        address: addr(city, e.address),
        geo: coord(e),
      },
    });
  if (l)
    list.push(
      { "@type": "Organization", name: l.company },
      { "@type": "Place", name: l.from },
      { "@type": "Place", name: l.to },
    );
  const rows = p.points || p.rows || p.lines || p.events || p.links;
  if (!e && rows?.length)
    list.push({
      "@type": "ItemList",
      name,
      itemListElement: rows.map((x, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: p.points
          ? {
              "@type": types[p.type],
              name: x.name,
              url: url + "#local-" + x.id,
              address: addr(city, x.address),
              geo: coord(x),
              telephone: x.phone,
              description: x.services,
            }
          : { "@type": "WebPage", name: x.name || x.title, url: site + x.path },
      })),
    });
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": list,
  }).replaceAll("<", "\\u003c");
}
export function metadata(p) {
  const { kind, name, city, b, event: e, line: l } = p;
  let main =
    kind === "home"
      ? "Guia do Vale do Paraíba, Serra e Litoral"
      : kind === "city"
        ? city + ", SP: guia de serviços e lazer"
        : kind === "region"
          ? name + ": guia das cidades"
          : kind === "business"
            ? name + " em " + city
            : kind === "event"
              ? name +
                " · " +
                moment(e.start).slice(0, 5) +
                " " +
                moment(e.start).slice(-5) +
                " · " +
                city
              : kind === "bus"
                ? name + " em " + city
                : name;
  let brand = " | Vale, Serra e Mar";
  if (main.length + brand.length > 60) brand = " | VSM";
  const room = 60 - brand.length;
  if (main.length > room) {
    const tail =
      (e
        ? " · " + moment(e.start).slice(0, 5) + " " + moment(e.start).slice(-5)
        : "") +
      " · " +
      city;
    main = name.slice(0, room - tail.length - 1).trimEnd() + "…" + tail;
  }
  if (main.length + brand.length < 50)
    main +=
      [
        " · SP",
        " · guia local",
        " · guia regional",
        " · São Paulo, Brasil",
        " · guia do Vale, Serra e Mar",
      ].find(
        (x) =>
          main.length + brand.length + x.length >= 50 &&
          main.length + brand.length + x.length <= 60,
      ) || "";
  let d =
    {
      home: "Escolha uma cidade do Vale do Paraíba, da Serra da Mantiqueira ou do Litoral Norte para encontrar restaurantes, serviços e eventos no Vale, Serra e Mar.",
      region:
        "Conheça a região " +
        name +
        ". Escolha seu destino para consultar serviços, agenda cultural e informações de transporte disponíveis no guia.",
      city: p.summary,
      category:
        name +
        ". Confira os endereços de " +
        p.rows
          ?.slice(0, 2)
          .map((x) => x.name)
          .join(" e ") +
        ". Consulte as fichas dos estabelecimentos antes de sair.",
      business: name + " em " + city + ". " + b?.description,
      event:
        name +
        " em " +
        city +
        " · " +
        e?.venue +
        " · " +
        (e ? moment(e.start) : "") +
        ". " +
        e?.description,
      events:
        "Veja a agenda cultural de " +
        city +
        ", consulte datas, locais e as fontes da programação. Explore também as edições anteriores no arquivo de eventos.",
      places:
        name +
        ". Localize " +
        p.points?.[0]?.name +
        " e consulte os pontos do diretório, com informações de acesso ao mapa e rotas para planejar o trajeto.",
      bus:
        name +
        " em " +
        city +
        " · " +
        l?.direction +
        ". Consulte as partidas por dia da semana e confira a fonte da linha da empresa " +
        l?.company +
        ".",
      buses:
        "Confira as linhas de ônibus de " +
        city +
        ". Escolha o sentido, consulte os horários de dias úteis e fins de semana e confirme as informações na fonte.",
      info:
        name +
        ". Consulte os canais e orientações do guia regional para o Vale do Paraíba, a Serra da Mantiqueira e o Litoral Norte de São Paulo.",
    }[kind] || name;
  d = d.replace(/\s+/g, " ").trim();
  if (d.length < 140) d += " Veja os detalhes no guia regional.";
  if (d.length > 160) d = d.slice(0, 159).replace(/\s+\S*$/, "") + "…";
  return [main + brand, d];
}
