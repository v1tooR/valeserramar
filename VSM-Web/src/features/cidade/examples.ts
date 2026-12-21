import { type Guide } from "./schema";

export const cities = ["Campos do Jordão", "São José dos Campos", "Ubatuba"];
const centers = [
  [-22.74, -45.59],
  [-23.18, -45.88],
  [-23.43, -45.07],
];
export function examples(city: string): Guide {
  const i = cities.indexOf(city);
  if (i < 0) return { city, events: [], places: [], lines: [] };
  const [lat, lng] = centers[i];
  const point = (n: number) => ({
    latitude: lat + n * 0.001,
    longitude: lng + n * 0.0015,
  });
  const places = (
    ["square", "school", "ubs", "park", "waterfall"] as const
  ).flatMap((category, n) =>
    ["Horizonte", "Aurora"].map((suffix, j) => ({
      id: "demo-" + n + j,
      category,
      name:
        "Exemplo · " +
        ["Praça", "Escola", "UBS", "Parque", "Cachoeira"][n] +
        " " +
        suffix,
      ...point(2 * n + j),
      address: "Rua de exemplo, " + (n + 1) + j,
      hours: "Segunda a sexta, 8h às 17h",
      ...(n === 2
        ? { services: "Clínica geral pela manhã e vacinação das 13h às 16h" }
        : n >= 3
          ? {
              access: n === 4 ? "Trilha a pé" : "Entrada principal",
              fee: j ? "R$ 8,00" : "Gratuita",
              tips: "Leve água e siga a sinalização.",
            }
          : {}),
    })),
  );
  return {city,places,events:[],lines:[]};
}
