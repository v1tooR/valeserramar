import { allCities, cityKey, compareNames, regionForCity } from "../domain/catalog";
import { normalize } from "../domain/logic";
import type { Coordinates } from "./openStreetMap";
import snapshot from "./publicPlaces.data.json";

export const publicPlaceGroups = {
  health: "Saúde",
  leisure: "Turismo e lazer",
  education: "Educação e cultura",
  services: "Serviços públicos",
  safety: "Segurança",
  transport: "Transporte",
  infrastructure: "Estrutura pública",
} as const;

export type PublicPlaceGroup = keyof typeof publicPlaceGroups;

export const publicPlaceTypes = {
  hospital: { label: "Hospital", group: "health" },
  ambulance: { label: "Base do SAMU", group: "health" },
  urgentCare: { label: "Pronto atendimento", group: "health" },
  ubs: { label: "UBS", group: "health" },
  healthCenter: { label: "Unidade de saúde", group: "health" },
  pharmacy: { label: "Farmácia pública", group: "health" },
  square: { label: "Praça", group: "leisure" },
  park: { label: "Parque", group: "leisure" },
  beach: { label: "Praia", group: "leisure" },
  viewpoint: { label: "Mirante", group: "leisure" },
  waterfall: { label: "Cachoeira", group: "leisure" },
  attraction: { label: "Ponto turístico", group: "leisure" },
  trail: { label: "Acesso a trilha", group: "leisure" },
  sports: { label: "Esporte e recreação", group: "leisure" },
  reserve: { label: "Área natural", group: "leisure" },
  visitorCenter: { label: "Informação turística", group: "leisure" },
  museum: { label: "Museu", group: "education" },
  historicSite: { label: "Patrimônio histórico", group: "education" },
  culture: { label: "Espaço cultural", group: "education" },
  library: { label: "Biblioteca", group: "education" },
  school: { label: "Escola pública", group: "education" },
  childcare: { label: "Creche pública", group: "education" },
  university: { label: "Ensino superior público", group: "education" },
  cityHall: { label: "Prefeitura ou Câmara", group: "services" },
  government: { label: "Órgão público", group: "services" },
  socialService: { label: "Assistência social", group: "services" },
  courthouse: { label: "Fórum ou Justiça", group: "services" },
  postOffice: { label: "Correios", group: "services" },
  communityCenter: { label: "Centro comunitário", group: "services" },
  police: { label: "Polícia ou Guarda", group: "safety" },
  fireStation: { label: "Corpo de Bombeiros", group: "safety" },
  civilDefense: { label: "Defesa Civil", group: "safety" },
  lifeguard: { label: "Posto de guarda-vidas", group: "safety" },
  busStation: { label: "Rodoviária ou terminal de ônibus", group: "transport" },
  busStop: { label: "Ponto de ônibus", group: "transport" },
  ferry: { label: "Terminal de balsa", group: "transport" },
  trainStation: { label: "Estação ferroviária", group: "transport" },
  bicycle: { label: "Bicicletário público", group: "transport" },
  parking: { label: "Estacionamento público", group: "transport" },
  taxi: { label: "Ponto de táxi", group: "transport" },
  market: { label: "Feira ou mercado público", group: "infrastructure" },
  cemetery: { label: "Cemitério", group: "infrastructure" },
  restroom: { label: "Banheiro público", group: "infrastructure" },
  drinkingWater: { label: "Água potável", group: "infrastructure" },
  recycling: { label: "Ecoponto ou reciclagem", group: "infrastructure" },
  shelter: { label: "Abrigo público", group: "infrastructure" },
  charging: { label: "Recarga veicular pública", group: "infrastructure" },
} as const satisfies Record<string, { label: string; group: PublicPlaceGroup }>;

type PublicPlaceCategory = keyof typeof publicPlaceTypes;

export type PublicPlace = Coordinates & Partial<Omit<import("../features/cidade/schema").Guide["places"][number], "category">> & {
  id: string;
  name: string;
  city: string;
  category: PublicPlaceCategory;
};

type PlaceEntry = readonly [
  id: string,
  name: string,
  category: PublicPlaceCategory,
  latitude: number,
  longitude: number,
];

