import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { assets } from "../assets";
import { BrandMark } from "./BrandMark";

const native = Platform.OS !== "web";
const background = "#08392F";
const minimumVisibleMs = 1550;

export function LaunchSplash({ ready, onFinish }: { ready: boolean; onFinish: () => void }) {
  const progress = useRef(new Animated.Value(0)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const [motion, setMotion] = useState<"checking" | "animate" | "reduce">("checking");
  const [minimumElapsed, setMinimumElapsed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMinimumElapsed(true), minimumVisibleMs);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => { if (mounted) setMotion(reduced ? "reduce" : "animate"); })
      .catch(() => { if (mounted) setMotion("reduce"); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (motion === "checking") return;
    if (motion === "reduce") {
      progress.setValue(1);
      return;
    }
    const entrance = Animated.timing(progress, {
      toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: native,
    });
    entrance.start();
    return () => entrance.stop();
  }, [motion, progress]);

  useEffect(() => {
    if (!ready || !minimumElapsed) return;
    if (motion !== "animate") {
      onFinish();
      return;
    }
    const exit = Animated.timing(opacity, {
      toValue: 0, duration: 230, easing: Easing.inOut(Easing.quad), useNativeDriver: native,
    });
    exit.start(({ finished }) => { if (finished) onFinish(); });
    return () => exit.stop();
  }, [minimumElapsed, motion, onFinish, opacity, ready]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.stage, { opacity }]}>
      <StatusBar style="light" />
      <View style={styles.halo} />
      <Image accessible={false} source={assets.landscape} style={styles.landscape} resizeMode="cover" />
      <Animated.View style={[styles.identity, {
        opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }),
        transform: [{
          translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }),
        }],
      }]}>
        <BrandMark size={116} radius={32} />
        <Text accessibilityRole="header" style={styles.name}>Vale, Serra e Mar</Text>
      </Animated.View>
      {minimumElapsed && !ready && (
        <ActivityIndicator accessibilityLabel="Carregando o guia" color="#C7E7CB" style={styles.spinner} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  stage: {
    backgroundColor: background, alignItems: "center", justifyContent: "center",
    overflow: "hidden", zIndex: 10, elevation: 10,
  },
  halo: {
    position: "absolute", top: "19%", width: 304, height: 304, borderRadius: 152,
    backgroundColor: "#114939", opacity: 0.75,
  },
  landscape: {
    position: "absolute", bottom: -2, width: "100%", height: "23%", opacity: 0.33,
  },
  identity: { alignItems: "center", gap: 22, marginHorizontal: 22 },
  name: { color: "#FCFFF7", fontSize: 29, fontWeight: "800", textAlign: "center" },
  spinner: { position: "absolute", bottom: "26%" },
});
