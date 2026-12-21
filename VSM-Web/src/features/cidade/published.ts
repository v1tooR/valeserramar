import buses from "../onibus/official.json";
import agenda from "../eventos/official.json";
import { guide, type Guide } from "./schema";

const catalog = new Map<string, Guide>();
export function published(city: string) {
  const cached = catalog.get(city);
  if (cached) return cached;
  const cityData = guide.parse({
    city,
    events: Object.hasOwn(agenda, city)
      ? agenda[city as keyof typeof agenda]
      : [],
    lines: Object.hasOwn(buses, city) ? buses[city as keyof typeof buses] : [],
  });
  catalog.set(city, cityData);
  return cityData;
}
export function combinePublished(city: string, remote?: Guide): Guide {
  const base = published(city);
  if (!remote || remote.city !== city) return base;
  const events = new Map(base.events.map((e) => [e.id, e]));
  for (const e of remote.events) {
    if (
      !e.link ||
      e.id.startsWith("demo-") ||
      /programação fictícia/i.test(e.description)
    )
      continue;
    for (const v of events.values())
      if (v.title === e.title && Date.parse(v.start) === Date.parse(e.start))
        events.delete(v.id);
    events.set(e.id, e);
  }
  const lines = new Map(base.lines.map((l) => [l.id, l]));
  for (const l of remote.lines) {
    if (!l.source || /exemplo|fictício/i.test(l.company)) continue;
    const prior = lines.get(l.id);
    if (!prior || prior.updated <= l.updated) lines.set(l.id, l);
  }
  return {
    ...remote,
    events: [...events.values()],
    lines: [...lines.values()],
  };
}
