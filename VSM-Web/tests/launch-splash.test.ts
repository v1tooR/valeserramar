import { expect, it } from "@jest/globals";
import {
  canExitSplash,
  splashDeadline,
  splashTiming,
} from "../src/splash/timing";

it("inicia a saída aos 1,2 s quando a próxima tela já está pronta", () => {
  const limit = splashDeadline(0, false);
  expect(canExitSplash(splashTiming.minimum - 1, limit, true, false)).toBe(
    false,
  );
  expect(canExitSplash(splashTiming.minimum, limit, true, false)).toBe(true);
});

it("mostra a próxima tela no limite mesmo com a rede lenta", () => {
  const preparation = 480;
  const limit = splashDeadline(preparation, false);
  expect(canExitSplash(limit - 1, limit, false, false)).toBe(false);
  expect(canExitSplash(limit, limit, false, false)).toBe(true);
  expect(preparation + limit + splashTiming.exit).toBe(splashTiming.maximum);
});

it("permite o fade reduzido assim que a próxima tela está pronta", () => {
  const limit = splashDeadline(200, true);
  expect(canExitSplash(0, -1, true, true)).toBe(false);
  expect(canExitSplash(0, limit, true, true)).toBe(true);
  expect(splashTiming.reducedExit).toBe(300);
});
