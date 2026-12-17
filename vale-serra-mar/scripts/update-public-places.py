"""Refresh the offline public layer from an OSM PBF and IBGE municipal GeoJSON.

Requires osmium and shapely. The mesh directory holds one GeoJSON per IBGE
code, retrieved from the IBGE Malhas API at the maximum available detail.
Pass the dated PBF download URL as --source.
"""

from argparse import ArgumentParser
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
from unicodedata import normalize

import osmium
from shapely import STRtree, from_wkb, make_valid
from shapely.geometry import LineString, Point, Polygon, shape


MUNICIPALITIES = {
    "Aparecida": 3502507,
    "Caçapava": 3508504,
    "Campos do Jordão": 3509700,
    "Caraguatatuba": 3510500,
    "Cunha": 3513603,
    "Ilhabela": 3520400,
    "Monteiro Lobato": 3531704,
    "Paraibuna": 3535606,
    "Santo Antônio do Pinhal": 3548203,
    "São Bento do Sapucaí": 3548609,
    "São José dos Campos": 3549904,
    "São Sebastião": 3550704,
    "Taubaté": 3554102,
    "Ubatuba": 3555406,
}

AMENITIES = {
    "townhall": "cityHall",
    "courthouse": "courthouse",
    "public_building": "government",
    "police": "police",
    "fire_station": "fireStation",
    "library": "library",
    "arts_centre": "culture",
    "theatre": "culture",
    "community_centre": "communityCenter",
    "social_facility": "socialService",
    "post_office": "postOffice",
    "bus_station": "busStation",
    "ferry_terminal": "ferry",
    "taxi": "taxi",
    "marketplace": "market",
    "grave_yard": "cemetery",
    "toilets": "restroom",
    "drinking_water": "drinkingWater",
    "recycling": "recycling",
}
TOURISM = {
    "attraction": "attraction",
    "viewpoint": "viewpoint",
    "museum": "museum",
    "gallery": "culture",
    "artwork": "historicSite",
    "theme_park": "attraction",
}
PUBLIC_OPERATOR_TYPES = {"government", "public", "municipal", "state", "federal"}
PUBLIC_NAME = re.compile(
    r"\b(municipal|estadual|federal|prefeitura|secretaria|municipio|"
    r"sus|ubs|usf|esf|caps|emef|emeb|emei|emeief|emefei|"
    r"etec|fatec|ifsp|unesp|usp|unifesp|cras|creas|ecoponto)\b"
    r"|^(e\s+m|e\s+e|e\s+m\s+e\s+f|e\s+m\s+e\s+i)\b"
)
PUBLIC_HEALTH = re.compile(
    r"\b(unidade basica de saude|posto de saude|postinho|"
    r"atencao psicossocial|centro de saude|saude da familia|"
    r"ubs|usf|esf|caps|ame de|policlinica municipal)\b"
)
PUBLIC_HOSPITAL = re.compile(
    r"\b(santa casa|hospital (municipal|regional|estadual|universitario)|"
    r"hospital de clinicas de sao sebastiao|fusam|casa de saude stella maris)\b"
)
HOSPITAL_DEPARTMENT = re.compile(r"\b(ambulatorio|clinica|diagnostico|ultrassom|laboratorio)\b")
COMMERCIAL_ATTRACTION = re.compile(r"\b(resort|hotel|pousada|hostel|shopping|fabrica de chocolate)\b")
URGENT_CARE = re.compile(r"\b(upa|pronto atendimento|pronto socorro)\b")
HISTORIC_TYPES = {
    "archaeological_site", "building", "castle", "city_gate", "citywalls",
    "fort", "memorial", "monument", "ruins", "ship",
}

OSM_KEYS = (
    "amenity", "healthcare", "office", "government", "emergency", "leisure",
    "tourism", "historic", "landuse", "natural", "waterway", "railway",
    "highway", "public_transport", "aerialway", "man_made", "boundary",
)
GENERIC_NAMES = {
    "busStop": "Ponto de ônibus",
    "taxi": "Ponto de táxi",
    "restroom": "Banheiro público",
    "drinkingWater": "Água potável",
    "recycling": "Ponto de reciclagem",
    "lifeguard": "Posto de guarda-vidas",
    "bicycle": "Bicicletário público",
    "parking": "Estacionamento público",
    "charging": "Recarga veicular pública",
    "trail": "Acesso a trilha",
}


def search_key(value):
    plain = normalize("NFKD", value).encode("ascii", "ignore").decode().lower()
    return " ".join(re.findall(r"[a-z0-9]+", plain))


def display_name(tags):
    name = tags.get("name:pt") or tags.get("name") or tags.get("official_name") or ""
    return " ".join(name.split())