// Os pinos representam referências de acesso ou do próprio logradouro.
// Dados do OpenStreetMap sob ODbL 1.0: https://www.openstreetmap.org/copyright
const localLandmarks: Record<string, readonly PlaceEntry[]> = {
  Aparecida: [
    // https://www.cepsdobrasil.com.br/cep/12570-037
    ["benedito-meirelles", "Praça Doutor Benedito Meirelles", "square", -22.84335, -45.23059],
    // https://www.benditoguia.com.br/empresa/basilica-velha-de-nossa-senhora-aparecida-sp
    ["praca-da-matriz", "Praça Nossa Senhora Aparecida", "square", -22.847329, -45.229705],
  ],
  Caçapava: [
    // https://guiamapa.com/sp/cacapava/centro/praca-da-bandeira
    ["bandeira", "Praça da Bandeira", "square", -23.100554, -45.705478],
    // https://cepeddd.com/sp/cacapava/bairros/centro
    ["pedro-de-toledo", "Praça Doutor Pedro de Toledo", "square", -23.10169, -45.70794],
  ],
  "Campos do Jordão": [
    // https://cepeddd.com/sp/campos-do-jordao/bairros/capivari/ruas/praca-benedito-calixto
    ["capivari", "Praça São Benedito (Capivari)", "square", -22.718693, -45.566644],
    // https://www.benditoguia.com.br/empresa/parque-da-lagoinha-campos-do-jordao-sp
    ["lagoinha", "Parque da Lagoinha", "park", -22.709325, -45.548361],
  ],
  Caraguatatuba: [
    // https://guiamapa.com/sp/caraguatatuba/centro/praca-candido-mota
    ["candido-mota", "Praça Cândido Mota", "square", -23.621718, -45.41109],
    // CETESB: Apêndice C, Rede de amostragem, Praia Centro.
    ["praia-do-centro", "Praia do Centro", "beach", -23.623681, -45.407606],
  ],
  Cunha: [
    // https://mapcarta.com/pt/W545296893
    ["conego-siqueira", "Praça Cônego Siqueira", "square", -23.07493, -44.95957],
    // https://www.dosp.com.br/exibe_do.php?i=Mjg5MDQ3#page=8
    ["italo-francesa-morel", "Praça Ítalo Francesa Morel", "square", -23.074472, -44.965028],
  ],
  Ilhabela: [
    // https://site.buscarcep.com.br/endereco/11635136
    ["coronel-juliao", "Praça Coronel Julião de Moura Negrão", "square", -23.77854, -45.35832],
    // CETESB: Apêndice C, Rede de amostragem, Praia Perequê.
    ["pereque", "Praia do Perequê", "beach", -23.807256, -45.365325],
  ],
  "Monteiro Lobato": [
    // https://www.openstreetmap.org/way/220500316
    ["cunha-bueno", "Praça Deputado Antônio Sílvio Cunha Bueno", "square", -22.955595, -45.838356],
    // https://www.openstreetmap.org/way/922928719
    ["comendador-freire", "Praça Comendador Freire", "square", -22.954604, -45.838323],
  ],
  Paraibuna: [
    // CNES 2748010 e 4049039. Referência de acesso no portal Turismo Paraibuna.
    // https://turismo.paraibuna.sp.gov.br/o-que-fazer/historico-cultural/santa-casa-de-misericordia
    ["cnes-2748010", "Santa Casa de Paraibuna", "hospital", -23.387728, -45.661042],
    ["cnes-4049039", "Pronto Atendimento Municipal de Paraibuna", "urgentCare", -23.387728, -45.661042],
    // https://cnes2.datasus.gov.br/geo.asp?VUnidade=3535602748037
    ["cnes-2748037", "USF Centro Paraibuna", "healthCenter", -23.386, -45.662],
    // https://ecrie.com.br/sistema/conteudos/arquivo/a_63_0_1_09092025131545.pdf#page=36
    ["praca-da-matriz", "Praça da Matriz", "square", -23.386192, -45.662564],
    // https://postmapia.com/en/brazil/sao-paulo/paraibuna/ac-paraibuna
    ["manoel-de-carvalho", "Praça Manoel Antônio de Carvalho", "square", -23.38609, -45.66378],
  ],
  "Santo Antônio do Pinhal": [
    // https://cnes2.datasus.gov.br/geo.asp?VUnidade=3548202069679
    ["cnes-2069679", "Pronto Atendimento Municipal de Santo Antônio do Pinhal", "urgentCare", -22.827, -45.663],
    // https://programeviagem.com/destinos-de-viagem/destinos-de-viagem-brasil/atracoes-turisticas-de-sao-paulo/sao-paulo-vale-do-paraiba-central/
    ["artesao", "Praça do Artesão", "square", -22.82517, -45.66339],
    ["cruzeiro", "Mirante do Cruzeiro", "viewpoint", -22.825834, -45.663343],
  ],
  "São Bento do Sapucaí": [
    // https://cepeddd.com/sp/sao-bento-do-sapucai/bairros/---/ruas
    ["marcondes-salgado", "Praça General Marcondes Salgado", "square", -22.6865, -45.730585],
    ["sao-benedito", "Praça São Benedito", "square", -22.685874, -45.732801],
  ],
  "São José dos Campos": [
    // https://guiamapa.com/sp/sao-jose-dos-campos/centro/praca-afonso-pena
    ["afonso-pena", "Praça Afonso Pena", "square", -23.185381, -45.887493],
    // https://mapcarta.com/pt/33036244
    ["vicentina-aranha", "Parque Vicentina Aranha", "park", -23.19825, -45.89704],
  ],
  "São Sebastião": [
    // https://cepeddd.com/sp/sao-sebastiao/bairros/centro/ruas/praca-major-joao-fernandes
    ["major-joao-fernandes", "Praça Major João Fernandes", "square", -23.80286, -45.40087],
    // CETESB: Qualidade das Praias Litorâneas, referência em frente à Alameda das Corvinas.
    ["arrastao", "Praia do Arrastão", "beach", -23.770658, -45.403297],
  ],
  Taubaté: [
    // https://www.mypacer.com/parks/223680/praca-dom-epaminondas-taubate
    ["dom-epaminondas", "Praça Dom Epaminondas", "square", -23.02657, -45.55564],
    // https://www.taubate.sp.gov.br/anexos/licitacao/pregao/pregao%2034218%20ps%20conexao%20internet.pdf#page=42
    ["vale-do-itaim", "Parque Natural Municipal Vale do Itaim", "park", -23.03733, -45.53386],
  ],
  Ubatuba: [
    // https://pt-br.topographic-map.com/map-s2xbs8/Pra%C3%A7a-da-Baleia/
    ["baleia", "Praça da Baleia", "square", -23.447305, -45.067475],
    // https://turismo.ubatuba.sp.gov.br/praias/praia-do-iperoig-ou-cruzeiro/
    ["iperoig", "Praia do Iperoig (Cruzeiro)", "beach", -23.4395, -45.0691],
  ],
};

