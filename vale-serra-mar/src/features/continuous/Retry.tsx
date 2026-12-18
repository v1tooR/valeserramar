import React from "react";
import { Text, View } from "react-native";
import { useStore } from "../../store";
import { Icon, IconButton } from "../../components/ui";
import { connectionMessage } from "../feedback/status";
import { styles as s } from "../../theme";
export function Retry() {
  const { refresh, loadError } = useStore();
  return loadError ? (
    <View style={[s.row, { paddingHorizontal: 16, paddingVertical: 8 }]}>
      <Icon name="alert-circle" />
      <Text accessibilityLiveRegion="polite" style={[s.muted, s.grow]}>
        {connectionMessage(loadError)}
      </Text>
      <IconButton
        icon="refresh-cw"
        label="Tentar novamente"
        onPress={refresh}
      />
    </View>
  ) : null;
}
