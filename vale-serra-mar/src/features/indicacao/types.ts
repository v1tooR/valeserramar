import { z } from "zod";
import { allCities, segments } from "../../domain/catalog";
import { foodTypes } from "../../domain/categories";
export const referralCategories = [
  "Alimentação",
  ...segments.filter(
    (segment) => !foodTypes.some((t) => t.segment === segment),
  ),
];
const info = (label: string) => "Tipo de estabelecimento: " + label;
export const noteLimit = (label?: string) =>
  label ? 500 - info(label).length - 1 : 500;
export const formSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome da empresa.").max(120),
    city: z
      .string()
      .trim()
      .refine(
        (city) => allCities.includes(city),
        "Escolha uma cidade da lista.",
      ),
    category: z
      .string()
      .refine(
        (category) => referralCategories.includes(category),
        "Escolha uma categoria.",
      ),
    foodType: z.string().optional(),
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
  })
  .superRefine((v, ctx) => {
    if (v.category !== "Alimentação") return;
    if (!foodTypes.some((t) => t.label === v.foodType))
      ctx.addIssue({
        code: "custom",
        path: ["foodType"],
        message: "Escolha o tipo de estabelecimento.",
      });
    if (v.note.length > noteLimit(v.foodType))
      ctx.addIssue({
        code: "custom",
        path: ["note"],
        message:
          "Reduza a observação para " + noteLimit(v.foodType) + " caracteres.",
      });
  });
export function referralPayload({ foodType, ...data }: FormData) {
  if (data.category !== "Alimentação") return data;
  const type = foodTypes.find((t) => t.label === foodType);
  if (!type) throw Error("Escolha o tipo de estabelecimento.");
  return {
    ...data,
    category: type.segment,
    note: [info(type.label), data.note].filter(Boolean).join("\n"),
  };
}
export const receiptSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected"]),
  createdAt: z.string().datetime(),
});
export type FormData = z.infer<typeof formSchema>;
export type Receipt = z.infer<typeof receiptSchema>;
export type Indicacao = FormData & Receipt & { userId: string | null };
export type Sender = (form: FormData, id: string) => Promise<Receipt>;
