import { expect, it } from "@jest/globals";
import { emptyBusiness, regions } from "../src/domain/catalog";
import type { Business } from "../src/domain/models";
import { mapHTML, selectedMapItem } from "../src/maps/openStreetMap";
import {
  publicPlaceTypes,
  publicPlacesFor,
  searchPublicPlaces,
  type PublicPlace,
} from "../src/maps/publicPlaces";

function mapData(
  businesses: Business[],
  area?: Parameters<typeof mapHTML>[1],
  places?: PublicPlace[],
) {
  const embeddedData = mapHTML(businesses, area, places).match(
    /^ +const data=(.*);$/m,
  );
  if (!embeddedData)
    throw new Error("O mapa não contém os dados de localização.");
  return JSON.parse(embeddedData[1]) as {
    viewport: [number, number][];
    points: { id: string; kind: string; lat: number; lng: number }[];
  };
}

it("enquadra cada cidade sem pinos no próprio centro e respeita a região", () => {
  const allCenters = regions.flatMap(({ name, cities }) => {
    const centers = cities.map((city) => {
      const { points, viewport } = mapData([], { city, region: name });
      expect(points).toEqual([]);
      expect(viewport).toHaveLength(1);
      return viewport[0];
    });
    expect(mapData([], { region: name }).viewport).toEqual(centers);
    return centers;
  });
  expect(new Set(allCenters.map((center) => center.join(","))).size).toBe(
    allCenters.length,
  );
  const viewport = mapData([]).viewport;
  expect(viewport).toHaveLength(allCenters.length);
  expect(viewport).toEqual(expect.arrayContaining(allCenters));
  expect(mapData([], { city: "santo antonio do pinhal" }).viewport).toEqual([
    [-22.8255, -45.662],
  ]);
});

it("enquadra e abre os pinos de estabelecimentos aprovados com coordenadas válidas", () => {
  const local: Business = {
    ...emptyBusiness("local"),
    name: "Soluma Salgados",
    status: "Aprovado",
    latitude: -23.1033708,
    longitude: -45.7154455,
  };
  const coast = {
    ...local,
    id: "coast",
    name: "Porto do Engenho",
    city: "Ilhabela",
    latitude: -23.790117,
    longitude: -45.362945,
  };
  const pending = {
    ...emptyBusiness("pending"),
    latitude: -23,
    longitude: -45,
  };
  const invalid = { ...local, id: "invalid", latitude: 91 };
  expect(mapData([local], { city: local.city }).viewport).toEqual([
    [local.latitude, local.longitude],
  ]);
  const businesses = [local, coast, pending, invalid];
  const data = mapData(businesses);
  expect(data.viewport).toEqual([
    [local.latitude, local.longitude],
    [coast.latitude, coast.longitude],
  ]);
  expect(data.points.map(({ id }) => id)).toEqual([local.id, coast.id]);
  expect(
    selectedMapItem(
      JSON.stringify({ type: "select", kind: "business", id: coast.id }),
      businesses,
      [],
    ),
  ).toEqual({ kind: "business", id: coast.id });
  expect(
    selectedMapItem(
      JSON.stringify({ type: "select", kind: "business", id: invalid.id }),
      businesses,
      [],
    ),
  ).toBeUndefined();
});

it("inclui espaços públicos em todas as cidades e limita a seleção à área exibida", () => {
  const all = publicPlacesFor();
  expect(new Set(all.map((place) => place.id)).size).toBe(all.length);
  for (const { name, cities } of regions) {
    const regional = publicPlacesFor("", name);
    expect(new Set(regional.map((place) => place.city))).toEqual(
      new Set(cities),
    );
    for (const city of cities) {
      const places = publicPlacesFor(city, name);
      expect(places.length).toBeGreaterThanOrEqual(2);
      expect(places.every((place) => place.city === city)).toBe(true);
      const { points, viewport } = mapData([], { city, region: name }, places);
      expect(points.map(({ kind }) => kind)).toEqual(
        places.map(() => "public"),
      );
      expect(viewport).toEqual(
        places.map(({ latitude, longitude }) => [latitude, longitude]),
      );
    }
  }

  const places = publicPlacesFor("cacapava");
  const [shown] = places;
  const [elsewhere] = publicPlacesFor("Taubaté");
  expect(
    selectedMapItem(
      JSON.stringify({ type: "select", kind: "public", id: shown.id }),
      [],
      places,
    ),
  ).toEqual({ kind: "public", id: shown.id });
  expect(
    selectedMapItem(
      JSON.stringify({ type: "select", kind: "public", id: elsewhere.id }),
      [],
      places,
    ),
  ).toBeUndefined();
});

it("inclui saúde e turismo nos 14 municípios e pesquisa por nome, cidade e categoria", () => {
  const all = publicPlacesFor();
  expect(all.length).toBeGreaterThan(3000);
  expect(new Set(all.map(({ city }) => city)).size).toBe(14);

  for (const { cities } of regions) {
    for (const city of cities) {
      const groups = new Set(
        publicPlacesFor(city).map(({ category }) => publicPlaceTypes[category].group),
      );
      expect(groups.has("health")).toBe(true);
      expect(groups.has("leisure")).toBe(true);
    }
  }

  expect(searchPublicPlaces(all, "hospital paraibuna").map(({ name }) => name))
    .toContain("Santa Casa de Paraibuna");
  expect(searchPublicPlaces(all, "hospital ubatuba").map(({ name }) => name))
    .toContain("Santa Casa de Misericórdia de Ubatuba");
  expect(searchPublicPlaces(all, "sao bento mirante").length).toBeGreaterThan(0);
  expect(searchPublicPlaces(all, "xxxxxxxxxx")).toHaveLength(0);
});
