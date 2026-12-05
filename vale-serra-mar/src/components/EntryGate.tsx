import React, { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScrollView, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { appTermsVersion, legalLinks } from "../legal";
import { openExternal } from "../services/external";
import { colors as c, styles as s } from "../theme";
import { BrandMark } from "./BrandMark";
import { LaunchSplash } from "./LaunchSplash";
import { Button, Notice, Row } from "./ui";

const acceptanceKey = "vale-serra-mar:terms";

export function EntryGate({ children }: { children: React.ReactNode }) {
  const [accepted, setAccepted] = useState<boolean | null>(null);
  const [splash, setSplash] = useState(true);
  const [error, setError] = useState("");
  const finish = useCallback(() => setSplash(false), []);

  useEffect(() => {
    let mounted = true;
    void AsyncStorage.getItem(acceptanceKey)
      .then((value) => { if (mounted) setAccepted(value === appTermsVersion); })
      .catch(() => { if (mounted) setAccepted(false); });
    return () => { mounted = false; };
  }, []);

  async function accept() {
    setError("");
    try {
      await AsyncStorage.setItem(acceptanceKey, appTermsVersion);
      setAccepted(true);
    } catch {
      setError("Não foi possível salvar o aceite neste aparelho. Tente novamente.");
    }
  }

  return (
    <>
      {accepted === true ? children : accepted === false && (
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.content}>
            <BrandMark size={72} radius={22} />
            <Text accessibilityRole="header" style={s.title}>Termos e condições</Text>
            <Text style={s.body}>
              Leia os Termos de Uso do Vale, Serra e Mar e confirme seu aceite para acessar o guia.
            </Text>
            <Row title="Ler os Termos de Uso" icon="file-text" onPress={() => openExternal(legalLinks.terms)} />
            <Row title="Política de Privacidade" icon="shield" onPress={() => openExternal(legalLinks.privacy)} />
            {!!error && <Notice tone="red">{error}</Notice>}
            <Button title="Aceitar e continuar" icon="check" onPress={accept} />
          </ScrollView>
        </SafeAreaView>
      )}
      {splash && <LaunchSplash ready={accepted !== null} onFinish={finish} />}
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.soft },
  content: { flexGrow: 1, justifyContent: "center", gap: 16, padding: 24 },
});
