import React from "react";
import {
  Platform,
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Tap } from "./Motion";
import { Button, Notice } from "./ui";
import type { useGoogleAuthorization } from "../services/googleAuth";

const logo = require("../../assets/google-g.png");

export function GoogleAction({
  google,
  onPress,
  disabled,
  title = "Continuar com o Google",
}: {
  google: ReturnType<typeof useGoogleAuthorization>;
  onPress: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <View style={styles.actions}>
      {google.phase === "waiting" ? (
        <>
          <Notice>
            {Platform.OS === "web"
              ? "Conclua o acesso na aba do Google, volte aqui e verifique a autorização."
              : "Conclua a autorização no Google e volte ao app."}
          </Notice>
          <Button
            title="Verificar autorização"
            onPress={google.check}
            secondary
          />
          <Button
            title="Cancelar acesso com Google"
            onPress={google.cancel}
            secondary
          />
        </>
      ) : (
        <Tap
          accessibilityRole="button"
          accessibilityLabel={title}
          onPress={onPress}
          disabled={disabled || google.phase !== "idle"}
          style={styles.button}
        >
          {google.phase === "idle" ? (
            <>
              <Image
                accessible={false}
                source={logo}
                style={styles.logo}
                resizeMode="contain"
              />
              <Text style={styles.label}>{title}</Text>
            </>
          ) : (
            <ActivityIndicator color="#1F1F1F" />
          )}
        </Tap>
      )}
      {!!google.error && <Notice tone="red">{google.error}</Notice>}
    </View>
  );
}
const styles = StyleSheet.create({
  actions: { gap: 9 },
  button: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 25,
    backgroundColor: "#FFFFFF",
    borderColor: "#747775",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
  },
  label: {
    color: "#1F1F1F",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    flexShrink: 1,
  },
  logo: { width: 18, height: 18 },
});
