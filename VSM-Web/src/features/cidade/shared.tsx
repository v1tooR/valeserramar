import React, { useState } from "react";
import { Text, View, Image, type ImageSourcePropType } from "react-native";
import { Button, Notice } from "../../components/ui";
import { styles as s, colors as c } from "../../theme";
import type { useGuide } from "./service";
import { short, local } from "./time";
export function Status({ result }: { result: ReturnType<typeof useGuide> }) {
  if (!result.city) return <Notice>Escolha uma cidade para consultar.</Notice>;
  if (result.loading)
    return (
      <View accessibilityLabel="Carregando" accessible style={{ gap: 8 }}>
        {[0, 1].map((n) => (
          <View key={n} style={[s.row, { minHeight: 54 }]}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: c.border,
              }}
            />
            <View style={{ flex: 1, gap: 8 }}>
              <View
                style={{
                  height: 12,
                  backgroundColor: c.border,
                  borderRadius: 10,
                }}
              />
              <View
                style={{
                  height: 10,
                  width: "60%",
                  backgroundColor: c.border,
                  borderRadius: 10,
                }}
              />
            </View>
          </View>
        ))}
      </View>
    );
  if (result.example)
    return <Text style={s.muted}>Demonstração · Dados fictícios</Text>;
  if (!result.error) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="alert" style={s.muted}>
        {result.error === "offline"
          ? "Sem conexão."
          : "Não foi possível atualizar."}
        {result.saved
          ? " Dados salvos em " + short(local(result.saved).day) + "."
          : ""}
      </Text>
      <Button
        inline
        secondary
        title="Tentar novamente"
        icon="refresh-cw"
        onPress={result.retry}
      />
    </View>
  );
}
export function Cover({
  url,
  label,
  fallback,
}: {
  url?: string;
  label: string;
  fallback?: ImageSourcePropType;
}) {
  const [failed, set] = useState(false);
  if (!url && !fallback) return null;
  return (
    <View
      style={{
        height: 176,
        borderRadius: 16,
        overflow: "hidden",
        backgroundColor: c.soft,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {failed ? (
        <Text style={s.muted}>Imagem indisponível</Text>
      ) : (
        <Image
          accessibilityLabel={label}
          source={url ? { uri: url, cache: "force-cache" } : fallback}
          style={{ width: "100%", height: "100%" }}
          resizeMode="cover"
          progressiveRenderingEnabled
          onError={() => set(true)}
        />
      )}
    </View>
  );
}
