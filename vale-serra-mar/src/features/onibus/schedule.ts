import { local, weekday, shift } from "../cidade/time";
import type { Line } from "../cidade/schema";
export const labels = {
  weekdays: "Dias úteis",
  saturday: "Sábado",
  sunday: "Domingo/feriado",
};
export function kind(line: Line, day: string):keyof typeof labels {
  const w = weekday(day);
  const holiday = line.holidays.includes(day) || [
    "01-01","04-21","05-01","07-09","09-07","10-12","11-02","11-15","11-20","12-25"
  ].includes(day.slice(5)) || ["2026-04-03","2027-03-26"].includes(day);
  if (holiday) return line.holidayTable ?? "sunday";
  return !w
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

export function departures(lines: Line[], now: number) {
  return lines
    .flatMap((line) => {
      const next = nextDeparture(line, now);
      return next ? [{ line, next }] : [];
    })
    .sort((a, b) => a.next.minutes - b.next.minutes)
    .slice(0, 3);
}

export function note(line: Line,type:keyof typeof labels,time:string) {
 return line.notes?.[type==="weekdays"?0:type==="saturday"?1:2]?.[time];
}
