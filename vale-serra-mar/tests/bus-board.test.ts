import { expect, it } from "@jest/globals";
import { allCities } from "../src/domain/catalog";
import { published, combinePublished } from "../src/features/cidade/published";
import { kind, departures } from "../src/features/onibus/schedule";
it.each(allCities)("preserva fontes de %s quando a API vem vazia", (city) => {
  const data = published(city);
  expect(
    combinePublished(city, { city, events: [], lines: [], places: [] }),
  ).toEqual(data);
  expect(data.lines.length > 0).toBe(city !== "Santo Antônio do Pinhal");
  expect(data.events.length > 0).toBe(city !== "Paraibuna");
  for (const l of data.lines) expect(l.source).toMatch(/^https?:\/\//);
  for (const e of data.events) expect(e.link).toMatch(/^https?:\/\//);
});
it("separa horários por município e tipo de dia", () => {
  const { lines } = published("Caçapava");
  expect(lines.find((l) => l.number === "5110")?.weekdays).toEqual([
    "06:15",
    "06:45",
    "18:20",
  ]);
  expect(
    lines.some((l) => l.number === "06" && l.weekdays[0] === "05:25"),
  ).toBe(true);
  expect(
    kind(
      published("Caraguatatuba").lines.find((l) => l.number === "306")!,
      "2026-12-25",
    ),
  ).toBe("saturday");
  expect(departures([], Date.now())).toEqual([]);
});
