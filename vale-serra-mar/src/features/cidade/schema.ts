import { z } from "zod";
export const categories = [
  "Festas",
  "Música",
  "Religioso",
  "Esporte",
  "Feira",
  "Teatro",
  "Cinema",
  "Oficina",
] as const;
const text = z.string().trim().min(1).max(180);
const description = z.string().trim().min(1).max(3000);
const id = z.string().regex(/^[a-z0-9_-]{1,90}$/i);
const image = z.url({ protocol: /^https$/ }).optional();
const point = {
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
};
const timestamp = z.iso.datetime({ offset: true });
const event = z
  .object({
    id,
    title: text,
    description,
    start: timestamp,
    end: timestamp.optional(),
    venue: text,
    address: text.optional(),
    latitude:point.latitude.optional(),longitude:point.longitude.optional(),
    category: z.enum(categories),
    free: z.boolean().optional(),
    image,
    link: image,
    contact: text.optional(),
  })
  .refine((e) => !e.end || Date.parse(e.end) > Date.parse(e.start));
const times = z
  .array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/))
  .max(1440)
  .transform((v) => Array.from(new Set(v)).sort());
const bus = z.object({
  id,
  number: text,
  name: text,
  from: text,
  to: text,
  direction: text,
  intercity: z.boolean(),
  weekdays: times,
  saturday: times,
  sunday: times,
  stops: z.array(text),
  fare: z.number().nonnegative().optional(),
  source: image,
  holidayTable: z.literal("saturday").optional(),
  notes: z.array(z.record(z.string(),text)).length(3).optional(),
  company: text,
  updated: z.iso.date(),
  holidays: z.array(z.iso.date()).default([]),
});
const place = z.object({
  id,
  name: text,
  category: z.enum(["school", "ubs", "square", "park", "waterfall"]),
  ...point,
  address: text.optional(),
  hours: text.optional(),
  phone: z
    .string()
    .regex(/^[+() 0-9.-]{8,24}$/)
    .optional(),
  image,
  services: description.optional(),
  access: text.optional(),
  fee: text.optional(),
  tips: description.optional(),
});
export const guide = z
  .object({
    city: text,
    events: z.array(event).default([]),
    places: z.array(place).default([]),
    lines: z.array(bus).default([]),
  })
  .refine((g) =>
    [g.events, g.places, g.lines].every(
      (a) => new Set(a.map((i) => i.id)).size === a.length,
    ),
  );
export type Guide = z.infer<typeof guide>;
export type EventItem = Guide["events"][number];
export type Line = Guide["lines"][number];
