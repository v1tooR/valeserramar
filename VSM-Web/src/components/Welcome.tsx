import React, { useCallback, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  interpolate,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { appTermsVersion, legalLinks } from "../legal";
import { openExternal } from "../services/external";
import { SplashHandoffContext } from "../splash/handoff";
import { colors as c, styles as s } from "../theme";
import { AnimatedSplash } from "./AnimatedSplash";
import { BrandMark } from "./BrandMark";
import { Button, Notice, Row } from "./ui";

const acceptanceKey = "vale-serra-mar:terms";

export function EntryGate({
  children,
  desktop = false,
  portal,
}: {
  desktop?: boolean;
  portal?: (done: () => void) => React.ReactNode;
  children: (onReady: () => void) => React.ReactNode;
}) {
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const [splash, setSplash] = useState(!desktop);
  useEffect(() => {
    if (desktop) setSplash(false);
  }, [desktop]);
  const [error, setError] = useState("");
  const ready = useSharedValue(false);
  const exit = useSharedValue(0);
  const flying = useSharedValue(false);
  const headerMark = useAnimatedRef<View>();
  const headerLaidOut = useSharedValue(false);
  const handoff = useMemo(
    () => ({ ready, exit, flying, headerMark, headerLaidOut }),
    [ready, exit, flying, headerMark, headerLaidOut],
  );
  const fadeIn = useAnimatedStyle(() => ({
    opacity: interpolate(exit.get(), [0, 0.8, 1], [0, 1, 1]),
  }));
  const onReady = useCallback(() => ready.set(true), [ready]);
  const finish = useCallback(() => setSplash(false), []);

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(acceptanceKey)
      .then((value) => {
        if (mounted) setAccepted(value === appTermsVersion);
      })
      .catch(() => {
        if (mounted) setAccepted(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  async function accept() {
    setError("");
    try {
      await AsyncStorage.setItem(acceptanceKey, appTermsVersion);
      setAccepted(true);
    } catch {
      setError(
        "Não foi possível salvar o aceite neste aparelho. Tente novamente.",
      );
    }
  }

  useEffect(() => {
    if (!splash || typeof document === "undefined") return;
    const timer = setTimeout(() => setSplash(false), 3100);
    return () => clearTimeout(timer);
  }, [splash]);
  if (desktop && accepted === false && portal)
    return <>{portal(() => setAccepted(true))}</>;
  return (
    <SplashHandoffContext.Provider value={handoff}>
      <Animated.View
        style={[styles.body, splash ? fadeIn : { opacity: 1 }]}
        pointerEvents={splash ? "none" : "auto"}
        accessibilityElementsHidden={splash}
        importantForAccessibility={splash ? "no-hide-descendants" : "auto"}
        aria-hidden={splash}
      >
        {accepted === null ? (
          <View style={styles.loading}>
            <ActivityIndicator color={c.green} />
          </View>
        ) : accepted ? (
          children(onReady)
        ) : (
          <SafeAreaView role="main" onLayout={onReady} style={styles.safe}>
            <ScrollView contentContainerStyle={styles.content}>
              <BrandMark size={72} radius={22} />
              <Text accessibilityRole="header" style={s.title}>
                Termos e condições
              </Text>
              <Text style={s.body}>
                Leia os Termos de Uso do Vale, Serra e Mar e confirme seu aceite
                para acessar o guia.
              </Text>
              <Row
                title="Ler os Termos de Uso"
                icon="file-text"
                onPress={() => openExternal(legalLinks.terms)}
              />
              <Row
                title="Política de Privacidade"
                icon="shield"
                onPress={() => openExternal(legalLinks.privacy)}
              />
              {!!error && <Notice tone="red">{error}</Notice>}
              <Button
                title="Aceitar e continuar"
                icon="check"
                onPress={accept}
              />
            </ScrollView>
          </SafeAreaView>
        )}
      </Animated.View>
      {splash && <AnimatedSplash handoff={handoff} onFinish={finish} />}
    </SplashHandoffContext.Provider>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  safe: { flex: 1, backgroundColor: c.soft },
  content: { flexGrow: 1, justifyContent: "center", gap: 16, padding: 24 },
});
