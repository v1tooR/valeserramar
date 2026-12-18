import { Alert } from "./Dialogs";
import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  Pressable,
  type PressableProps,
  type ViewProps,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  cancelAnimation,
  useReducedMotion as usePreference,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { errorMessage } from "../api/client";
export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduced)
      .catch(() => {});
    const event = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );
    return () => event.remove();
  }, []);
  return reduced;
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function Tap({
  style,
  onPress,
  onPressIn,
  onPressOut,
  children,
  disabled,
  ...props
}: PressableProps) {
  const scale = useSharedValue(1);
  const animation = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));
  const reduced = usePreference();
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelAnimation(scale);
    };
  }, [scale]);
  const animate = (toValue: number) => {
    scale.value = reduced
      ? 1
      : withTiming(toValue, { duration: toValue === 1 ? 155 : 90 });
  };
  return (
    <AnimatedPressable
      {...props}
      disabled={disabled || busy}
      accessibilityState={{
        ...props.accessibilityState,
        disabled: disabled || busy,
        busy,
      }}
      style={[
        { minWidth: 44, minHeight: 44 },
        typeof style === "function" ? style({ pressed }) : style,
        animation,
        {
          opacity: disabled ? 0.45 : pressed ? 0.82 : 1,
        },
      ]}
      onPressIn={(e) => {
        setPressed(true);
        animate(0.97);
        onPressIn?.(e);
        if (Platform.OS !== "web" && !reduced)
          void Haptics.selectionAsync().catch(() => {});
      }}
      onPressOut={(e) => {
        setPressed(false);
        animate(1);
        onPressOut?.(e);
      }}
      onPress={async (e) => {
        if (lock.current) return;
        lock.current = true;
        try {
          const result = onPress?.(e) as unknown;
          if (
            result &&
            typeof (result as Promise<unknown>).then === "function"
          ) {
            setBusy(true);
            await result;
          }
        } catch (error) {
          Alert.alert("Não foi possível concluir", errorMessage(error));
        } finally {
          lock.current = false;
          if (mounted.current) setBusy(false);
        }
      }}
    >
      {(state) => (
        <>
          {typeof children === "function" ? children(state) : children}
          {busy && (
            <ActivityIndicator
              color="#06382F"
              style={{
                position: "absolute",
                right: 8,
                top: 8,
                backgroundColor: "#FFFFFF",
                borderRadius: 12,
              }}
            />
          )}
        </>
      )}
    </AnimatedPressable>
  );
}
export function Entrance({ children, style, ...props }: ViewProps) {
  const reduced = usePreference();
  const value = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    value.value = reduced ? 1 : withTiming(1, { duration: 210 });
    return () => cancelAnimation(value);
  }, [reduced, value]);
  const transition = useAnimatedStyle(() => ({
    opacity: value.value,
    transform: [{ translateY: 6 * (1 - value.value) }],
  }));
  return (
    <Animated.View {...props} style={[style, transition]}>
      {children}
    </Animated.View>
  );
}
