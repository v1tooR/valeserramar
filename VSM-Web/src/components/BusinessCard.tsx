import { Tap as Pressable } from "./Motion";
import React from "react";
import { Image, Text, View } from "react-native";
import { photoSource } from "../assets";
import type { Business } from "../domain/models";
import { isOpen, isRestaurant } from "../domain/logic";
import { businessType } from "../domain/categories";
import { useNav } from "../navigation";
import { colors as c, styles as s } from "../theme";
import { FavoriteButton } from "./FavoriteButton";
import { PlaceRow, type LineProps } from "../features/continuous/PlaceRow";
export function BusinessCard({
  line,
  business: b,
  compact = false,
  distanceLabel,
}: {
  line?: Omit<LineProps, "business">;
  business: Business;
  compact?: boolean;
  distanceLabel?: string;
}) {
  const nav = useNav();
  if (line) return <PlaceRow business={b} {...line} />;
  const open = isOpen(b);
  return (
    <View style={[s.card, { padding: 12 }, compact && { width: 170 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver ${b.name}`}
        onPress={() => nav.navigate("Business", { businessId: b.id })}
        style={compact ? { gap: 8 } : s.row}
      >
        <Image
          source={photoSource(b.photo)}
          style={
            compact ? { width: "100%", height: 100, borderRadius: 12 } : s.thumb
          }
          resizeMode="cover"
        />
        <View style={[s.grow, { paddingRight: compact ? 0 : 40 }]}>
          <Text style={s.eyebrow}>{businessType(b).label}</Text>
          <Text style={[s.body, { fontWeight: "700" }]}>{b.name}</Text>
          <Text style={s.muted}>
            {[b.district, b.city].filter(Boolean).join(" · ")}
          </Text>
          {!!distanceLabel && (
            <Text style={[s.label, { color: c.green }]}>{distanceLabel}</Text>
          )}
          <Text style={{ fontSize: 12, color: open ? c.green : c.amber }}>
            {open ? "● Aberto agora" : "● Confira os horários"}
            {isRestaurant(b.segment) ? " · Cardápio" : ""}
          </Text>
        </View>
      </Pressable>
      <FavoriteButton
        business={b}
        style={{ position: "absolute", top: 6, right: 6 }}
      />
    </View>
  );
}
