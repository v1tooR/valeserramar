import React, { memo, useCallback, useMemo, useState, useEffect } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { Tap } from "../../components/Motion";
import { Icon, type IconName } from "../../components/ui";
import { BusinessCard } from "../../components/BusinessCard";
import { useStore } from "../../store";
import { styles as s, colors as c } from "../../theme";
import { activeOffer } from "../../domain/logic";
import type { Business, Segment } from "../../domain/models";
import { Skeleton } from "../feedback/Skeleton";
import { Retry } from "./Retry";
type Category = Segment | "Todas";
const icons: Record<Category, IconName> = {
  Todas: "grid",
  Restaurantes: "coffee",
  Cafeterias: "coffee",
  Pizzarias: "pie-chart",
  "Bares e noite": "moon",
  Hospedagem: "home",
  Serviços: "tool",
  Lazer: "sun",
  Comércio: "shopping-bag",
};
const categories = Object.keys(icons) as Category[];
type FilterProps = { selected: Category; select: (v: Category) => void };
const CategoryChip = memo(function CategoryChip({
  title,
  selected,
  select,
}: FilterProps & { title: Category }) {
  const active = title === selected;
  const choose = useCallback(() => select(title), [title, select]);
  const color = active ? c.white : c.muted;
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={"Filtrar por " + title}
      accessibilityState={{ selected: active }}
      onPress={choose}
      style={[ui.chip, active && ui.active]}
    >
      <Icon name={icons[title]} size={16} color={color} />
      <Text numberOfLines={1} style={[s.label, { color, marginBottom: 0 }]}>
        {title}
      </Text>
    </Tap>
  );
});
const FilterBar = memo(function FilterBar(props: FilterProps) {
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      style={ui.bar}
      contentContainerStyle={ui.chips}
    >
      {categories.map((title) => (
        <CategoryChip key={title} title={title} {...props} />
      ))}
    </ScrollView>
  );
});
const batch = 10;
const sticky = [1];
type Item = Business | "filters";
const key = (item: Item) =>
  typeof item === "string" ? item : "place:" + item.id;
type Props = {
  businesses: Business[];
  highlights: Business[];
  query: string;
  city: string;
  header: React.ReactElement;
};
const Row = memo(
  BusinessCard,
  (prev, next) =>
    prev.business === next.business &&
    prev.line?.featured === next.line?.featured &&
    prev.line?.offer === next.line?.offer &&
    prev.line?.height === next.line?.height &&
    prev.line?.minute === next.line?.minute,
);
export function PlaceList({
  businesses,
  highlights,
  query,
  city,
  header,
}: Props) {
  const { state, loading, loadError, refresh } = useStore();
  const [selected, select] = useState<Category>("Todas");
  const [limit, setLimit] = useState(batch);
  const [top, measure] = useState(0);
  const [minute, tick] = useState(() => Math.floor(Date.now() / 60000));
  const { fontScale } = useWindowDimensions();
  const height = Math.max(96, Math.ceil(fontScale * 64 + 24));
  const barHeight = Math.max(64, Math.ceil(fontScale * 18 + 44));
  useEffect(() => {
    const timer = setInterval(
      () => tick(Math.floor(Date.now() / 60000)),
      60000,
    );
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    select("Todas");
    setLimit(batch);
  }, [city, query]);
  const choose = useCallback((next: Category) => {
    select(next);
    setLimit(batch);
  }, []);
  const matches = useMemo(
    () =>
      selected === "Todas"
        ? businesses
        : businesses.filter((b) => b.segment === selected),
    [selected, businesses],
  );
  const featured = useMemo(
    () => new Set(highlights.map((b) => b.id)),
    [highlights],
  );
  const offers = useMemo(
    () =>
      new Set(
        (state.products ?? [])
          .filter((p) => activeOffer(p))
          .map((p) => p.businessId),
      ),
    [state.products, minute],
  );
  const data = useMemo<Item[]>(
    () => ["filters", ...matches.slice(0, limit)],
    [matches, limit],
  );
  const more = matches.length > limit;
  const next = useCallback(() => {
    if (more) setLimit(limit + batch);
  }, [more, limit]);
  const onHeader = useCallback(
    (e: LayoutChangeEvent) => measure(e.nativeEvent.layout.height),
    [],
  );
  const layout = useCallback(
    (_: unknown, index: number) => ({
      index,
      length: index ? height : barHeight,
      offset: top + (index ? barHeight + (index - 1) * height : 0),
    }),
    [top, height, barHeight],
  );
  const render = useCallback(
    ({ item }: { item: Item }) =>
      item === "filters" ? (
        <View style={{ height: barHeight, backgroundColor: c.white }}>
          <FilterBar selected={selected} select={choose} />
        </View>
      ) : (
        <Row
          business={item}
          line={{
            featured: featured.has(item.id),
            offer: offers.has(item.id),
            height,
            minute,
          }}
        />
      ),
    [selected, choose, barHeight, featured, offers, height, minute],
  );
  return (
    <FlatList
      style={ui.list}
      data={data}
      renderItem={render}
      keyExtractor={key}
      stickyHeaderIndices={sticky}
      getItemLayout={top ? layout : undefined}
      removeClippedSubviews={Platform.OS === "android"}
      initialNumToRender={8}
      windowSize={7}
      maxToRenderPerBatch={8}
      keyboardShouldPersistTaps="handled"
      refreshing={!!loading}
      onRefresh={refresh}
      onEndReached={next}
      onEndReachedThreshold={0.6}
      ListHeaderComponent={
        <View onLayout={onHeader}>
          {header}
          <Retry />
        </View>
      }
      ListFooterComponent={
        more ? (
          <ActivityIndicator
            style={ui.loader}
            color={c.green}
            accessibilityLabel="Mostrar mais lugares"
          />
        ) : matches.length || loadError ? undefined : loading ? (
          <Skeleton continuous rows={4} />
        ) : (
          <View style={ui.empty}>
            <Icon name="compass" />
            <View style={s.grow}>
              <Text style={s.body}>
                {query || selected !== "Todas"
                  ? "Nenhum estabelecimento encontrado"
                  : "Novos lugares estão chegando"}
              </Text>
              <Text style={s.muted}>
                {query
                  ? "Tente outro termo ou amplie a busca para todas as cidades."
                  : "Explore as categorias ou escolha outra região para continuar."}
              </Text>
            </View>
          </View>
        )
      }
    />
  );
}
const ui = StyleSheet.create({
  list: {
    backgroundColor: c.white,
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
  },
  bar: { flexGrow: 1, backgroundColor: c.white },
  chips: { paddingHorizontal: 16, alignItems: "center", gap: 8 },
  chip: {
    ...s.row,
    gap: 6,
    borderRadius: 24,
    backgroundColor: c.soft,
    paddingHorizontal: 14,
    minHeight: 44,
  },
  active: { backgroundColor: c.green },
  loader: { padding: 16 },
  empty: { ...s.row, padding: 20 },
});
