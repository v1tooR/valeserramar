import { EntryGate as Welcome } from "./Welcome";
import { useDisplay } from "./DisplayMode";
import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { appTermsVersion } from "../legal";
import { Portal, type Target } from "./Portal";
import { allCities } from "../domain/catalog";
const key = "vale-serra-mar:terms";
const requested =
  typeof location !== "undefined"
    ? /^#guia\/([^/]+)(?:\/([0-9a-f-]{36}|anunciar|indicar))?$/.exec(
        location.hash,
      )
    : null;
const requestedCity =
  allCities.find((c) => encodeURIComponent(c) === requested?.[1]) || "";
export const launch: {
  city: string;
  target: Target | "Business" | "Indication";
  businessId?: string;
} = {
  city: requestedCity,
  target:
    requestedCity && requested?.[2]
      ? requested[2] === "indicar"
        ? "Indication"
        : requested[2] === "anunciar"
          ? "Advertise"
          : "Business"
      : "Home",
  businessId:
    requestedCity && requested?.[2]?.length === 36 ? requested[2] : undefined,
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
          requestedCity={requestedCity}
          choose={async (city, target) => {
            await AsyncStorage.setItem(key, appTermsVersion);
            Object.assign(launch, {
              city,
              target:
                city === requestedCity && requested?.[2]
                  ? launch.target
                  : target,
            });
            done();
          }}
        />
      )}
    >
      {children}
    </Welcome>
  );
}
