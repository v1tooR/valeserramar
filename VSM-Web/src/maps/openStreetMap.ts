import { cityKey, compareNames, regions } from "../domain/catalog";
import type { Business } from "../domain/models";
import { leafletCSS, leafletJS } from "./leafletBundle";
import { leafletMarkerClusterJS } from "./leafletMarkerCluster";
import { publicPlaceTypes, type PublicPlace } from "./publicPlaces";

type MapArea = {
  city?: string;
  region?: string;
};

export type MapProps = MapArea & {
  businesses: readonly Business[];
  publicPlaces: readonly PublicPlace[];
  onSelect: (item: MapSelection) => void;
};

export type Coordinates = { latitude: number; longitude: number };
export type MapSelection = { kind: "business" | "public"; id: string };
type MapPoint = [latitude: number, longitude: number];
type LocatedBusiness = Business & { latitude: number; longitude: number };
export const businessPinColor = "#06382F";
export const publicPinColor = "#00648E";

// Sedes municipais do IBGE, Localidades do Brasil, Censo 2022.
const cityCenters = {
  Caçapava: [-23.0971, -45.7078],
  Taubaté: [-23.0312, -45.5655],
  "São José dos Campos": [-23.1849, -45.8786],
  Aparecida: [-22.8489, -45.2285],
  Cunha: [-23.076, -44.9593],
  Paraibuna: [-23.3873, -45.6634],
  "Campos do Jordão": [-22.7418, -45.5949],
  "Santo Antônio do Pinhal": [-22.8255, -45.662],
  "São Bento do Sapucaí": [-22.6896, -45.7309],
  "Monteiro Lobato": [-22.9559, -45.8389],
  Ubatuba: [-23.433, -45.0782],
  Caraguatatuba: [-23.6193, -45.4098],
  Ilhabela: [-23.8144, -45.3655],
  "São Sebastião": [-23.8049, -45.4015],
} satisfies Record<string, MapPoint>;

const centersByCity = new Map(
  Object.entries(cityCenters).map(([city, center]) => [cityKey(city), center]),
);

export function locatedBusinesses(businesses: readonly Business[]) {
  return businesses.filter(
    (b): b is LocatedBusiness =>
      b.status === "Aprovado" &&
      typeof b.latitude === "number" &&
      Number.isFinite(b.latitude) &&
      Math.abs(b.latitude) <= 90 &&
      typeof b.longitude === "number" &&
      Number.isFinite(b.longitude) &&
      Math.abs(b.longitude) <= 180,
  );
}

export function nearbyBusinesses(businesses: Business[], position: Coordinates) {
  const radians = Math.PI / 180;
  return locatedBusinesses(businesses)
    .map((business) => {
      const latitude = business.latitude * radians;
      const origin = position.latitude * radians;
      const deltaLongitude = (business.longitude - position.longitude) * radians;
      const a = Math.sin((latitude - origin) / 2) ** 2 +
        Math.cos(origin) * Math.cos(latitude) * Math.sin(deltaLongitude / 2) ** 2;
      const distance = 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
      return { business, distance };
    })
    .sort((a, b) => a.distance - b.distance || compareNames(a.business.name, b.business.name));
}

function areaCoordinates({ city = "", region = "" }: MapArea): MapPoint[] {
  const center = centersByCity.get(cityKey(city));
  if (center) return [center];

  const selectedRegion = regions.find(({ name }) => name === region);
  return selectedRegion
    ? selectedRegion.cities
        .map((name) => centersByCity.get(cityKey(name)))
        .filter((center) => center !== undefined)
    : Object.values(cityCenters);
}

export function selectedMapItem(
  data: string,
  businesses: readonly Business[],
  publicPlaces: readonly PublicPlace[],
): MapSelection | undefined {
  try {
    const value = JSON.parse(data);
    if (value?.type !== "select" || typeof value.id !== "string") return;
    const id: string = value.id;
    if (value.kind === "public" && publicPlaces.some((place) => place.id === id)) {
      return { kind: "public", id };
    }
    if (value.kind === "business" && locatedBusinesses(businesses).some((b) => b.id === id)) {
      return { kind: "business", id };
    }
  } catch {
    return undefined;
  }
}

