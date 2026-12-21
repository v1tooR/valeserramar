import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { request, ApiError } from "../../api/client";
import { combinePublished } from "./published";
import { AppState } from "react-native";
import { guide, type Guide } from "./schema";

type Result = {
  city: string;
  data?: Guide;
  loading: boolean;
  error?: "offline" | "error";
  saved?: number;
};
const pending = new Map<string, Promise<Result>>();
export async function fetchGuide(city: string): Promise<Result> {
  const key = "city-guide:v2:" + city;

  try {
    const data = guide.parse(
      await request("/city-guide?city=" + encodeURIComponent(city)),
    );
    if (data.city !== city) throw Error();
    const result = { city, data, saved: Date.now(), loading: false };
    await AsyncStorage.setItem(key, JSON.stringify(result)).catch(() => {});
    return { ...result, data: combinePublished(city, data) };
  } catch (e) {
    const error = e instanceof ApiError && !e.status ? "offline" : "error";
    try {
      const cache = JSON.parse((await AsyncStorage.getItem(key)) || "null");
      if (cache?.data?.city === city && Number.isFinite(cache.saved))
        return {
          city,
          data: combinePublished(city, guide.parse(cache.data)),
          loading: false,
          error,
          saved: cache.saved,
        };
    } catch {}
    return { city, data: combinePublished(city), error, loading: false };
  }
}
export function useGuide(city: string) {
  const [state, set] = useState<Result>({ city, loading: true });
  const [rev, refresh] = useState(0);
  const retry = useCallback(() => refresh((n) => n + 1), []);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") retry();
    });
    return () => sub.remove();
  }, [retry]);
  useEffect(() => {
    if (!city) return;
    let active = true;
    set((prev) => ({
      city,
      loading: true,
      data:
        prev.city === city && prev.data ? prev.data : combinePublished(city),
    }));
    const job =
      pending.get(city) ?? fetchGuide(city).finally(() => pending.delete(city));
    pending.set(city, job);
    job.then((result) => {
      if (active) set(result);
    });
    return () => {
      active = false;
    };
  }, [city, rev]);
  return {
    ...(!city
      ? { city, loading: false }
      : state.city === city
        ? state
        : { city, loading: true }),
    retry,
    example: false,
  };
}
