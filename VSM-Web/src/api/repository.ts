import { Platform } from "react-native";
import type {
  Business,
  OfferInput,
  Product,
  Profile,
  Reservation,
  Photo,
} from "../domain/models";
import { ApiError, request } from "./client";
import {
  authSchema,
  businessSchema,
  catalogSchema,
  productSchema,
  profileSchema,
  reservationSchema,
  workspaceSchema,
} from "./schemas";
import { z } from "zod";
const googleStartSchema = z.object({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  url: z.string().regex(/^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/),
});
const googleAuthResult = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending") }),
  z.object({ status: z.literal("confirmed") }),
  authSchema.extend({ status: z.literal("authenticated") }),
]);
export type GoogleAuthInput = {
  purpose: "login" | "register" | "delete";
  challenge: string;
  advertiserTermsVersion?: string;
};
export type GoogleProof = { state: string; verifier: string };
export type GoogleAuthResult = z.infer<typeof googleAuthResult>;
export type AccountConfirmation = string | { google: GoogleProof };
export type AuthData = {
  email: string; password: string; name?: string; phone?: string;
  advertiserTermsVersion?: string;
};

const asaasCheckoutUrl = z.string().regex(/^https:\/\/asaas\.com\/checkoutSession\/show\?id=[\w-]{1,100}$/);
const advertiserBillingPlan = z.object({
  id: z.enum(["monthly", "annual"]),
  label: z.string(),
  amountCents: z.number().int().positive(),
});
export type AdvertiserBillingPlan = z.infer<typeof advertiserBillingPlan>;
const subscription = z.object({
  status: z.string(),
  plan: z.string().nullable(),
  amount: z.number().nullable(),
  dueDate: z.string().nullable(),
});
const advertiserBilling = z.object({
  canCheckout: z.boolean(),
  canCancel: z.boolean(),
  canRegister: z.boolean().default(false),
  checkoutUrl: asaasCheckoutUrl.nullable(),
  plans: z.array(advertiserBillingPlan),
  subscription: subscription.extend({ planId: z.enum(["monthly", "annual"]).nullable() }).optional(),
});
const billingPath = (id?: string) => id
  ? "/businesses/" + encodeURIComponent(id) + "/asaas-subscription"
  : "/me/asaas-subscription";

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new ApiError(
      "Não foi possível ler os dados recebidos. Tente atualizar.",
    );
  return result.data;
}
async function get<T>(path: string, schema: z.ZodType<T>) {
  return parse(schema, await request(path));
}
async function send<T>(
  path: string,
  method: string,
  body: unknown,
  schema: z.ZodType<T>,
  key?: string,
) {
  return parse(
    schema,
    await request(path, {
      method,
      body: JSON.stringify(body),
      ...(key ? { headers: { "Idempotency-Key": key } } : {}),
    }),
  );
}
export async function uploadPhoto(photo: Photo): Promise<string> {
  if (!photo) return "";
  if (typeof photo !== "string")
    throw new ApiError("Escolha uma imagem para seu anúncio.");
  if (/^https:\/\//.test(photo)) return photo;
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(photo)).blob();
    form.append(
      "file",
      blob,
      blob.type === "image/png" ? "photo.png" : "photo.jpg",
    );
  } else {
    const extension =
      photo.split("?")[0].split(".").pop()?.toLowerCase() || "jpg";
    const types: Record<string, string> = {
      png: "image/png",
      webp: "image/webp",
      heic: "image/heic",
      heif: "image/heif",
    };
    form.append("file", {
      uri: photo,
      name: `photo.${extension}`,
      type: types[extension] || "image/jpeg",
    } as unknown as Blob);
  }
  const result = await request<{ url: string }>("/media", {
    method: "POST",
    body: form,
  });
  if (!result.url?.startsWith("https://"))
    throw new ApiError("Não foi possível salvar a imagem.");
  return result.url;
}
async function businessBody(b: Business) {
  const {
    owner, status, correction, id, highlights, draftPlan, publicInfo, lodgingBookingInfo, ...fields
  } = b;
  return {
    ...fields,
    subcategory: b.subcategory ?? null,
    photo: await uploadPhoto(b.photo),
    logo: b.logo ? await uploadPhoto(b.logo) : undefined,
    gallery: await Promise.all(b.gallery.map(uploadPhoto)),
    rooms: await Promise.all(
      b.rooms.map(async (room) => ({
        ...room,
        photo: await uploadPhoto(room.photo),
      })),
    ),
  };
}
export const repository = {
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  catalog: async () =>
    parse(catalogSchema, await request("/catalog", { cache: "no-store" })),
  profile: () => get("/me", profileSchema),
  workspace: () => get("/me/workspace", workspaceSchema),
  reservations: () => get("/reservations", z.array(reservationSchema)),
  auth: (
    mode: "login" | "register",
    data: AuthData,
  ) => send(`/auth/${mode}`, "POST", data, authSchema),
  startGoogleAuthorization: (data: GoogleAuthInput) =>
    send("/auth/google/start", "POST", data, googleStartSchema),
  finishGoogleAuthorization: (proof: GoogleProof) =>
    send("/auth/google/complete", "POST", proof, googleAuthResult),
  acceptAdvertiserTerms: (version: string) =>
    send("/me/advertiser-terms", "POST", { version }, profileSchema),
  updateProfile: (data: Profile) => send("/me", "PATCH", data, profileSchema),
  deleteAccount: async (confirmation: AccountConfirmation) => {
    try {
      const body = typeof confirmation === "string" ? { password: confirmation } : confirmation;
      await request<void>("/me", { method: "DELETE", body: JSON.stringify(body) });
    } catch (error) {
      if (error instanceof ApiError && error.status === 403)
        throw new ApiError(typeof confirmation === "string"
          ? "Senha incorreta. Confira e tente novamente."
          : "A autorização do Google expirou ou não corresponde a esta conta.", 403);
      if (error instanceof ApiError && error.status === 429)
        throw new ApiError("Muitas tentativas. Aguarde um minuto e tente novamente.", 429);
      throw error;
    }
  },
  saveBusiness: async (b: Business, creating: boolean) =>
    send(
      creating ? "/businesses" : `/businesses/${encodeURIComponent(b.id)}`,
      creating ? "POST" : "PATCH",
      await businessBody(b),
      businessSchema,
      creating ? b.id : undefined,
    ),
  setTableReservations: (id: string, acceptsReservations: boolean) =>
    send(
      `/businesses/${encodeURIComponent(id)}/table-reservations`,
      "PATCH",
      { acceptsReservations },
      businessSchema,
    ),
  submit: (id: string) =>
    send(
      `/businesses/${encodeURIComponent(id)}/submit`,
      "POST",
      {},
      businessSchema,
      undefined,
    ),
  saveProduct: async (p: Product, creating: boolean) => {
    const { id, offer, ...data } = p;
    return send(
      `/businesses/${encodeURIComponent(p.businessId)}/products${creating ? "" : `/${encodeURIComponent(id)}`}`,
      creating ? "POST" : "PATCH",
      { ...data, photo: await uploadPhoto(p.photo) },
      productSchema,
      creating ? id : undefined,
    );
  },
  deleteProduct: (p: Product) =>
    request<void>(
      `/businesses/${encodeURIComponent(p.businessId)}/products/${encodeURIComponent(p.id)}`,
      { method: "DELETE" },
    ),
  createOffers: async (businessId: string, data: OfferInput, key: string) =>
    (await send(
      `/businesses/${encodeURIComponent(businessId)}/offers`,
      "POST",
      data,
      z.object({ products: z.array(productSchema) }),
      key,
    )).products,
  reserve: (r: Reservation) => {
    const { id, status, reply, createdAt, estimate, roomName, ...data } = r;
    return send("/reservations", "POST", data, reservationSchema, id);
  },
  respond: (id: string, status: "Confirmada" | "Recusada", reply: string) =>
    send(
      `/reservations/${encodeURIComponent(id)}/respond`,
      "POST",
      { status, reply },
      reservationSchema,
    ),
  cancel: (id: string) =>
    send(
      `/reservations/${encodeURIComponent(id)}/cancel`,
      "POST",
      {},
      reservationSchema,
    ),
  metrics: (id: string, days: number) =>
    get(
      `/businesses/${encodeURIComponent(id)}/metrics?days=${days}`,
      z.object({
        views: z.number().nonnegative(),
        contacts: z.number().nonnegative(),
        requests: z.number().nonnegative(),
        confirmed: z.number().nonnegative(),
      }),
    ),
  subscription: (id: string) =>
    get(
      `/businesses/${encodeURIComponent(id)}/subscription`,
      subscription,
    ),
  advertiserBilling: (id?: string) => get(billingPath(id), advertiserBilling),
  startAdvertiserCheckout: (id: string | undefined, plan: AdvertiserBillingPlan) =>
    send(billingPath(id) + "/checkout", "POST",
      { planId: plan.id, amountCents: plan.amountCents },
      z.object({ url: asaasCheckoutUrl })),
  cancelAdvertiserBilling: (id?: string) =>
    request<void>(billingPath(id) + "/cancel", { method: "POST" }),
  refreshAdvertiserBilling: (id?: string) =>
    request<void>(billingPath(id) + "/refresh", { method: "POST" }),
};
