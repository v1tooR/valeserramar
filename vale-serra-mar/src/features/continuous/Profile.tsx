import React, { memo, useCallback, useMemo, useState } from "react";
import { FlatList, Platform, Text, View, StyleSheet } from "react-native";
import Animated, {
  FadeOut,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
} from "react-native-reanimated";
import { version } from "../../../package.json";
import { useNav } from "../../navigation";
import { useStore } from "../../store";
import { styles as s, colors as c } from "../../theme";
import { Page, Icon, Row, Button, type IconName } from "../../components/ui";
import { Tap, Entrance } from "../../components/Motion";
import { Skeleton } from "../feedback/Skeleton";
import { Retry } from "./Retry";
type Option = React.ComponentProps<typeof Row>;
type Group = { title: string; icon: IconName; options: Option[] };
const key = (item: Group) => item.title;
const GroupRow = memo(function GroupRow({ group }: { group: Group }) {
  const [expanded, setExpanded] = useState(true);
  const toggle = useCallback(() => setExpanded((x) => !x), []);
  const reduced = useReducedMotion();
  const turn = useAnimatedStyle(() => ({
    transform: [
      {
        rotate: reduced
          ? expanded
            ? "180deg"
            : "0deg"
          : withTiming(expanded ? "180deg" : "0deg", { duration: 180 }),
      },
    ],
  }));
  if (group.options.length === 1)
    return <Row continuous {...group.options[0]} />;
  return (
    <View>
      <Tap
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={group.title}
        onPress={toggle}
        style={ui.group}
      >
        <Icon name={group.icon} size={22} />
        <View style={ui.heading}>
          <Text style={[s.body, s.grow, { fontWeight: "700" }]}>
            {group.title}
          </Text>
          <Animated.View style={turn}>
            <Icon name="chevron-down" size={18} color={c.muted} />
          </Animated.View>
        </View>
      </Tap>
      {expanded && (
        <Animated.View exiting={reduced ? undefined : FadeOut.duration(140)}>
          <Entrance>
            {group.options.map((option) => (
              <Row key={option.title} continuous {...option} />
            ))}
          </Entrance>
        </Animated.View>
      )}
    </View>
  );
});
function render({ item }: { item: Group }) {
  return <GroupRow group={item} />;
}
export function ProfileScreen() {
  const { state, loading, refresh } = useStore(),
    nav = useNav();
  const { authenticated, city, profile } = state;
  const signup = useCallback(
    () => nav.navigate("Auth", { signupFromProfile: true }),
    [nav],
  );
  const login = useCallback(
    () => nav.navigate("Auth", { loginFromProfile: true }),
    [nav],
  );
  const settings = useCallback(() => nav.navigate("Settings"), [nav]);
  const reservations = state.reservations.length,
    favorites = state.favorites.length;
  const items = useMemo<Group[]>(() => {
    const groups: Group[] = [
      {
        title: "Minha atividade",
        icon: "activity",
        options: [
          {
            title: "Minhas reservas",
            subtitle: reservations + " solicitações",
            icon: "calendar",
            onPress: () => nav.navigate("Reservations"),
          },
          {
            title: "Favoritos",
            subtitle: favorites + " lugares salvos",
            icon: "heart",
            onPress: () => nav.navigate("Favorites"),
          },
        ],
      },
      {
        title: "Preferências",
        icon: "sliders",
        options: [
          {
            title: "Trocar cidade",
            subtitle: city,
            icon: "map-pin",
            onPress: () => nav.navigate("ChooseCity"),
          },
          {
            title: "Configurações",
            subtitle: "Dados e gerenciamento da conta",
            icon: "settings",
            onPress: settings,
          },
        ],
      },
    ];
    if (authenticated) {
      const advertiser: Option[] = [
        {
          title: "Área do anunciante",
          icon: "briefcase",
          onPress: () => nav.navigate("Dashboard"),
        },
        {
          title: "Assinatura",
          subtitle: "Ver pagamento e situação do plano",
          icon: "credit-card",
          onPress: () => nav.navigate("Subscription"),
        },
      ];
      for (const item of advertiser)
        groups.push({ title: item.title, icon: item.icon!, options: [item] });
    }
    groups.push({
      title: "Ajuda e contato",
      icon: "help-circle",
      options: [
        {
          title: "Ajuda e contato",
          icon: "help-circle",
          onPress: () => nav.navigate("Help"),
        },
      ],
    });
    return groups;
  }, [authenticated, city, nav, reservations, favorites, settings]);
  return (
    <Page brand tab="Profile" scroll={false}>
      <FlatList
        style={ui.list}
        data={items}
        renderItem={render}
        keyExtractor={key}
        initialNumToRender={5}
        windowSize={3}
        removeClippedSubviews={Platform.OS === "android"}
        refreshing={!!loading}
        onRefresh={refresh}
        ListHeaderComponent={
          <View>
            <View style={ui.header}>
              <View style={ui.avatar}>
                <Icon name="user" size={30} />
              </View>
              <View style={s.grow}>
                <Text accessibilityRole="header" style={s.heading}>
                  {profile?.name || "Olá, visitante!"}
                </Text>
                <Text style={s.muted}>Explore livremente · {city}</Text>
                {authenticated ? (
                  <Tap
                    style={s.row}
                    onPress={settings}
                    accessibilityRole="button"
                  >
                    <Text style={ui.link}>Perfil</Text>
                    <Icon name="chevron-right" size={16} />
                  </Tap>
                ) : (
                  <View style={[s.wrap, { alignItems: "center" }]}>
                    <Button
                      inline
                      secondary
                      title="Criar conta"
                      onPress={signup}
                    />
                    <Text style={s.muted}>·</Text>
                    <Button inline secondary title="Entrar" onPress={login} />
                    <Icon name="chevron-right" size={16} />
                  </View>
                )}
              </View>
            </View>
            <Retry />
            {loading && authenticated && !profile && (
              <Skeleton continuous rows={1} />
            )}
          </View>
        }
        ListFooterComponent={
          <Text style={[s.muted, { padding: 20, fontSize: 12 }]}>
            Versão {version}
          </Text>
        }
      />
    </Page>
  );
}
const ui = StyleSheet.create({
  list: {
    backgroundColor: c.white,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  header: {
    ...s.row,
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 8,
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: c.mint,
  },
  link: { ...s.body, color: c.green, fontWeight: "700" },
  group: { ...s.row, paddingHorizontal: 16, gap: 16 },
  heading: {
    ...s.row,
    flex: 1,
    minHeight: 56,
    borderBottomWidth: 1,
    borderColor: c.border,
  },
});
