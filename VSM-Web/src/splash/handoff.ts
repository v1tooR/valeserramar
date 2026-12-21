import { createContext } from "react";
import type { View } from "react-native";
import type { AnimatedRef, SharedValue } from "react-native-reanimated";

export const headerMarkSize = 42;
export const headerMarkRadius = 11;

export type SplashHandoff = {
  ready: SharedValue<boolean>;
  exit: SharedValue<number>;
  flying: SharedValue<boolean>;
  headerMark: AnimatedRef<View>;
  headerLaidOut: SharedValue<boolean>;
};

export const SplashHandoffContext = createContext<SplashHandoff | null>(null);
