import React, { useCallback, useState, memo } from "react";
import { Text, View, ScrollView, FlatList } from "react-native";
import { Button, Chip, Notice, Page, Field, Row, Section } from "../../components/ui";
import { styles as s, colors as c } from "../../theme";
import { useNav, type ScreenProps } from "../../navigation";
import { money, normalize } from "../../domain/logic";
import { openExternal } from "../../services/external";
import { PinhalLink, useBusData } from "./BusBoard";
import { useGuide } from "../cidade/service";
import { Status } from "../cidade/shared";
import { local, short, useNow } from "../cidade/time";
import type { Line } from "../cidade/schema";
import { labels, kind, nextDeparture, note } from "./schedule";
const LineRow = memo(function LineRow({
  line,
  city,
  offline,
  example,
}: {
  line: Line;
  city: string;
  offline: boolean;
  example: boolean;
}) {
  const nav = useNav();
  return (
    <Row
      icon="truck"
      title={line.number + " · " + line.name}
      subtitle={line.from + " → " + line.to}
      onPress={() =>
        nav.navigate("BusDetails", { guideCity: city, line, offline, example })
      }
    />
  );
});
export function Buses({ route }: ScreenProps) {
  const city = route.params?.guideCity ?? "",
    result = useBusData(useGuide(city)),
    [mode, set] = useState<boolean>(),
    [search, change] = useState("");
  const regional = mode ?? (result.lines.length>0 && result.lines.every(l=>l.intercity));
  const lines =
    result.lines.filter(
      (l) =>
        l.intercity === regional &&
        normalize(
          [l.number, l.name, l.from, l.to, l.direction, ...l.stops].join(" "),
        ).includes(normalize(search)),
    ) ?? [];
  const render = useCallback(
    ({ item }: { item: Line }) => (
      <LineRow
        line={item}
        city={city}
        offline={!!result.error}
        example={result.example}
      />
    ),
    [city, result.error, result.example],
  );
  return (
    <Page title="Horários de ônibus" subtitle={city} scroll={false}>
      <FlatList
        style={{ backgroundColor: c.soft }}
        contentContainerStyle={{ gap: 10, padding: 16 }}
        data={lines}
        keyExtractor={(l) => l.id}
        renderItem={render}
        onRefresh={result.retry}
        refreshing={result.loading}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={7}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <View style={s.wrap}>
              {["Municipais", "Intermunicipais"].map((title, i) => (
                <Chip
                  key={title}
                  title={title}
                  selected={regional === !!i}
                  onPress={() => {
                    set(!!i);
                    change("");
                  }}
                />
              ))}
            </View>
            <Field
              label="Buscar linha"
              placeholder="Número, nome ou parada"
              value={search}
              onChangeText={change}
              returnKeyType="search"
            />
            <Status result={result} />
            {city==="Santo Antônio do Pinhal" && !result.lines.length && !result.loading && <PinhalLink/>}
          </View>
        }
        ListEmptyComponent={
          result.lines.length || result.data ? (
            <Notice>
              {search
                ? "Nenhuma linha encontrada."
                : "Nenhuma linha cadastrada nesta modalidade."}
            </Notice>
          ) : undefined
        }
      />
    </Page>
  );
}
export function BusDetails({ route }: ScreenProps) {
  const { guideCity: city, line, offline } = route.params ?? {},
    now = useNow();
  const [chosen, set] = useState<keyof typeof labels>();
  if (!line)
    return (
      <Page title="Horários de ônibus">
        <Notice>Linha indisponível.</Notice>
      </Page>
    );
  const today = local(now).day,
    tab = chosen ?? kind(line, today),
    next = nextDeparture(line, now);
  return (
    <Page title={line.number + " · " + line.name} subtitle={city}>

      <Text style={s.heading}>
        {line.from} → {line.to}
      </Text>
      <Text style={s.body}>
        {line.company}{line.fare == null ? "" : " · "+money(line.fare)}
      </Text>
      <Text style={s.muted}>Sentido · {line.direction}</Text>
      <Text style={s.muted}>
        {offline ? "Cópia salva · " : ""}{line.source ? "Consultado em" : "Atualizado em"} {short(line.updated)}/
        {line.updated.slice(0, 4)}
      </Text>
      <View style={[s.card, { backgroundColor: c.mint }]}>
        <Text style={s.eyebrow}>Próxima saída prevista</Text>
        <Text style={s.heading}>
          {next
            ? next.time +
              " · " +
              (next.days > 1
                ? short(next.day)
                : next.days
                  ? "amanhã"
                  : next.minutes === 0
                    ? "agora"
                    : next.minutes < 60
                      ? "em " + next.minutes + " min"
                      : "em " +
                        Math.floor(next.minutes / 60) +
                        " h " +
                        (next.minutes % 60) +
                        " min")
            : "Sem previsão"}
        </Text>
        <Text style={s.muted}>
          {(next && note(line,next.type,next.time)) || ("A partir de "+line.from)} · Horário de Brasília
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {(Object.keys(labels) as (keyof typeof labels)[]).map((t) => (
          <Chip
            key={t}
            title={line.holidayTable==="saturday" ? (t==="saturday"?"Sábado/feriado":t==="sunday"?"Domingo":labels[t]) : labels[t]}
            selected={t === tab}
            onPress={() => set(t)}
          />
        ))}
      </ScrollView>
      <View style={s.wrap}>
        {line[tab].map((time) => (
          <Text
            style={[
              s.body,
              {
                padding: 10,
                borderRadius: 14,
                backgroundColor:
                  tab === next?.type && time === next.time ? c.mint : c.white,
              },
            ]}
            key={time}
          >
            {time}
          </Text>
        ))}
        {!line[tab].length && <Notice>Sem partidas neste tipo de dia.</Notice>}
      </View>
      {line[tab].filter(hour=>note(line,tab,hour)).map(hour=><Text key={hour} style={s.muted}>{hour} · {note(line,tab,hour)}</Text>)}
      {line.source && <>
        <Text style={s.muted}>Confira variantes, feriados locais e alterações de serviço na fonte oficial.</Text>
        <Button secondary title="Consultar tabela oficial" icon="external-link" onPress={()=>openExternal(line.source!)}/>
      </>}
      {line.stops.length>0 && <><Section title="Paradas" />
      <View style={s.card}>
        {line.stops.length ? (
          line.stops.map((v, i) => (
            <Text style={s.body} key={i}>
              {i + 1}. {v}
            </Text>
          ))
        ) : (
          <Text style={s.muted}>Paradas não informadas.</Text>
        )}
      </View></>}
    </Page>
  );
}
