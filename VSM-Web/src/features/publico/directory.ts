import units from "./cacapava.json";
import { combine } from "./service";
import type { Guide } from "../cidade/schema";
import type { PublicPlace } from "../../maps/publicPlaces";

export const healthSource =
  "https://cacapava.sp.gov.br/saude/postos-de-saude-esfs";
type HealthUnit = (typeof units)[number] & {
  city: string;
  id: string;
  category: "ubs" | "healthCenter";
  source: string;
};
export type DirectoryPlace = PublicPlace | HealthUnit;
export function directoryPlaces(city: string, guide?: Guide): DirectoryPlace[] {
  if (!city) return [];
  const places = combine(city, "", guide);
  if (city !== "Caçapava") return places;
  const official = units.map((unit): HealthUnit => ({
    ...unit,
    city,
    source: healthSource,
    id: "cacapava-" + unit.name,
    category: unit.name.startsWith("UBS") ? "ubs" : "healthCenter",
  }));
  return [
    ...official,
    ...places.filter(
      (p) =>
        p.name !== "Postinho Jardim Rafael" &&
        !official.some((u) => u.name === p.name),
    ),
  ];
}
