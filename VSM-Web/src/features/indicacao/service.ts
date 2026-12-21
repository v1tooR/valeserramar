import { request } from "../../api/client";
import { mockSend } from "./mock";
import { receiptSchema, type Sender } from "./types";
export const simulated =
  __DEV__ && process.env.EXPO_PUBLIC_MOCK_INDICACOES === "1";
export const send: Sender = simulated
  ? mockSend
  : async (form, id) => {
      const result = receiptSchema.parse(
        await request("/referrals", {
          method: "POST",
          body: JSON.stringify({ ...form, id }),
        }),
      );
      if (result.id !== id) throw Error("Resposta inesperada");
      return result;
    };
