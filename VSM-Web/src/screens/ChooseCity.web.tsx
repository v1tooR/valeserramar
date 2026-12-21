import { ChooseCityScreen as CityList } from "./CityList";
import { useDisplay } from "../components/DisplayMode";
import React from "react";
import { Portal } from "../components/Portal";
import { useNav } from "../navigation";
import { useStore } from "../store";
import { visitCity } from "../domain/catalog";
export function ChooseCityScreen() {
  const nav = useNav(),
    { update } = useStore();
  const { desktop } = useDisplay();
  if (!desktop) return <CityList />;
  return (
    <Portal
      back={nav.canGoBack() ? () => nav.goBack() : undefined}
      choose={(city, target) => {
        update((s) => visitCity(s, city));
        nav.reset({
          index: target === "Home" ? 0 : 1,
          routes:
            target === "Home"
              ? [{ name: "Home" }]
              : [{ name: "Home" }, { name: target }],
        });
      }}
    />
  );
}
