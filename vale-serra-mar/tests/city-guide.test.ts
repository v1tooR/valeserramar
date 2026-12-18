import { published } from "../src/features/cidade/published";
import { it, expect } from "@jest/globals";
import { cities, examples } from "../src/features/cidade/examples";
import { guide } from "../src/features/cidade/schema";
import { local } from "../src/features/cidade/time";
import { nextDeparture, kind } from "../src/features/onibus/schedule";
import {
  upcoming,
  occurs,
  agendaUrl,
  week,
} from "../src/features/eventos/agenda";
import { combine, kinds } from "../src/features/publico/service";
const now = Date.parse("2026-12-18T14:58:00-03:00");
it.each(cities)("catálogo de %s completo e isolado", (city) => {
  const data = guide.parse({
    ...published(city),
    places: examples(city).places,
  });
  expect(data.events).not.toHaveLength(0);
  expect(data.lines).not.toHaveLength(0);
  for (const k of Object.keys(kinds))
    expect(data.places.filter((p) => p.category === k)).toHaveLength(2);
  expect(
    combine(city, "", data).filter((p) => p.id.startsWith("demo-")),
  ).toHaveLength(10);
  expect(
    combine("Aparecida", "", data).some((p) => p.city !== "Aparecida"),
  ).toBe(false);
});
const data = published("Caçapava");
it("virada do dia e da semana no fuso de São Paulo", () => {
  expect(local(Date.parse("2026-12-19T02:59Z")).day).toBe("2026-12-18");
  expect(week("2027-01-01")[0]).toBe("2026-12-27");
  expect(upcoming(data.events, "2026-12-18", now)).toHaveLength(3);
  const e = { ...data.events[0], end: "2026-12-19T00:00:00-03:00" };
  expect(occurs(e, "2026-12-19")).toBe(false);
  expect(agendaUrl(e, "Praça & Rua", "A + B")).toContain("A%20%2B%20B");
});
it("próxima partida, feriado local e dia sem saída", () => {
  const l = {
    ...data.lines[0],
    weekdays: ["15:10"],
    sunday: ["09:00"],
    holidays: ["2026-12-21"],
  };
  expect(nextDeparture(l, now)?.minutes).toBe(12);
  expect(kind(l, "2026-12-21")).toBe("sunday");
  expect(
    nextDeparture(
      { ...l, saturday: [] },
      Date.parse("2026-12-18T23:00:00-03:00"),
    )?.day,
  ).toBe("2026-12-20");
  expect(
    nextDeparture({ ...l, saturday: [], weekdays: [], sunday: [] }, now),
  ).toBeUndefined();
});
it("rejeita hora, link e localização inválidos", () => {
  expect(
    guide.safeParse({
      ...data,
      lines: [{ ...data.lines[0], saturday: ["25:20"] }],
    }).success,
  ).toBe(false);
  expect(
    guide.safeParse({
      ...data,
      events: [{ ...data.events[0], link: "javascript:bad" }],
    }).success,
  ).toBe(false);
  expect(
    guide.safeParse({ ...data, places: [{ ...data.places[0], latitude: -95 }] })
      .success,
  ).toBe(false);
});
