import type { Sender, Indicacao } from "./types";
const examples = new Map<string, Indicacao>();
export const mockSend: Sender = async (form, id) => {
  const item = examples.get(id) ?? {
    ...form,
    id,
    createdAt: new Date().toISOString(),
    status: "pending" as const,
    userId: null,
  };
  examples.set(id, item);
  return item;
};
