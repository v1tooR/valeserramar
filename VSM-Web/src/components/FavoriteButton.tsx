import React from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { FontAwesome } from "@expo/vector-icons";
import type { Business } from "../domain/models";
import { useStore } from "../store";
import { colors as c } from "../theme";
import { Tap } from "./Motion";

export function FavoriteButton({
  plain,
  business,
  style,
}: {
  plain?: boolean;
  business: Pick<Business, "id" | "name">;
  style?: StyleProp<ViewStyle>;
}) {
  const { state, update } = useStore();
  const saved = state.favorites.includes(business.id);
  return (
    <Tap
      accessibilityRole="button"
      accessibilityLabel={
        saved
          ? `Remover ${business.name} dos favoritos`
          : `Favoritar ${business.name}`
      }
      accessibilityState={{ selected: saved }}
      onPress={() =>
        update((current) => ({
          ...current,
          favorites: current.favorites.includes(business.id)
            ? current.favorites.filter((id) => id !== business.id)
            : [...current.favorites, business.id],
        }))
      }
      style={[
        styles.button,
        saved && styles.saved,
        plain && styles.plain,
        style,
      ]}
    >
      <FontAwesome
        name={saved ? "heart" : "heart-o"}
        size={19}
        color={saved ? c.dark : plain ? c.muted : c.green}
      />
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: c.white,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: "center",
    justifyContent: "center",
  },
  plain: { borderWidth: 0, backgroundColor: "transparent" },
  saved: { backgroundColor: "#FFF3CD", borderColor: "#FFC107" },
});
