import React, { memo, useCallback, useState } from "react";
import { Image, StyleSheet, View, Text } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { FontAwesome } from "@expo/vector-icons";
import type { Business, Photo } from "../../domain/models";
import { isRestaurant, isOpen } from "../../domain/logic";
import { businessType } from "../../domain/categories";
import { useNav } from "../../navigation";
import { Tap } from "../../components/Motion";
import { FavoriteButton } from "../../components/FavoriteButton";
import { styles as s, colors as c } from "../../theme";

const Portrait = memo(function Portrait({
  photo,
  logo,
  name,
}: {
  photo: Photo;
  logo?: Photo;
  name: string;
}) {
  const reduced = useReducedMotion();
  const [loaded, show] = useState(false);
  const ready = useCallback(() => show(true), []);
  const [failed, fail] = useState(0);
  const uri = logo && !failed ? logo : photo;
  const fallback = useCallback(() => fail((n) => (logo ? n + 1 : 2)), [logo]);
  return (
    <View style={ui.portrait} accessible={false}>
      {!loaded && (
        <Text style={s.heading}>{name.slice(0, 1).toUpperCase()}</Text>
      )}
      {!!uri && failed < 2 && (
        <Image
          key={String(uri)}
          source={typeof uri === "number" ? uri : { uri, cache: "force-cache" }}
          resizeMethod="resize"
          resizeMode="cover"
          progressiveRenderingEnabled
          fadeDuration={reduced ? 0 : 150}
          onLoad={ready}
          onError={fallback}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
});
export type LineProps = {
  business: Business;
  featured?: boolean;
  offer?: boolean;
  height: number;
  minute: number;
};
export const PlaceRow = memo(function PlaceRow({
  business: b,
  featured,
  offer,
  height,
}: LineProps) {
  const nav = useNav();
  const open = useCallback(
    () => nav.navigate("Business", { businessId: b.id }),
    [nav, b.id],
  );
  const now = isOpen(b);
  return (
    <View style={[ui.row, { height }]}>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={"Ver " + b.name}
        onPress={open}
        style={ui.main}
      >
        <View>
          <Portrait
            key={JSON.stringify([b.logo, b.photo])}
            logo={b.logo}
            photo={b.photo}
            name={b.name}
          />
          {featured && (
            <View accessibilityLabel="Em destaque" style={ui.star}>
              <FontAwesome name="star" size={12} color={c.dark} />
            </View>
          )}
        </View>
        <View style={s.grow}>
          <View style={s.row}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={ui.name}>
              {b.name}
            </Text>
            {offer && <Text style={ui.offer}>Ofertas</Text>}
          </View>
          <Text numberOfLines={1} style={s.muted}>
            {[businessType(b).label, b.district, b.city]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text
            numberOfLines={1}
            style={[s.muted, { color: now ? c.green : c.amber }]}
          >
            {now ? "● Aberto agora" : "● Confira os horários"}
            {isRestaurant(b.segment) ? " · Cardápio" : ""}
          </Text>
        </View>
      </Tap>
      <FavoriteButton plain business={b} />
      <View pointerEvents="none" style={ui.divider} />
    </View>
  );
});
const ui = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 8,
    backgroundColor: c.white,
  },
  main: { ...s.row, flex: 1, height: "100%", gap: 12 },
  portrait: {
    width: 68,
    height: 68,
    overflow: "hidden",
    borderRadius: 34,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  star: {
    position: "absolute",
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: c.white,
    backgroundColor: c.sun,
    borderRadius: 12,
    width: 23,
    height: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: c.border,
    position: "absolute",
    bottom: 0,
    left: 96,
    right: 16,
  },
  name: { ...s.body, fontWeight: "700", fontSize: 16, flexShrink: 1 },
  offer: {
    fontSize: 11,
    fontWeight: "700",
    color: c.green,
    backgroundColor: c.mint,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: "hidden",
  },
});
