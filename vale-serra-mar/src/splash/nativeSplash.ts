import * as SplashScreen from "expo-splash-screen";
import { Platform } from "react-native";

export const startupBeganAt = Date.now();

if (Platform.OS !== "web") {
  SplashScreen.setOptions({ fade: false });
  void SplashScreen.preventAutoHideAsync().catch(() => {});
}

export async function revealAnimatedSplash() {
  if (Platform.OS !== "web") {
    await SplashScreen.hideAsync().catch(() => {});
  }
}
