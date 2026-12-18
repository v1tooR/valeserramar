import { publicPlacesFor, type PublicPlace } from "../../maps/publicPlaces";
import { normalize } from "../../domain/logic";
import type { Guide } from "../cidade/schema";
import type { IconName } from "../../components/ui";
export const kinds = {
  square: ["Praças", "grid"],
  school: ["Escolas", "book-open"],
  ubs: ["UBS", "plus-square"],
  waterfall: ["Cachoeiras", "droplet"],
  park: ["Parques", "sun"],
} as const satisfies Record<string, readonly [string, IconName]>;
export type Kind = keyof typeof kinds;
export function placeIcon(key: string) {
  return Object.hasOwn(kinds, key) ? kinds[key as Kind][1] : "map-pin";
}
export function combine(city: string, region: string, extra?: Guide) {
  const merged = new Map<string, PublicPlace>();
  for (const p of publicPlacesFor(city, region)) {
    const isUBS =
      p.category === "healthCenter" &&
      /\b(ubs|unidade basica de saude)\b/.test(normalize(p.name));
    merged.set(p.id, isUBS ? { ...p, category: "ubs" } : p);
  }
  if (extra && extra.city === city)
    for (const p of extra.places) merged.set(p.id, { ...p, city });
  return Array.from(merged.values());
}
