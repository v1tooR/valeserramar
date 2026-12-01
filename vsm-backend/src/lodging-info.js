import { isIP } from "node:net";
import { z } from "zod";

export const lodgingLimits = { details: 8, links: 3, sources: 6 };

export const lodgingUrl = z.string().trim().max(700).regex(/^https:\/\/[^\s]+$/i).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port && url.hostname.includes(".") && !isIP(url.hostname);
  } catch {
    return false;
  }
}).transform((value) => new URL(value).href).pipe(z.string().max(700));

const field = (maximum) => z.string().trim().max(maximum);
const detail = z.object({ label: field(70).min(1), value: field(360).min(1) });
const link = z.object({ label: field(70).min(1), url: lodgingUrl });

export const lodgingInfoSchema = z.object({
  checkIn: field(80),
  checkOut: field(80),
  roomSummary: field(320),
  amenities: z.array(field(80).min(1)).max(12),
  notes: field(800),
  details: z.array(detail).max(lodgingLimits.details),
  links: z.array(link).max(lodgingLimits.links),
  sources: z.array(lodgingUrl).max(lodgingLimits.sources),
});

const bookingListing =
  "https://www.booking.com/hotel/br/pousada-flor-da-montanha-campos-do-jordao.pt-br.html";
const importedLodgingIds = new Set([
  "248323f8-ef40-4b2e-a49e-8615d39d1914",
  "598225a6-ba9c-4eda-ac56-4df63a972069",
]);

export function lodgingInfoFor({ id, data }) {
  if (data.segment !== "Hospedagem") return undefined;
  if (Object.hasOwn(data, "lodgingBookingInfo")) {
    return lodgingInfoSchema.safeParse(data.lodgingBookingInfo).data;
  }
  if (importedLodgingIds.has(id)) {
    return {
      checkIn: data.checkIn || "14h às 22h",
      checkOut: data.checkOut || "11h às 12h",
      roomSummary: "Quartos duplos, triplos e quádruplos",
      amenities: ["Café da manhã", "Wi-Fi", "Estacionamento gratuito"],
      notes: "",
      details: [{ label: "Nome no Booking.com", value: "Pousada Flor da Montanha" }],
      links: [{ label: "Ver datas e valores no Booking.com", url: bookingListing }],
      sources: [bookingListing],
    };
  }
}

export function lodgingInfoFromForm(body = {}) {
  const value = (name) => typeof body[name] === "string" ? body[name].trim() : "";
  const lines = (name) => [...new Set(value(name).split(/\r?\n/).map((line) => line.trim()).filter(Boolean))];
  const pairs = (prefix, key, count) => Array.from({ length: count }, (_, index) => ({
    label: value(prefix + "-label-" + index),
    [key]: value(prefix + "-" + key + "-" + index),
  })).filter((pair) => pair.label || pair[key]);

  return {
    checkIn: value("checkIn"),
    checkOut: value("checkOut"),
    roomSummary: value("roomSummary"),
    amenities: lines("amenities"),
    notes: value("notes"),
    details: pairs("detail", "value", lodgingLimits.details),
    links: pairs("link", "url", lodgingLimits.links),
    sources: lines("sources"),
  };
}

export function hasLodgingInfo(info) {
  return Object.entries(info).some(([key, value]) => key !== "sources" && value.length > 0);
}
