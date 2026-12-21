import { EntryGate as Welcome } from "./Welcome";
import { useDisplay } from "./DisplayMode";
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { appTermsVersion } from "../legal";
import { Portal, type Target } from "./Portal";
const key = "vale-serra-mar:terms";
export const launch: { city: string; target: Target } = {
  city: "",
  target: "Home",
};
export function EntryGate({
  children,
}: {
  children: (ready: () => void) => React.ReactNode;
}) {
  const { desktop } = useDisplay();
  return (
    <Welcome
      desktop={desktop}
      portal={(done) => (
        <Portal
          first
          choose={async (city, target) => {
            await AsyncStorage.setItem(key, appTermsVersion);
            Object.assign(launch, { city, target });
            done();
          }}
        />
      )}
    >
      {children}
    </Welcome>
  );
}
