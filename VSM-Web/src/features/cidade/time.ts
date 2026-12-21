import { useEffect, useState } from "react";
import { AppState } from "react-native";
export function useNow() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const refresh = () => set(Date.now());
    const timer = setInterval(refresh, 15000);
    const sub = AppState.addEventListener("change", refresh);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}
// O guia cobre exclusivamente o horário de Brasília.
const clock = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
export function local(ms:number){
  if (typeof clock.formatToParts !== "function") {
    const iso = new Date(ms - 10800000).toISOString();
    return {day: iso.slice(0,10), time: iso.slice(11,16)};
  }
  const parts=clock.formatToParts(ms);
  const get = (key: string) => parts.find((p) => p.type === key)!.value;
  return {
    day: get("year") + "-" + get("month") + "-" + get("day"),
    time: get("hour") + ":" + get("minute"),
  };
}
export function shift(day: string, n: number) {
  return new Date(Date.parse(day + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
}
export const weekday = (day: string) =>
  new Date(day + "T12:00:00Z").getUTCDay();
export const short = (day: string) => day.slice(8) + "/" + day.slice(5, 7);
