import { z } from "zod";
import { allCities, segments } from "../../domain/catalog";
export const formSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(120),
  city: z
    .string()
    .trim()
    .refine((city) => allCities.includes(city), "Escolha uma cidade da lista."),
  category: z
    .string()
    .refine(
      (category) => segments.some((s) => s === category),
      "Escolha uma categoria.",
    ),
  contact: z
    .string()
    .trim()
    .max(120)
    .refine(
      (v) =>
        !v ||
        (/^[+()\d\s.-]+$/.test(v)
          ? /^\d{8,15}$/.test(v.replace(/\D/g, ""))
          : v.length >= 3),
      "Confira o contato informado.",
    ),
  note: z.string().trim().max(500),
});
export const receiptSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected"]),
  createdAt: z.string().datetime(),
});
export type FormData = z.infer<typeof formSchema>;
export type Receipt = z.infer<typeof receiptSchema>;
export type Indicacao = FormData & Receipt & { userId: string | null };
export type Sender = (form: FormData, id: string) => Promise<Receipt>;