def classify(tags, name):
    access = tags.get("access")
    if access in {"private", "no", "customers", "permit"}:
        return None

    amenity, healthcare, leisure = (tags.get(key) for key in ("amenity", "healthcare", "leisure"))
    tourism, emergency = tags.get("tourism"), tags.get("emergency")
    descriptor = search_key(" ".join((name, tags.get("operator", ""))))
    operator_type = tags.get("operator:type")
    publicly_run = operator_type in PUBLIC_OPERATOR_TYPES or bool(PUBLIC_NAME.search(descriptor))
    public_access = access in {"yes", "public", "permissive"}
    private_operator = operator_type in {"private", "business", "commercial"} and not publicly_run

    if "hospital de custodia" in descriptor:
        return None
    if emergency == "ambulance_station" or re.search(r"\bsamu\b", search_key(name)):
        return "ambulance" if not private_operator else None
    if emergency == "emergency_ward_entrance" or (
        amenity in {"hospital", "clinic", "doctors"} or healthcare
    ) and URGENT_CARE.search(descriptor):
        return "urgentCare" if not private_operator else None
    if amenity == "pharmacy" or healthcare == "pharmacy":
        return "pharmacy" if publicly_run else None
    is_health_facility = amenity in {"clinic", "doctors", "health_post", "dentist", "hospital"} or healthcare
    if is_health_facility and PUBLIC_HEALTH.search(search_key(name)):
        return "healthCenter" if not private_operator else None
    if amenity == "hospital" or healthcare == "hospital":
        if HOSPITAL_DEPARTMENT.search(search_key(name)):
            return "healthCenter" if publicly_run and not private_operator else None
        if PUBLIC_HOSPITAL.search(descriptor):
            return "hospital"
        return "hospital" if publicly_run and not private_operator else None
    if is_health_facility and publicly_run:
        return "healthCenter"

    if amenity in {"school", "kindergarten", "childcare", "college", "university"}:
        if not publicly_run and tags.get("school:ownership") != "public":
            return None
        if amenity in {"kindergarten", "childcare"}:
            return "childcare"
        return "university" if amenity in {"college", "university"} else "school"

    if emergency in {"lifeguard", "lifeguard_base", "lifeguard_tower", "lifeguard_platform"}:
        return "lifeguard"
    if "defesa civil" in descriptor and (publicly_run or tags.get("office") == "government"):
        return "civilDefense"
    if "guarda municipal" in descriptor or "policia municipal" in descriptor:
        return "police"
    if tags.get("office") == "government" or tags.get("government"):
        if re.search(r"\b(prefeitura|camara municipal)\b", descriptor):
            return "cityHall"
        if re.search(r"\b(cras|creas|assistencia social)\b", descriptor):
            return "socialService"
        return "government"
    if amenity == "social_facility" and not publicly_run:
        return None
    if amenity in AMENITIES:
        return AMENITIES[amenity] if not private_operator else None

    if leisure in {"park", "garden"}:
        return "park"
    if tags.get("place") == "square":
        return "square"
    if tags.get("natural") == "beach":
        return "beach"
    if tags.get("waterway") == "waterfall":
        return "waterfall"
    if tags.get("leisure") == "nature_reserve" or tags.get("boundary") in {"national_park", "protected_area"}:
        return "reserve"
    if tags.get("landuse") == "cemetery":
        return "cemetery"
    if tourism == "information" and tags.get("information") in {"office", "visitor_centre"}:
        return "visitorCenter"
    if tags.get("highway") == "trailhead":
        return "trail"
    if tourism in TOURISM:
        if tourism == "attraction" and (tags.get("shop") or COMMERCIAL_ATTRACTION.search(search_key(name))):
            return None
        return TOURISM[tourism]
    if tags.get("historic") in HISTORIC_TYPES:
        return "historicSite"
    if leisure in {"sports_centre", "recreation_ground", "pitch", "playground", "stadium", "swimming_pool"}:
        return "sports" if not private_operator and (public_access or publicly_run or name) else None

    if tags.get("railway") in {"station", "halt", "tram_stop"}:
        return "trainStation"
    if tags.get("highway") == "bus_stop" or tags.get("public_transport") == "platform" and tags.get("bus") == "yes":
        return "busStop"
    if tags.get("aerialway") == "station":
        return "attraction"
    if (publicly_run or public_access) and not private_operator:
        return {
            "parking": "parking", "bicycle_parking": "bicycle",
            "charging_station": "charging", "shelter": "shelter",
        }.get(amenity)
    return None


def municipal_shapes(mesh_directory):
    geometries = []
    for name, code in MUNICIPALITIES.items():
        path = mesh_directory / f"{code}.geojson"
        features = json.loads(path.read_bytes())["features"]
        if len(features) != 1 or features[0]["properties"]["codarea"] != str(code):
            raise ValueError(f"Malha do município incorreta: {name}, {path}")
        geometry = make_valid(shape(features[0]["geometry"]))
        if geometry.is_empty:
            raise ValueError(f"Malha vazia: {path}")
        geometries.append(geometry)
    return STRtree(geometries)


