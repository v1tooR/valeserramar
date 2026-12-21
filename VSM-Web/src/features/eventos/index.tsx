import React, { useEffect, useState, useMemo, memo, useCallback } from "react";
import {
  Text,
  View,
  Pressable,
  ScrollView,
  FlatList,
  Share,
  Platform,
} from "react-native";
import { requireOptionalNativeModule } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { styles as s, colors as c } from "../../theme";
import { Calendar } from "../../components/Calendar";
import { Button, Page, Icon, Chip, Notice } from "../../components/ui";
import { Alert } from "../../components/Dialogs";
import { useNav, type ScreenProps } from "../../navigation";
import { openExternal, directionsToPoint } from "../../services/external";
import { assets } from "../../assets";
import { useGuide } from "../cidade/service";
import { Status, Cover } from "../cidade/shared";
import { categories, type EventItem } from "../cidade/schema";
import { local, short, useNow } from "../cidade/time";
import { occurs, week, upcoming, agendaUrl } from "./agenda";
const key = "events:collapsed";
const labels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const EventRow = memo(function EventRow({
  item,
  city,
  example,
}: {
  item: EventItem;
  city: string;
  example: boolean;
}) {
  const nav = useNav(),
    start = local(Date.parse(item.start));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        item.title,
        short(start.day),
        start.time,
        item.venue,
        item.category,
      ].join(", ")}
      onPress={() =>
        nav.navigate("EventDetails", { event: item, guideCity: city, example })
      }
      style={[s.card, s.row, { padding: 10 }]}
    >
      <View
        style={{
          minWidth: 52,
          borderRadius: 14,
          backgroundColor: c.mint,
          alignItems: "center",
          padding: 6,
        }}
      >
        <Text style={[s.label, { marginBottom: 0 }]}>{short(start.day)}</Text>
        <Text style={s.muted}>{start.time}</Text>
      </View>
      <View style={s.grow}>
        <Text style={s.eyebrow}>
          {item.category}
          {item.free ? " · Gratuito" : ""}
        </Text>
        <Text numberOfLines={1} style={[s.body, { fontWeight: "700" }]}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={s.muted}>
          {item.venue}
        </Text>
      </View>
      <Icon name="chevron-right" size={18} />
    </Pressable>
  );
});
export function Weekly({ city }: { city: string }) {
  const result = useGuide(city),
    nav = useNav(),
    now = useNow(),
    today = local(now).day;
  const [closed, set] = useState(false);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(key)
      .then((v) => {
        if (active) set(v === "1");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const events = result.data?.events ?? [],
    next = upcoming(events, today, now);
  if (!city) return null;
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: !closed }}
        onPress={() => {
          set(!closed);
          void AsyncStorage.setItem(key, closed ? "0" : "1").catch(() => {});
        }}
        style={[s.row, { minHeight: 44 }]}
      >
        <Icon name="calendar" />
        <Text style={[s.heading, s.grow]}>Agenda cultural</Text>
        <Icon name={closed ? "chevron-down" : "chevron-up"} />
      </Pressable>
      {!closed && (
        <>
          <Status result={result} />
          {result.data && (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ flexGrow: 1 }}
              >
                {week(today).map((day, i) => {
                  const marked = events.some((e) => occurs(e, day)),
                    active = today === day;
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={
                        labels[i] +
                        " " +
                        short(day) +
                        (marked ? ", com evento" : "")
                      }
                      onPress={() =>
                        nav.navigate("Events", { guideCity: city, day })
                      }
                      style={{
                        flexGrow: 1,
                        minWidth: 44,
                        minHeight: 60,
                        borderRadius: 14,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: active ? c.green : c.soft,
                      }}
                    >
                      <Text style={[s.muted, active && { color: c.white }]}>
                        {labels[i]}
                      </Text>
                      <Text
                        style={[
                          s.body,
                          { fontWeight: "700" },
                          active && { color: c.white },
                        ]}
                      >
                        {day.slice(8)}
                      </Text>
                      <View
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: active ? c.lime : c.green,
                          opacity: marked ? 1 : 0,
                        }}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
              {next.map((item) => (
                <EventRow
                  key={item.id}
                  item={item}
                  city={city}
                  example={result.example}
                />
              ))}
              {!next.length && (
                <Text style={s.muted}>
                  {events.some((e) => week(today).some((d) => occurs(e, d)))
                    ? "Nenhum outro evento nesta semana"
                    : "Nenhum evento nesta semana"}
                </Text>
              )}
            </>
          )}
          <Button
            secondary
            inline
            title="Ver calendário completo"
            onPress={() =>
              nav.navigate("Events", { guideCity: city, day: today })
            }
          />
        </>
      )}
    </View>
  );
}
export function Events({ route }: ScreenProps) {
  const city = route.params?.guideCity ?? "",
    result = useGuide(city);
  const [day, set] = useState(route.params?.day ?? local(Date.now()).day),
    [filter, choose] = useState("Todos"),
    [free, toggle] = useState(false);
  const filtered = useMemo(
    () =>
      (result.data?.events ?? [])
        .filter(
          (e) =>
            (filter === "Todos" || filter === e.category) && (!free || e.free),
        )
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    [result.data, filter, free],
  );
  const marked = useCallback(
    (value: string) => filtered.some((e) => occurs(e, value)),
    [filtered],
  );
  const render = useCallback(
    ({ item }: { item: EventItem }) => (
      <EventRow item={item} city={city} example={result.example} />
    ),
    [city, result.example],
  );
  return (
    <Page title="Agenda cultural" subtitle={city} scroll={false}>
      <FlatList
        data={filtered.filter((e) => occurs(e, day))}
        keyExtractor={(e) => e.id}
        renderItem={render}
        initialNumToRender={6}
        windowSize={5}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8 }}
            >
              {["Todos", ...categories].map((v) => (
                <Chip
                  key={v}
                  title={v}
                  selected={filter === v}
                  onPress={() => choose(v)}
                />
              ))}
              <Chip
                title="Gratuito"
                selected={free}
                onPress={() => toggle(!free)}
              />
            </ScrollView>
            <Calendar start={day} onSelect={set} pastAllowed marked={marked} />
            <Status result={result} />
            <Text style={s.heading}>Eventos de {short(day)}</Text>
          </View>
        }
        ListEmptyComponent={
          result.data ? <Notice>Nenhum evento para este dia.</Notice> : undefined
        }
      />
    </Page>
  );
}
export function EventDetails({ route }: ScreenProps) {
  const { event: e, guideCity: city, example } = route.params ?? {};
  if (!e)
    return (
      <Page title="Evento">
        <Notice>Evento indisponível.</Notice>
      </Page>
    );
  const start = local(Date.parse(e.start)),
    end = e.end ? local(Date.parse(e.end)) : undefined;
  const date =
    short(start.day) +
    "/" +
    start.day.slice(0, 4) +
    " · " +
    start.time + (end ? " – " +
    (start.day !== end.day ? short(end.day) + " " : "") +
    end.time : "");
  const location = [e.venue, e.address, city].filter(Boolean).join(", "),
    title = (example ? "[Demonstração] " : "") + e.title;
  const add = async () => {
    if (Platform.OS !== "web" && requireOptionalNativeModule("ExpoCalendar")) {
      try {
        const calendar: typeof import("expo-calendar/legacy") = require("expo-calendar/legacy");
        await calendar.createEventInCalendarAsync({
          title,
          location,
          notes: e.description,
          startDate: new Date(e.start),
          ...(e.end ? {endDate:new Date(e.end)} : {}),
        });
        return;
      } catch {}
    }
    await openExternal(agendaUrl(e, location, title));
  };
  const share = async () => {
    try {
      const message = [title, date, location, e.link]
        .filter(Boolean)
        .join("\n");
      if (Platform.OS === "web" && navigator.share)
        await navigator.share({ text: message });
      else if(Platform.OS==="web"){await navigator.clipboard.writeText(message);Alert.alert("Evento copiado","Cole os detalhes onde quiser compartilhar.")}else await Share.share({ message });
    } catch {
      Alert.alert("Não foi possível compartilhar", "Tente novamente.");
    }
  };
  return (
    <Page title="Evento" subtitle={city}>
      <Cover
        label={e.title}
        url={e.image}
        fallback={
          example
            ? city === "Ubatuba"
              ? assets.regionCoast
              : city === "Campos do Jordão"
                ? assets.regionMountain
                : assets.regionValley
            : undefined
        }
      />
      <Text style={s.eyebrow}>
        {e.category}
        {e.free ? " · Gratuito" : ""}
      </Text>
      <Text style={s.title}>{e.title}</Text>
      <View style={s.card}>
        <View style={s.row}>
          <Icon name="clock" />
          <Text style={[s.body, s.grow]}>{date}</Text>
        </View>
        <View style={s.row}>
          <Icon name="map-pin" />
          <Text style={[s.body, s.grow]}>{location}</Text>
        </View>
      </View>
      <Text style={s.body}>{e.description}</Text>
      {e.contact && <Text style={s.body}>{e.contact}</Text>}
      {e.link && (
        <Button
          title="Consultar programação original"
          secondary
          onPress={() => openExternal(e.link!)}
        />
      )}
      <Button
        title="Como chegar"
        icon="navigation"
        onPress={() => e.latitude!=null && e.longitude!=null ? directionsToPoint({...e,latitude:e.latitude,longitude:e.longitude}) : openExternal("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(location+", SP"))}
      />
      <Button
        secondary
        title="Adicionar ao calendário do celular"
        icon="calendar"
        onPress={add}
      />
      <Button secondary title="Compartilhar" icon="share-2" onPress={share} />
    </Page>
  );
}
