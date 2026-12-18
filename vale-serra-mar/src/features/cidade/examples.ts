import { categories, type Guide } from "./schema";
import { local, shift } from "./time";
export const cities = ["Campos do Jordão", "São José dos Campos", "Ubatuba"];
const centers = [
  [-22.74, -45.59],
  [-23.18, -45.88],
  [-23.43, -45.07],
];
export function examples(city: string, now = Date.now()): Guide {
  const i = cities.indexOf(city),
    today = local(now).day;
  if (i < 0) return { city, events: [], places: [], lines: [] };
  const [lat, lng] = centers[i];
  const point = (n: number) => ({
    latitude: lat + n * 0.001,
    longitude: lng + n * 0.0015,
  });
  const names = [
    "Festa das cores",
    "Jazz na praça",
    "Encontro de corais",
    "Pedalada em família",
    "Feira de artesanato",
    "Histórias do vale",
    "Festival da primavera",
    "Concerto ao luar",
  ];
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
  const events = names.map((title, n) => {
    const day = shift(today, [0, 0, 0, 1, 2, 3, 5, 7][n]),
      hour = [15, 18, 21, 8, 10, 19, 17, 20][n];
    const stamp = (h: number) =>
      day + "T" + String(h).padStart(2, "0") + ":00:00-03:00";
    const venue = places[n % 2];
    return {
      id: "evento-" + day + "-" + n,
      title,
      description:
        "Programação fictícia de " +
        city +
        " para testar o guia. " +
        [
          "Oficinas de pintura e brincadeiras para famílias.",
          "Apresentação instrumental ao ar livre.",
          "Repertório de música sacra com corais convidados.",
          "Passeio de bicicleta com saída em grupo.",
          "Cerâmica, bordado e outras criações locais.",
          "Espetáculo infantil inspirado nas lendas da região.",
          "Tarde de música e dança.",
          "Recital de cordas ao ar livre.",
        ][n],
      start: stamp(hour),
      end: stamp(hour + 2),
      venue: venue.name,
      address: venue.address,
      ...point(n % 2),
      category: categories[n % 6],
      free: n % 3 !== 2,
    };
  });
  const lines = [
    "Circular do Vale",
    "Jardim das Flores",
    "Expresso Regional",
  ].map((name, n) => {
    const from = "Terminal Central",
      to =
        n === 2
          ? cities[(i + 1) % 3]
          : ["Bairro Horizonte", "Jardim das Flores"][n];
    return {
      id: "linha-" + n,
      number: String(101 + n),
      name,
      from,
      to,
      direction: from + " → " + to,
      intercity: n === 2,
      weekdays: Array.from(
        { length: 18 },
        (_, k) => String(k + 5).padStart(2, "0") + ":" + ["10", "25", "45"][n],
      ),
      saturday: ["07:00", "12:00", "18:00", "21:00"],
      sunday: ["08:00", "14:00", "19:00"],
      stops: [from, "Praça Aurora", "Parque Horizonte", to],
      fare: n === 2 ? 24 : 5.5,
      company: "Via de exemplo",
      updated: today,
      holidays: [],
    };
  });
  return { city, places, events, lines };
}
