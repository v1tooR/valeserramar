import React, { useMemo, useState } from "react";
import { Text, View, ScrollView } from "react-native";
import {
  Page,
  Field,
  Chip,
  Row,
  Button,
  Section,
  Notice,
  type IconName,
} from "../../components/ui";
import { useNav, type ScreenProps } from "../../navigation";
import { useStore } from "../../store";
import { styles as s } from "../../theme";
import {
  publicPlaceTypes as types,
  publicPlaceGroups as groups,
  searchPublicPlaces,
  type PublicPlace,
  type PublicPlaceGroup,
} from "../../maps/publicPlaces";
import { directionsToPoint, openExternal } from "../../services/external";
import { useGuide } from "../cidade/service";
import { BusBoard } from "../onibus/BusBoard";
import { Details } from "./Details";
import {
  directoryPlaces,
  type DirectoryPlace,
  healthSource,
} from "./directory";

const icons: Record<PublicPlaceGroup, IconName> = {
  health: "heart",
  services: "briefcase",
  education: "book-open",
  safety: "shield",
  transport: "navigation",
  leisure: "sun",
  infrastructure: "layers",
};
const keys = Object.keys(icons) as PublicPlaceGroup[];
const label = (group: PublicPlaceGroup) =>
  group === "services" ? "Órgãos e assistência" : groups[group];
export function Services() {
  const {
    state: { city },
  } = useStore();
  return (
    <Page brand tab="Services">
      <Directory key={city} city={city} />
    </Page>
  );
}
function Directory({ city }: { city: string }) {
  const nav = useNav();
  const guide = useGuide(city);
  const places = useMemo(
    () => directoryPlaces(city, guide.data),
    [city, guide.data],
  );
  const [query, setQuery] = useState("");
  const searching = !!query.trim();
  if (!city)
    return (
      <Button
        title="Escolher cidade"
        onPress={() => nav.navigate("ChooseCity")}
      />
    );
  return (
    <>
      <Text accessibilityRole="header" style={s.title}>
        Serviços públicos
      </Text>
      <Field
        label="Buscar locais"
        placeholder="Ex. UBS, escola ou praça"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        action={
          query
            ? { icon: "x", label: "Limpar busca", onPress: () => setQuery("") }
            : undefined
        }
      />
      {searching ? (
        <Results key={query} places={searchPublicPlaces(places, query)} />
      ) : (
        <>
          <BusBoard result={guide} />
          <Row
            title="Agenda cultural"
            icon="calendar"
            subtitle="Eventos e programação da cidade"
            onPress={() => nav.navigate("Events", { guideCity: city })}
          />
          <Section title="Locais por categoria" />
          <View style={[s.card, { padding: 0, gap: 0 }]}>
            {keys.map((group) => {
              const list = places.filter(
                (p) => types[p.category].group === group,
              );
              if (!list.length) return null;
              const examples = Array.from(
                new Set(list.map((p) => types[p.category].label)),
              ).slice(0, 3);
              return (
                <Row
                  continuous
                  key={group}
                  title={label(group)}
                  icon={icons[group]}
                  subtitle={examples.join(" · ")}
                  onPress={() =>
                    nav.navigate("PublicDirectory", {
                      guideCity: city,
                      publicGroup: group,
                    })
                  }
                />
              );
            })}
          </View>
          {!places.length && !guide.loading && (
            <Notice>Nenhum local cadastrado nesta cidade.</Notice>
          )}
        </>
      )}
    </>
  );
}
export function PublicDirectory({ route }: ScreenProps) {
  const city = route.params?.guideCity ?? "";
  const group = route.params?.publicGroup;
  const guide = useGuide(city);
  const list = useMemo(
    () =>
      directoryPlaces(city, guide.data).filter(
        (p) => types[p.category].group === group,
      ),
    [city, group, guide.data],
  );
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<PublicPlace["category"]>();
  const options = Array.from(new Set(list.map((p) => p.category))).sort(
    (a, b) => types[a].label.localeCompare(types[b].label, "pt-BR"),
  );
  const active = kind && options.includes(kind) ? kind : undefined;
  return (
    <Page title={group ? label(group) : "Locais públicos"} subtitle={city}>
      <Field
        label="Buscar nesta categoria"
        placeholder="Nome ou tipo de local"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
      />
      {options.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <Chip
            title="Todos"
            selected={!active}
            onPress={() => setKind(undefined)}
          />
          {options.map((k) => (
            <Chip
              key={k}
              title={types[k].label}
              selected={k === active}
              onPress={() => setKind(k)}
            />
          ))}
        </ScrollView>
      )}
      <Results
        key={JSON.stringify([query, active])}
        places={searchPublicPlaces(
          active ? list.filter((p) => p.category === active) : list,
          query,
        )}
      />
    </Page>
  );
}
function Results({ places }: { places: readonly DirectoryPlace[] }) {
  const [limit, setLimit] = useState(20);
  const nav = useNav();
  if (!places.length)
    return <Notice>Nenhum local encontrado. Tente outro nome ou tipo.</Notice>;
  return (
    <>
      <Text style={s.muted} accessibilityLiveRegion="polite">
        {places.length === 1 ? "1 local" : places.length + " locais"}
      </Text>
      <View style={[s.card, { padding: 0, gap: 0 }]}>
        {places.slice(0, limit).map((place) => (
          <Row
            continuous
            key={place.id}
            title={place.name}
            icon={icons[types[place.category].group]}
            subtitle={types[place.category].label + " · " + place.city}
            onPress={() => nav.navigate("PublicDetails", { place })}
          />
        ))}
      </View>
      {places.length > limit && (
        <Button
          secondary
          title="Mostrar mais locais"
          onPress={() => setLimit((n) => n + 20)}
        />
      )}
    </>
  );
}
export function PublicDetails({ route }: ScreenProps) {
  const p = route.params?.place;
  return (
    <Page title="Local público" subtitle={p?.city}>
      {p ? (
        <>
          <Text style={s.title}>{p.name}</Text>
          <Text style={s.eyebrow}>{types[p.category].label}</Text>
          <View style={s.card}>
            <Details place={p} />
            {"source" in p && (
              <Button
                secondary
                title="Consultar a prefeitura"
                icon="external-link"
                onPress={() => openExternal(healthSource)}
              />
            )}
          </View>
          <Button
            title="Como chegar"
            icon="navigation"
            onPress={() =>
              "latitude" in p
                ? directionsToPoint(p)
                : openExternal(
                    "https://www.google.com/maps/dir/?api=1&destination=" +
                      encodeURIComponent(p.address + ", " + p.city + ", SP"),
                  )
            }
          />
        </>
      ) : (
        <Notice>Local indisponível.</Notice>
      )}
    </Page>
  );
}