def location(obj, bounds, wkb):
    if obj.is_node():
        lon, lat = obj.location.lon, obj.location.lat
        return ("n", obj.id, Point(lon, lat)) if inside(lon, lat, bounds) else None
    if obj.is_way():
        nodes = [(n.lon, n.lat) for n in obj.nodes if n.location.valid()]
        if len(nodes) < 2 or not any(inside(lon, lat, bounds) for lon, lat in nodes):
            return None
        geometry = Polygon(nodes) if len(nodes) >= 4 and obj.is_closed() else LineString(nodes)
        pin = geometry.representative_point() if obj.is_closed() else geometry.interpolate(0.5, normalized=True)
        return "w", obj.id, pin
    if obj.is_area() and not obj.from_way():
        first_outer = next(iter(obj.outer_rings()), ())
        if not any(inside(n.lon, n.lat, bounds) for n in first_outer if n.location.valid()):
            return None
        geometry = from_wkb(bytes.fromhex(wkb.create_multipolygon(obj)))
        return "r", obj.orig_id(), geometry.representative_point()
    return None


def inside(lon, lat, bounds):
    west, south, east, north = bounds
    return west <= lon <= east and south <= lat <= north


def is_duplicate(places, entry):
    _, _, category, lat, lon = entry
    tolerance = 0.00035 if category == "busStop" else 0.0009
    return any(abs(lat - old[3]) < tolerance and abs(lon - old[4]) < tolerance for old in places)


def extract(pbf, mesh_directory):
    cities = tuple(MUNICIPALITIES)
    tree = municipal_shapes(mesh_directory)
    bounds = (
        min(g.bounds[0] for g in tree.geometries),
        min(g.bounds[1] for g in tree.geometries),
        max(g.bounds[2] for g in tree.geometries),
        max(g.bounds[3] for g in tree.geometries),
    )
    wkb = osmium.geom.WKBFactory()
    tags_filter = osmium.filter.KeyFilter(*OSM_KEYS, "place")
    places = {city: [] for city in cities}
    by_name = defaultdict(list)
    kinds = Counter()
    stream = osmium.FileProcessor(str(pbf)).with_locations().with_areas(tags_filter).with_filter(tags_filter)
    for obj in stream:
        if obj.is_area() and obj.from_way():
            continue
        name = display_name(obj.tags)
        category = classify(obj.tags, name)
        if not category:
            continue
        if not name:
            name = GENERIC_NAMES.get(category)
            if not name:
                continue
            reference = obj.tags.get("local_ref") or obj.tags.get("addr:street")
            if reference:
                name += f" · {reference}"
        result = location(obj, bounds, wkb)
        if result is None:
            continue
        kind, osm_id, point = result
        matches = tree.query(point, predicate="covered_by")
        if not len(matches):
            continue
        city = cities[int(matches[0])]
        entry = [f"osm-{kind}{osm_id}", name, category, round(point.y, 6), round(point.x, 6)]
        named = by_name[(city, category, search_key(name))]
        if not is_duplicate(named, entry):
            named.append(entry)
            places[city].append(entry)
            kinds[category] += 1

    empty = [city for city, entries in places.items() if not entries]
    if empty:
        raise ValueError(f"Municípios sem dados no arquivo OSM: {', '.join(empty)}")
    for city, entries in places.items():
        entries.sort(key=lambda entry: (search_key(entry[1]), entry[0]))
        print(f"{city}: {len(entries)} lugares")
    print(f"Total: {sum(kinds.values())} lugares, {len(kinds)} categorias")
    return places


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("pbf", type=Path)
    parser.add_argument("meshes", type=Path)
    parser.add_argument("--source", required=True, help="URL do arquivo OSM usado")
    parser.add_argument("--output", type=Path, default=Path("src/maps/publicPlaces.data.json"))
    args = parser.parse_args()

    places = extract(args.pbf, args.meshes)
    source = {
        "attribution": "© OpenStreetMap contributors",
        "license": "ODbL-1.0",
        "licenseUrl": "https://www.openstreetmap.org/copyright",
        "extract": args.source,
        "municipalMeshes": "https://servicodados.ibge.gov.br/api/v3/malhas",
    }
    with args.output.open("w", encoding="utf-8") as result:
        result.write("{\n")
        result.write(f'  "source": {json.dumps(source, ensure_ascii=False)},\n')
        result.write('  "places": {\n')
        for index, (city, entries) in enumerate(places.items()):
            rows = ",\n".join(f"      {json.dumps(entry, ensure_ascii=False)}" for entry in entries)
            comma = "," if index < len(places) - 1 else ""
            result.write(f'    "{city}": [\n{rows}\n    ]{comma}\n')
        result.write("  }\n}\n")


if __name__ == "__main__":
    main()
