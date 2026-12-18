import type { ExpoConfig } from "expo/config";
import splash from "./splash.config.json";

const androidTest = process.env.VSM_ANDROID_VARIANT === "test";

const config: ExpoConfig = {
  name: androidTest ? "Vale Teste" : "Vale, Serra e Mar",
  slug: "vale-serra-mar",
  owner: "eduudevv",
  extra: {
    eas: {
      projectId: "b1199a5a-fb4f-4903-a1e8-c51618547354",
    },
  },
  version: "0.2.36",
  icon: "./assets/app-icon.png",
  orientation: "portrait",
  userInterfaceStyle: "light",
  scheme: androidTest ? "valeserramar-teste" : "valeserramar",
  android: {
    package: androidTest ? "br.com.valeserraemar.tst" : "br.com.valeserraemar.app",
    versionCode: 39,
    permissions: ["android.permission.ACCESS_COARSE_LOCATION", "android.permission.ACCESS_FINE_LOCATION"],
    adaptiveIcon: {
      foregroundImage: "./assets/app-icon-foreground.png",
      backgroundColor: "#08392F",
    },
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY || "",
      },
    },
  },
  ios: {
    bundleIdentifier: "br.com.valeserramar.guia",
    supportsTablet: true,
    infoPlist: {
      NSCalendarsWriteOnlyAccessUsageDescription: "Adicione o evento escolhido ao seu calendário.",
      NSCalendarsUsageDescription: "Adicione o evento escolhido ao seu calendário.",
      NSLocationWhenInUseUsageDescription: "Mostra a distância dos estabelecimentos próximos no mapa.",
    },
  },
  plugins: [
    ["expo-font", { fonts: ["./assets/fonts/Montserrat-Bold.ttf"] }],
    ["expo-dev-client", { addGeneratedScheme: !androidTest }],
    ["expo-status-bar", { style: "light" }],
    [
      "expo-splash-screen",
      {
        ...splash,
        resizeMode: "contain",
        dark: { image: splash.image, backgroundColor: splash.backgroundColor },
      },
    ],
    "expo-secure-store",
    [
      "expo-image-picker",
      {
        photosPermission: "Escolha fotos para o anúncio do seu negócio.",
        microphonePermission: false,
      },
    ],
  ],
};

export default config;