export function mapHTML(
  businesses: readonly Business[],
  area: MapArea = {},
  publicPlaces: readonly PublicPlace[] = [],
) {
  const points = [
    ...locatedBusinesses(businesses).map((b) => ({
      kind: "business",
      id: b.id,
      name: b.name,
      lat: b.latitude,
      lng: b.longitude,
    })),
    ...publicPlaces.map((place) => ({
      kind: "public",
      id: place.id,
      name: place.name,
      symbol: place.category,
      category: publicPlaceTypes[place.category].label,
      lat: place.latitude,
      lng: place.longitude,
    })),
  ];
  const viewport = points.length
    ? points.map(({ lat, lng }) => [lat, lng])
    : areaCoordinates(area);
  const maxZoom = area.city && publicPlaces.length ? 16 : 14;
  const data = JSON.stringify({ points, viewport, maxZoom })
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
  <style>${leafletCSS}
  html,body,#map{height:100%;width:100%;margin:0}body{font-family:Arial,sans-serif;background:#e8f4ed}
  .leaflet-control-attribution{font-size:10px!important;max-width:calc(100vw - 20px);white-space:normal}
  #status{position:absolute;top:12px;left:55px;right:12px;z-index:1000;padding:10px;border-radius:10px;background:white;color:#163e32;font-size:12px;box-shadow:0 2px 8px #0002}
  #retry{min-height:44px;margin-left:8px;color:#1d6b54;border:0;background:#e8f4ed;padding:6px;border-radius:6px}
  .leaflet-control-zoom a{width:44px!important;height:44px!important;line-height:44px!important}.guide-pin:before{content:"";position:absolute;inset:-13px}
  .guide-pin{box-sizing:border-box;border:3px solid white;border-radius:50%;background:${businessPinColor};box-shadow:0 2px 4px #0005}
  .guide-pin.public-pin{background:${publicPinColor};border-radius:7px}
  .guide-pin.public-pin{display:grid;place-items:center}
  .guide-cluster{box-sizing:border-box;display:grid;place-items:center;border:3px solid white;border-radius:50%;background:${publicPinColor};color:white;font-size:13px;font-weight:700;box-shadow:0 2px 4px #0005}
  .guide-pin:focus-visible,.guide-cluster:focus-visible{outline:3px solid #152d25;outline-offset:2px}
  </style></head><body><div id="map" aria-label="Mapa de negócios e locais públicos"></div><div id="status" role="status">Carregando mapa…</div>
  <script>${leafletJS}\n${leafletMarkerClusterJS}\n</script><script>
  const data=${data};
  const status=document.getElementById('status');
  const map=L.map('map',{zoomAnimation:!window.matchMedia("(prefers-reduced-motion: reduce)").matches,zoomControl:true,attributionControl:true});
  if(data.viewport.length===1)map.setView(data.viewport[0],data.maxZoom);
  else map.fitBounds(data.viewport,{padding:[32,32],maxZoom:data.maxZoom});
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    minZoom:3,maxZoom:19,keepBuffer:0,updateWhenIdle:true,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>'
  });
  let failed=false;
  let loadTimeout;
  function unavailable(){
    status.hidden=false;
    status.textContent='Não foi possível carregar parte do mapa. Verifique sua conexão.';
    const button=document.createElement('button');
    button.id='retry';
    button.textContent='Tentar novamente';
    button.onclick=()=>{
      status.textContent='Carregando mapa…';
      beginLoading();
      layer.redraw();
    };
    status.appendChild(button);
  }
  function beginLoading(){
    failed=false;
    clearTimeout(loadTimeout);
    loadTimeout=setTimeout(unavailable,15000);
  }
  layer.on('loading',beginLoading);
  layer.on('tileerror',()=>{failed=true;});
  layer.on('load',()=>{
    clearTimeout(loadTimeout);
    if(failed)unavailable();
    else status.hidden=true;
  });
  layer.addTo(map);
  function send(point){const message=JSON.stringify({type:'select',kind:point.kind,id:point.id});
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(message);
    else window.parent.postMessage(message,'*');}
  const symbols={
    square:'M3 3H17V17H3Z M3 10H17 M10 3V17',
    school:'M10 6L3 3V15L10 18L17 15V3L10 6V18',
    ubs:'M10 3V17 M3 10H17',
    waterfall:'M10 2Q-3 17 10 18Q23 17 10 2Z M7 12L9 15',
    park:'M10 2L3 14H17L10 2 M10 14V18'
  };
  const publicMarkers=L.markerClusterGroup({
    animate:false,
    showCoverageOnHover:false,
    maxClusterRadius:42,
    chunkedLoading:true,
    chunkInterval:16,
    chunkDelay:16,
    iconCreateFunction(cluster){
      const count=cluster.getChildCount();
      const label=document.createElement('span');
      label.textContent=count;
      label.setAttribute('aria-label',count+' locais públicos, ampliar');
      return L.divIcon({className:'guide-cluster',html:label,iconSize:[44,44]});
    }
  }).addTo(map);
  const grouped=[];
  data.points.forEach(p=>{
    const label=document.createElement('span');
    label.textContent=p.category?p.name+' · '+p.category:p.name;
    const isPublic=p.kind==='public';
    const path=isPublic&&Object.prototype.hasOwnProperty.call(symbols,p.symbol)?symbols[p.symbol]:null;
    const html=path?'<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="white" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>':'';
    const icon=L.divIcon({html,className:isPublic?'guide-pin public-pin':'guide-pin',iconSize:[24,24],iconAnchor:[12,12]});
    const marker=L.marker([p.lat,p.lng],{icon,title:p.name,zIndexOffset:isPublic?100:0});
    marker.on('add',()=>marker.getElement().setAttribute('aria-label',label.textContent));
    marker.bindTooltip(label,{direction:'top',offset:[0,-10]});
    marker.on('click',()=>{marker.openTooltip();send(p);});
    if(isPublic)grouped.push(marker);
    else marker.addTo(map);
  });
  publicMarkers.addLayers(grouped);
  window.addEventListener('resize',()=>map.invalidateSize());
  </script></body></html>`;
}
