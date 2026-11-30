import React, { useEffect, useState } from "react";
import { PermissionsAndroid, Platform, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import type { Coordinates } from "../maps/openStreetMap";

export type LocationResult =
  { position: Coordinates } | { error: "permission" | "unavailable" };

const baseUrl = "https://localhost/";
const source = {
  baseUrl,
  html: `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'">
<script>
  const send = value => window.ReactNativeWebView.postMessage(JSON.stringify(value));
  if (!navigator.geolocation) send({error: 'unavailable'});
  else navigator.geolocation.getCurrentPosition(
    ({coords}) => send({position: {latitude: coords.latitude, longitude: coords.longitude}}),
    error => send({error: error.code === 1 ? 'permission' : 'unavailable'}),
    {timeout: 12000, maximumAge: 60000}
  );
</script>`,
};

export function parseLocation(message: string): LocationResult {
  try {
    const value = JSON.parse(message);
    const position = value?.position;
    if (
      position &&
      Number.isFinite(position.latitude) &&
      Number.isFinite(position.longitude) &&
      Math.abs(position.latitude) <= 90 &&
      Math.abs(position.longitude) <= 180
    ) {
      return {
        position: {
          latitude: position.latitude,
          longitude: position.longitude,
        },
      };
    }
    return {
      error: value?.error === "permission" ? "permission" : "unavailable",
    };
  } catch {
    return { error: "unavailable" };
  }
}

export function DeviceLocation({
  onResult,
}: {
  onResult: (value: LocationResult) => void;
}) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    const finish = (value: LocationResult) => {
      if (active) onResult(value);
    };

    async function request() {
      if (Platform.OS === "web") {
        const geolocation = globalThis.navigator?.geolocation;
        if (!geolocation) return finish({ error: "unavailable" });
        geolocation.getCurrentPosition(
          ({ coords }) =>
            finish({
              position: {
                latitude: coords.latitude,
                longitude: coords.longitude,
              },
            }),
          (error) =>
            finish({ error: error.code === 1 ? "permission" : "unavailable" }),
          { timeout: 12000, maximumAge: 60000 },
        );
        return;
      }
      if (Platform.OS === "android") {
        const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
        const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;
        const permissions = await PermissionsAndroid.requestMultiple([
          fine,
          coarse,
        ]);
        if (permissions[fine] !== PermissionsAndroid.RESULTS.GRANTED)
          return finish({ error: "permission" });
      }
      if (active) setEnabled(true);
    }

    void request().catch(() => finish({ error: "unavailable" }));
    return () => {
      active = false;
    };
  }, [onResult]);

  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => onResult({ error: "unavailable" }), 18000);
    return () => clearTimeout(timer);
  }, [enabled, onResult]);

  if (!enabled) return null;
  return (
    <View
      style={styles.hidden}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <WebView
        source={source}
        originWhitelist={["*"]}
        geolocationEnabled
        javaScriptEnabled
        setSupportMultipleWindows={false}
        mixedContentMode="never"
        onShouldStartLoadWithRequest={({ url }) =>
          url === baseUrl || url === "about:blank"
        }
        onMessage={({ nativeEvent }) =>
          onResult(parseLocation(nativeEvent.data))
        }
        onError={() => onResult({ error: "unavailable" })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
    overflow: "hidden",
  },
});
