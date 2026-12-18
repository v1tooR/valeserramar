import { local, weekday, shift } from "../cidade/time";
import type { Line } from "../cidade/schema";
export const labels = {
  weekdays: "Dias úteis",
  saturday: "Sábado",
  sunday: "Domingo/feriado",
};
export function kind(line: Line, day: string) {
  const w = weekday(day);
  return !w || line.holidays.includes(day)
    ? "sunday"
    : w === 6
      ? "saturday"
      : "weekdays";
}
export function nextDeparture(line: Line, now: number) {
  const today = local(now).day;
  for (let i = 0; i <= 7 + line.holidays.length; i++) {
    const day = shift(today, i),
      type = kind(line, day);
    for (const time of line[type]) {
      const diff = Date.parse(day + "T" + time + ":00-03:00") - now;
      if (diff >= 0)
        return { day, time, type, minutes: Math.ceil(diff / 60000), days: i };
    }
  }
}
