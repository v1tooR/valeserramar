import { expect, it } from "@jest/globals";
import { connectionMessage } from "../src/features/feedback/status";
import { colors as c } from "../src/theme";
function luminance(hex: string) {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
it.each([
  [c.white, c.dark],
  [c.muted, c.soft],
  [c.muted, c.white],
  [c.lime, c.dark],
  [c.dark, c.sun],
  [c.green, c.white],
  [c.green, c.mint],
  [c.amber, c.yellow],
  [c.dark, c.blue],
])("contraste AA de %s em %s", (a, b) => {
  const [lo, hi] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(4.5);
});
it("preserva o erro do servidor e identifica falha de conexão", () => {
  expect(connectionMessage("Confira sua internet")).toMatch(/Sem conexão/);
  expect(connectionMessage("Acesso negado")).toBe("Acesso negado");
});
