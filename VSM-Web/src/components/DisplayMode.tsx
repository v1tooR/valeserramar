import React, { createContext, useContext, useState, useEffect } from "react";
import {
  Platform,
  View,
  Text,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { styles as s, colors as c } from "../theme";
const choices = [
  ["auto", "Automático"],
  ["desktop", "Computador"],
  ["mobile", "Celular"],
] as const;
type Choice = (typeof choices)[number][0];
const key = "vsm:display:v1";
function read(): Choice {
  try {
    return (
      choices.find(([v]) => v === window.localStorage.getItem(key))?.[0] ??
      "auto"
    );
  } catch {
    return "auto";
  }
}
const Display = createContext<{
  mode: Choice;
  desktop: boolean;
  save: (v: Choice) => void;
  warning: boolean;
}>({ mode: "auto", desktop: false, save: () => {}, warning: false });
export const useDisplay = () => useContext(Display);
export function DisplayProvider({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const web = Platform.OS === "web";
  const [mode, setMode] = useState<Choice>(() => (web ? read() : "auto"));
  const [warning, warn] = useState(false);
  const desktop =
    web &&
    (mode === "desktop" ||
      (mode === "auto" &&
        width >= 1024 &&
        !(
          height <= 540 &&
          typeof window !== "undefined" &&
          window.matchMedia?.("(pointer: coarse)").matches
        )));
  useEffect(() => {
    if (!web) return;
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === null) setMode(read());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [web]);
  function save(v: Choice) {
    setMode(v);
    try {
      window.localStorage.setItem(key, v);
      warn(false);
    } catch {
      warn(true);
    }
  }
  return (
    <Display.Provider value={{ mode, desktop, save, warning }}>
      <View
        style={{
          flex: 1,
          width: "100%",
          alignSelf: "center",
          maxWidth: web && !desktop && width >= 768 ? 680 : undefined,
        }}
      >
        {children}
      </View>
    </Display.Provider>
  );
}
export function DisplayPicker() {
  const { mode, desktop, save, warning } = useDisplay();
  return (
    <View style={[s.card, { gap: 10 }]}>
      <Text accessibilityRole="header" style={s.heading}>
        Modo de exibição
      </Text>
      <Text accessibilityLiveRegion="polite" style={s.muted}>
        {mode === "auto"
          ? "O layout acompanha a largura da tela. Agora em modo " +
            (desktop ? "computador." : "celular.")
          : "Sua escolha vale neste navegador."}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Modo de exibição"
        style={{ gap: 6 }}
      >
        {choices.map(([value, label]) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={label}
            aria-checked={value === mode}
            accessibilityState={{ checked: value === mode }}
            onPress={() => save(value)}
            style={{
              minHeight: 46,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              paddingHorizontal: 14,
              backgroundColor: value === mode ? c.mint : c.soft,
            }}
          >
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 9,
                borderColor: c.green,
                borderWidth: value === mode ? 6 : 1,
                backgroundColor: c.white,
              }}
            />
            <Text
              style={[s.body, { fontWeight: value === mode ? "700" : "400" }]}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {warning && (
        <Text accessibilityRole="alert" style={s.muted}>
          O navegador bloqueou o armazenamento. A escolha vale até recarregar a
          página.
        </Text>
      )}
    </View>
  );
}
