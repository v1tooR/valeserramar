import { it, expect, jest } from "@jest/globals";
import { fetchGuide } from "../src/features/cidade/service";
import { request, ApiError } from "../src/api/client";
import { published } from "../src/features/cidade/published";
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("../src/api/client", () => ({
  request: jest.fn(),
  ApiError: class extends Error {
    status = 0;
  },
}));
it("usa a última resposta validada offline apenas na cidade correspondente", async () => {
  const city = "Ubatuba";
  const api = jest.mocked(request);
  api
    .mockResolvedValueOnce(published(city))
    .mockRejectedValue(new ApiError("offline"));
  const online = await fetchGuide(city);
  expect(online.data?.lines).toEqual(published(city).lines);
  const cache = await fetchGuide(city);
  expect(cache.data).toEqual(online.data);
  expect(cache.error).toBe("offline");
  expect((await fetchGuide("Aparecida")).data).toEqual(published("Aparecida"));
});
