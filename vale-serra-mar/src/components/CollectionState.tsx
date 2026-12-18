import React from "react";
import { Skeleton } from "../features/feedback/Skeleton";
import { Text, View } from "react-native";
import { Icon } from "./ui";
import { useStore } from "../store";
import { colors as c, styles as s } from "../theme";
export function CollectionState({
  empty,
  title = "Novos lugares estão chegando",
  description = "Explore as categorias ou escolha outra região para continuar.",
}: {
  empty: boolean;
  title?: string;
  description?: string;
}) {
  const { loading, loadError } = useStore();
  if (!empty || loadError) return null;
  if (loading) return <Skeleton />;
  return (
    <View style={[s.card, { alignItems: "center", padding: 24, gap: 12 }]}>
      <View style={{ padding: 16, borderRadius: 36, backgroundColor: c.mint }}>
        <Icon name="compass" size={28} />
      </View>
      <Text
        accessibilityRole="header"
        style={[s.heading, { textAlign: "center" }]}
      >
        {title}
      </Text>
      <Text style={[s.muted, { textAlign: "center" }]}>{description}</Text>
    </View>
  );
}
