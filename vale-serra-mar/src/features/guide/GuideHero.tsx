import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors as c, styles as s } from "../../theme";

export function GuideHero({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.panel}>
      <View pointerEvents="none" accessible={false} style={styles.art}>
        <View style={styles.sun} />
        <View style={styles.ridge} />
        <View style={styles.hill} />
        <View style={styles.water} />
      </View>
      <View style={styles.caption}>
        <Text style={[s.eyebrow, { color: c.lime }]}>{label}</Text>
        <Text accessibilityRole="header" style={[s.title, { color: c.white }]}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    backgroundColor: c.dark,
    borderRadius: 24,
    overflow: "hidden",
    padding: 16,
    gap: 18,
  },
  caption: {
    gap: 6,
    paddingRight: 58,
    minHeight: 68,
    justifyContent: "center",
  },
  art: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 70,
    height: 96,
    overflow: "hidden",
  },
  sun: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: c.sun,
    right: 15,
    top: 16,
  },
  ridge: {
    position: "absolute",
    width: 72,
    height: 72,
    backgroundColor: c.grass,
    borderRadius: 15,
    transform: [{ rotate: "45deg" }],
    right: -35,
    top: 38,
  },
  hill: {
    position: "absolute",
    width: 90,
    height: 52,
    backgroundColor: c.lime,
    borderRadius: 45,
    transform: [{ rotate: "-30deg" }],
    right: -33,
    top: 60,
  },
  water: {
    position: "absolute",
    width: 98,
    height: 30,
    backgroundColor: c.water,
    borderRadius: 50,
    borderWidth: 4,
    borderColor: c.dark,
    top: 77,
    right: -29,
  },
});
