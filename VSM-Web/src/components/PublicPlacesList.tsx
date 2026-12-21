import {placeIcon} from "../features/publico/service";
import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  publicPlaceTypes,
  searchPublicPlaces,
  type PublicPlace,
} from "../maps/publicPlaces";
import { Button, Field, Notice, Row } from "./ui";

const pageSize = 20;

export function PublicPlacesList({
  places,
  onSelect,
  hidden,
}: {
  places: readonly PublicPlace[];
  onSelect: (place: PublicPlace) => void;
  hidden?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const results = useMemo(() => searchPublicPlaces(places, query), [places, query]);

  function changeQuery(value: string) {
    setQuery(value);
    setLimit(pageSize);
  }

  if (hidden) return null;

  return (
    <View style={listStyles.container}>
      <Field
        label="Buscar na lista de locais públicos"
        placeholder="Nome, tipo de local ou cidade"
        value={query}
        onChangeText={changeQuery}
        returnKeyType="search"
        action={query ? { icon: "x", label: "Limpar busca", onPress: () => changeQuery("") } : undefined}
      />
      {results.length === 0 && <Notice>Nenhum local encontrado para esta busca.</Notice>}
      {results.slice(0, limit).map((place) => (
        <Row
          key={place.id}
          icon={placeIcon(place.category)}
          title={place.name}
          subtitle={publicPlaceTypes[place.category].label + " · " + place.city}
          onPress={() => onSelect(place)}
        />
      ))}
      {results.length > limit && (
        <Button secondary title="Mostrar mais locais" onPress={() => setLimit((current) => current + pageSize)} />
      )}
    </View>
  );
}

const listStyles = StyleSheet.create({ container: { gap: 10 } });
