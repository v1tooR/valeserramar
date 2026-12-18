import React, { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  cancelAnimation,
  useReducedMotion,
} from "react-native-reanimated";
import { colors as c, styles as s } from "../../theme";
export function Skeleton({
  rows = 2,
  continuous,
}: {
  continuous?: boolean;
  rows?: number;
}) {
  const alpha = useSharedValue(1);
  const reduced = useReducedMotion();
  useEffect(() => {
    alpha.value = reduced
      ? 1
      : withRepeat(withTiming(0.48, { duration: 820 }), -1, true);
    return () => cancelAnimation(alpha);
  }, [reduced, alpha]);
  const appearance = useAnimatedStyle(() => ({ opacity: alpha.value }));
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando"
      accessibilityState={{ busy: true }}
      style={[{ gap: continuous ? 0 : 12 }, appearance]}
    >
      {Array.from({ length: rows }, (_, i) => (
        <View
          key={i}
          style={[
            s.row,
            continuous
              ? { paddingHorizontal: 16, minHeight: 96, gap: 12 }
              : s.card,
          ]}
        >
          <View
            style={[
              styles.tile,
              continuous && { width: 68, height: 68, borderRadius: 34 },
            ]}
          />
          <View style={[s.grow, { gap: 10 }]}>
            <View style={[styles.line, { width: "42%" }]} />
            <View style={[styles.line, { width: "86%" }]} />
            <View style={[styles.line, { width: "65%" }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  tile: { width: 60, height: 60, borderRadius: 16, backgroundColor: c.border },
  line: { height: 10, borderRadius: 8, backgroundColor: c.border },
});
