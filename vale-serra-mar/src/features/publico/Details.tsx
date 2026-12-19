import React from "react";
import { Text, View } from "react-native";
import type { PublicPlace } from "../../maps/publicPlaces";
import { styles as s } from "../../theme";
import { Cover } from "../cidade/shared";
import { Button } from "../../components/ui";
import { openExternal } from "../../services/external";
export function Details({ place: p }: { place: Omit<PublicPlace,"latitude"|"longitude"> }) {
  const nature = p.category === "park" || p.category === "waterfall";
  return (
    <View style={{ gap: 8 }}>
      {p.id.startsWith("demo-") && <Text style={s.body}>Demonstração · Local fictício</Text>}
      {p.image && <Cover key={p.image} url={p.image} label={p.name} />}
      <Text style={s.body}>{p.address || "Endereço não informado"}</Text>
      <Text style={s.muted}>Horários · {p.hours || "Não informados"}</Text>
      {p.category === "ubs" && (
        <Text style={s.body}>Serviços · {p.services || "Não informados"}</Text>
      )}
      {nature && (
        <>
          <Text style={s.body}>Acesso · {p.access || "Não informado"}</Text>
          <Text style={s.body}>Entrada · {p.fee || "Valor não informado"}</Text>
          {p.tips && <Text style={s.muted}>{p.tips}</Text>}
        </>
      )}
      {p.phone ? (
        <Button
          secondary
          icon="phone"
          title={p.phone}
          onPress={() =>
            openExternal("tel:" + p.phone!.replace(/[^+0-9]/g, ""))
          }
        />
      ) : (
        <Text style={s.muted}>Telefone não informado</Text>
      )}
    </View>
  );
}
