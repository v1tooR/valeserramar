import React, { useMemo } from "react";
import { Text, View } from "react-native";
import { Tap } from "../../components/Motion";
import { Icon, Button } from "../../components/ui";
import { useNav } from "../../navigation";
import { styles as s, colors as c } from "../../theme";
import { type useGuide } from "../cidade/service";
import { Status } from "../cidade/shared";
import { openExternal } from "../../services/external";
import { short, useNow } from "../cidade/time";
import { departures, note } from "./schedule";
type GuideResult = ReturnType<typeof useGuide>;

export function useBusData(result: GuideResult) {
  const now = useNow();
  const lines=result.data?.lines??[];
  return {...result, lines, example:false, now,loading:!lines.length && result.loading};
}
export function PinhalLink(){
 return <Button secondary title="Consultar Pássaro Marron" icon="external-link" onPress={()=>openExternal("https://www.passaromarron.com.br/")}/>;
}

export function BusBoard({ result }: { result: GuideResult }) {
  const nav = useNav();
  const bus = useBusData(result);
  const { city, lines, example, now } = bus;
  const upcoming = useMemo(() => departures(lines, now), [lines, now]);
  return (
    <View style={[s.card, { paddingVertical: 8, gap: 0 }]}>
      <Tap
        style={[s.between, { minHeight: 44 }]}
        accessibilityRole="button"
        accessibilityLabel={
          city
            ? "Horários de ônibus, ver todas as linhas de " + city
            : "Escolher cidade para consultar horários de ônibus"
        }
        onPress={() =>
          city
            ? nav.navigate("Buses", { guideCity: city })
            : nav.navigate("ChooseCity")
        }
      >
        <Icon name="clock" />
        <Text style={[s.body, s.grow, { fontWeight: "700" }]}>
          Horários de ônibus
        </Text>
        <Text style={s.muted}>{city ? "Ver linhas" : "Escolher cidade"}</Text>
        <Icon name="chevron-right" size={16} />
      </Tap>
      <Status result={bus} />
      {city==="Santo Antônio do Pinhal" && !lines.length && !bus.loading && <PinhalLink/>}
      {city && !bus.loading && !upcoming.length && (result.data || example) ? (
        <Text style={s.muted}>
          {lines.length
            ? "Sem próximas saídas previstas."
            : "Ainda não há horários cadastrados em " + city + "."}
        </Text>
      ) : null}
      {upcoming.map(({ line, next }) => {
        const info=note(line,next.type,next.time);
        const when =
          next.days === 0
            ? "Hoje"
            : next.days === 1
              ? "Amanhã"
              : short(next.day);
        return (
          <Tap
            key={line.id}
            accessibilityRole="button"
            accessibilityLabel={
              line.number +
              ", " +
              line.name +
              ", " +
              line.from +
              " para " +
              line.to +
              ", " +
              when +
              " às " +
              next.time
            }
            style={[
              s.between,
              {
                minHeight: 48,
                borderTopWidth: 1,
                borderColor: c.border,
                paddingVertical: 4,
              },
            ]}
            onPress={() =>
              nav.navigate("BusDetails", {
                guideCity: city,
                line,
                example,
                offline: !!bus.error,
              })
            }
          >
            <View style={s.grow}>
              <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={1}>
                {line.number} · {line.name}
              </Text>
              <Text style={s.muted} numberOfLines={1}>
                {info || (line.from+" → "+line.to)}
              </Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[s.body, { color: c.green, fontWeight: "700" }]}>
                {next.time}
              </Text>
              <Text style={s.muted}>{when}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}
