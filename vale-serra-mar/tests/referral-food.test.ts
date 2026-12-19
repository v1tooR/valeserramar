import { it, expect } from "@jest/globals";
import {
  formSchema,
  referralPayload,
  noteLimit,
} from "../src/features/indicacao/types";
import { foodTypes } from "../src/domain/categories";
import { segments } from "../src/domain/catalog";
const data = {
  name: "Teste",
  city: "Caçapava",
  category: "Alimentação",
  note: "Centro",
  contact: "",
};
it.each(foodTypes)(
  "envia $label com o segmento válido e a observação",
  (type) => {
    const result = referralPayload(
      formSchema.parse({ ...data, foodType: type.label }),
    );
    expect(segments).toContain(result.category);
    expect(result.category).toBe(type.segment);
    expect(result.note).toBe(
      "Tipo de estabelecimento: " + type.label + "\nCentro",
    );
    expect(result).not.toHaveProperty("foodType");
  },
);
it("exige tipo válido apenas em alimentação", () => {
  expect(formSchema.safeParse(data).success).toBe(false);
  expect(formSchema.safeParse({ ...data, foodType: "inválido" }).success).toBe(
    false,
  );
  expect(
    referralPayload(
      formSchema.parse({ ...data, category: "Comércio", foodType: "Doceria" }),
    ),
  ).toEqual({ ...data, category: "Comércio" });
});
it("respeita o limite da API sem cortar a observação", () => {
  const form = {
    ...data,
    foodType: "Doceria",
    note: "a".repeat(noteLimit("Doceria")),
  };
  expect(referralPayload(formSchema.parse(form)).note.length).toBe(500);
  expect(formSchema.safeParse({ ...form, note: form.note + "a" }).success).toBe(
    false,
  );
});
import { directoryPlaces } from "../src/features/publico/directory";
import { searchPublicPlaces } from "../src/maps/publicPlaces";
it("separa os postos de Caçapava por cidade e tipo", () => {
  const list = directoryPlaces("Caçapava");
  expect(list.filter((p) => "source" in p)).toHaveLength(21);
  expect(
    searchPublicPlaces(list, "UBS").some((p) => p.name === "UBS - Centro"),
  ).toBe(true);
  expect(directoryPlaces("Ubatuba").some((p) => "source" in p)).toBe(false);
  expect(directoryPlaces("")).toEqual([]);
});