const snapshotPlaces: Record<string, readonly (readonly unknown[])[]> = snapshot.places;

function isPlaceEntry(entry: readonly unknown[]): entry is PlaceEntry {
  const [id, name, category, latitude, longitude] = entry;
  return entry.length === 5
    && typeof id === "string"
    && typeof name === "string"
    && typeof category === "string"
    && Object.hasOwn(publicPlaceTypes, category)
    && typeof latitude === "number" && Math.abs(latitude) <= 90
    && typeof longitude === "number" && Math.abs(longitude) <= 180;
}
const placesByCity = new Map(
  allCities.map((city) => {
    const key = cityKey(city);
    const landmarks = localLandmarks[city] ?? [];
    const knownNames = new Set(landmarks.map(([, name]) => normalize(name)));
    const mapped = (snapshotPlaces[city] ?? []).filter(isPlaceEntry)
      .filter(([, name]) => !knownNames.has(normalize(name)));
    const places = [...landmarks, ...mapped].map(([id, name, category, latitude, longitude]): PublicPlace => ({
      id: `${key}-${id}`,
      name,
      city,
      category,
      latitude,
      longitude,
    })).sort((a, b) => compareNames(a.name, b.name));
    return [key, places] as const;
  }),
);
const allPublicPlaces = [...placesByCity.values()].flat();

export function publicPlacesFor(city = "", region = "") {
  if (city) return placesByCity.get(cityKey(city)) ?? [];
  return region
    ? allPublicPlaces.filter((place) => regionForCity(place.city) === region)
    : allPublicPlaces;
}

export function searchPublicPlaces<T extends Pick<PublicPlace,"name"|"city"|"category">>(places: readonly T[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return places;
  return places.filter(({ name, city, category }) => {
    const { label, group } = publicPlaceTypes[category];
    const searchable = normalize(`${name} ${city} ${label} ${publicPlaceGroups[group]}`);
    return words.every((word) => searchable.includes(word));
  });
}
