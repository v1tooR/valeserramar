import React from "react";
import { Logo, links } from "./Portal";
import { useNav, type ScreenName } from "../navigation";
import { useStore } from "../store";
import { Feather } from "@expo/vector-icons";
import { CommonActions } from "@react-navigation/native";
export function Desktop({
  active,
  advertiser,
}: {
  active?: ScreenName;
  advertiser?: boolean;
}) {
  const nav = useNav(),
    { state } = useStore();
  const items = advertiser
    ? ([
        ["Dashboard", "Negócio", "briefcase"],
        ["ManageReservations", "Reservas", "list"],
        ["Indicators", "Indicadores", "bar-chart-2"],
        ["Account", "Conta", "user"],
      ] as const)
    : links;
  const go = (name: ScreenName) =>
    nav.dispatch(CommonActions.navigate({ name, pop: true }));
  return (
    <header className="desktop">
      <div className="bar bound">
        <button onClick={() => go("Home")}>
          <Logo />
        </button>
        <nav>
          {items.map(([name, label, icon]) => (
            <button
              key={name}
              className={active === name ? "on" : ""}
              onClick={() => go(name)}
            >
              <Feather name={icon} size={18} />
              {label}
            </button>
          ))}
        </nav>
        <button onClick={() => go("ChooseCity")}>
          <Feather name="map-pin" size={17} />
          {state.city}
          <Feather name="chevron-down" size={15} />
        </button>
        {!advertiser && (
          <button
            className="action"
            onClick={() =>
              go(state.authenticated ? "BusinessWelcome" : "Advertise")
            }
          >
            Anunciar
          </button>
        )}
      </div>
    </header>
  );
}
