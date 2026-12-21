import type { EventItem } from "../cidade/schema";
import { local, shift, weekday } from "../cidade/time";
export function week(today: string) {
  return Array.from({ length: 7 }, (_, i) => shift(today, i - weekday(today)));
}
const ranges = new WeakMap<EventItem, [string,string]>();
export function occurs(e: EventItem, day: string) {
  let range = ranges.get(e);
  if(!range){
    range = [local(Date.parse(e.start)).day, local(e.end?Date.parse(e.end)-1:Date.parse(e.start)).day];
    ranges.set(e,range);
  }
  return range[0] <= day && day <= range[1];
}
export function upcoming(events: EventItem[], today: string, now: number) {
  const last = week(today)[6];
  return events
    .filter(
      (e) => (e.end ? Date.parse(e.end) > now : Date.parse(e.start) >= now) && local(Date.parse(e.start)).day <= last,
    )
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .slice(0, 3);
}
export function agendaUrl(e: EventItem, location: string, title: string) {
  const iso = (value: string) =>
    new Date(value).toISOString().replace(/[-:]/g, "").replace(".000Z", "Z");
  return (
    "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" +
    encodeURIComponent(title) +
    "&location=" +
    encodeURIComponent(location) +
    "&details=" +
    encodeURIComponent(e.description) +
    "&dates=" +
    iso(e.start) +
    "/" +
    iso(e.end??e.start)
  );
}
