import { randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { owned } from "./catalog.js";
import { row, transaction } from "./db.js";
import { fail, hash, parse, session } from "./security.js";

const apiUrl = "https://api.asaas.com/v3";
const checkoutPage = "https://asaas.com/checkoutSession/show";
const checkoutMinutes = 30;
const billingDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });
const plans = {
  monthly: { label: "Mensal", cycle: "MONTHLY", launch: 8000, regular: 12000 },
  annual: { label: "Anual", cycle: "YEARLY", launch: 70000, regular: 105000 },
};
const purchase = z.object({
  planId: z.enum(["monthly", "annual"]),
  amountCents: z.number().int().positive(),
}).strict();
const paymentEvents = new Set([
  "PAYMENT_CREATED", "PAYMENT_UPDATED", "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE", "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED", "PAYMENT_DELETED",
  "PAYMENT_RESTORED", "PAYMENT_REFUNDED", "PAYMENT_PARTIALLY_REFUNDED",
  "PAYMENT_REFUND_IN_PROGRESS", "PAYMENT_REFUND_DENIED",
  "PAYMENT_CHARGEBACK_REQUESTED", "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
]);
const checkoutEvents = new Map([
  ["CHECKOUT_CANCELED", "Cancelada"],
  ["CHECKOUT_EXPIRED", "Checkout expirado"],
]);
const providerId = (value) => typeof value === "string" && /^[\w-]{1,100}$/.test(value);
const providerDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().startsWith(value);
};

export async function requireNoAsaasContracts(client, businessIds, accountId = null) {
  if ((businessIds.length || accountId) && await row(client, `
    SELECT 1 FROM vsm.asaas_contracts
    WHERE (business_id=ANY($1::uuid[]) OR account_id=$2) AND closed_reason IS NULL LIMIT 1
  `, [businessIds, accountId]))
    fail(409, "Cancele a cobrança ou a renovação do Asaas antes de excluir este cadastro.");
}

export async function lockPaidAccountContract(client, accountId) {
  const latest = await row(client, `SELECT id FROM vsm.asaas_contracts
    WHERE account_id=$1 AND business_id IS NULL ORDER BY created_at DESC,id DESC LIMIT 1 FOR UPDATE`, [accountId]);
  if (latest)
    return row(client, "SELECT id FROM vsm.asaas_account_contracts WHERE account_id=$1 AND id=$2 AND paid",
      [accountId, latest.id]);
}

function asaasClient(apiKey, fetcher) {
  return async (request, path, { method = "GET", body, allowMissing = false, ignoreBody = false } = {}) => {
    let result;
    try {
      result = await fetcher(apiUrl + path, {
        method,
        headers: {
          accept: "application/json",
          access_token: apiKey,
          "User-Agent": "VilaSerraMar/1.0",
          ...(body && { "content-type": "application/json" }),
        },
        ...(body && { body: JSON.stringify(body) }),
        redirect: "error",
        signal: AbortSignal.timeout(6000),
      });
      if (result.ok) return ignoreBody || result.status === 204 ? {} : await result.json();
      if (allowMissing && result.status === 404) return null;
    } catch {
      request.log.warn("Falha de comunicação com o Asaas.");
      fail(502, "Falha de comunicação com o Asaas.");
    }
    request.log.warn({ asaasStatus: result.status }, "O Asaas recusou a solicitação.");
    fail(502, "O Asaas recusou a solicitação.");
  };
}

function matchesPayment(contract, payment, filteredByCheckout) {
  return providerId(payment?.id) && providerId(payment.subscription) &&
    (contract.subscription_id
      ? payment.subscription === contract.subscription_id
      : payment.checkoutSession === contract.checkout_id ||
        (filteredByCheckout && !payment.checkoutSession)) &&
    payment.billingType === "CREDIT_CARD" && providerDate(payment.dueDate);
}

async function recordPayment(client, contract, payment, filteredByCheckout = false) {
  if (!matchesPayment(contract, payment, filteredByCheckout)) return;
  const refunded = Array.isArray(payment.refunds) &&
    payment.refunds.some((refund) => refund.status === "DONE" && refund.value > 0);
  const status = payment.deleted ? "DELETED" :
    refunded ? "PARTIALLY_REFUNDED" : String(payment.status ?? "PENDING").slice(0, 60);
  const paid = ["CONFIRMED", "RECEIVED"].includes(status) &&
    typeof payment.value === "number" && Math.round(payment.value * 100) === contract.amount_cents;
  await client.query(`
    UPDATE vsm.asaas_contracts SET subscription_id=$2, checkout_paid=true
    WHERE id=$1 AND subscription_id IS NULL
  `, [contract.id, payment.subscription]);
  contract.subscription_id = payment.subscription;
  await client.query(`
    INSERT INTO vsm.asaas_contract_payments(id,contract_id,due_date,paid_until,status)
    VALUES ($1,$2,$3,CASE WHEN $4 THEN ($3::date +
      CASE WHEN $5='annual' THEN interval '1 year' ELSE interval '1 month' END)::date ELSE NULL END,$6)
    ON CONFLICT (id) DO UPDATE SET due_date=EXCLUDED.due_date,
      paid_until=EXCLUDED.paid_until, status=EXCLUDED.status
    WHERE vsm.asaas_contract_payments.contract_id=EXCLUDED.contract_id
  `, [payment.id, contract.id, payment.dueDate, paid, contract.plan_code, status]);
}

async function checkPayments(client, request, asaas, contract) {
  const filter = contract.subscription_id
    ? { subscription: contract.subscription_id }
    : { checkoutSession: contract.checkout_id };
  const params = new URLSearchParams({ ...filter, limit: "10" });
  const result = await asaas(request, "/payments?" + params);
  if (!Array.isArray(result?.data)) fail(502, "Resposta inválida do Asaas.");
  for (const payment of result.data)
    await recordPayment(client, contract, payment, "checkoutSession" in filter);
}

async function endContract(client, contract, reason) {
  await client.query("UPDATE vsm.asaas_contracts SET closed_reason=$2 WHERE id=$1 AND closed_reason IS NULL",
    [contract.id, reason]);
}

async function activeLegacySubscription(client, id) {
  return row(client, `
    SELECT 1 FROM vsm.subscriptions WHERE business_id=$1
      AND lower(status) IN ('ativa','ativo','active')
      AND (due_date IS NULL OR due_date >= (now() AT TIME ZONE 'America/Sao_Paulo')::date)
  `, [id]);
}

const checkoutUrl = (id) => checkoutPage + "?id=" + encodeURIComponent(id);
const openContract = (db, { businessId, accountId }) => row(db, `
  SELECT * FROM vsm.asaas_contracts
  WHERE (business_id=$1 OR account_id=$2) AND closed_reason IS NULL FOR UPDATE
`, [businessId, businessId ? null : accountId]);

function currentContract(db, { businessId, accountId }) {
  return businessId
    ? row(db, "SELECT * FROM vsm.asaas_current_contracts WHERE business_id=$1", [businessId])
    : row(db, "SELECT *,paid_until::text AS due_date FROM vsm.asaas_account_contracts WHERE account_id=$1", [accountId]);
}

const usableCheckout = (contract) => contract && !contract.closed_reason &&
  !contract.checkout_paid && !contract.subscription_id && +contract.checkout_expires_at > Date.now();

const subscriptionView = (contract) => contract ? {
  status: contract.status,
  plan: contract.plan,
  planId: contract.plan_code,
  amount: Number(contract.amount),
  dueDate: contract.due_date,
} : { status: "Não contratada", plan: null, planId: null, amount: null, dueDate: null };

export async function registerAsaasSubscriptions(app, { db, origin, config }) {
  const { apiKey, webhookToken, enabled = false, priceTier = "launch", fetcher = globalThis.fetch } = config ?? {};
  const configured = Boolean(apiKey && webhookToken && new URL(origin).protocol === "https:");
  if (priceTier !== "launch" && priceTier !== "regular") throw new Error("Faixa de preço do Asaas inválida.");
  if (enabled && !configured) throw new Error("Configure a chave de produção, o token e a URL HTTPS da API.");
  const asaas = configured ? asaasClient(apiKey, fetcher) : null;
  const webhookDigest = configured && Buffer.from(hash(webhookToken), "hex");
  const returnUrl = origin + "/billing/asaas/return";

  async function billingTarget(client, request, lock = false) {
    const { accountId } = await session(client, request);
    if (lock) {
      const account = await row(client, "SELECT id FROM vsm.accounts WHERE id=$1 AND deleted_at IS NULL FOR NO KEY UPDATE", [accountId]);
      if (!account) fail(404, "Anunciante não encontrado.");
    }
    const store = request.params?.id ? await owned(client, request.params.id, accountId, lock) : null;
    return { accountId, businessId: store?.id ?? null, eligible: !store || store.status === "Aprovado" };
  }

  async function billingState(request, reply) {
    const target = await billingTarget(db, request);
    const contract = await currentContract(db, target);
    const open = contract && !contract.closed_reason;
    const allowed = enabled && target.eligible && !open && !contract?.paid &&
      !(target.businessId && await activeLegacySubscription(db, target.businessId));
    return reply.header("Cache-Control", "no-store").send({
      canCheckout: Boolean(allowed),
      canCancel: Boolean(asaas && open),
      canRegister: !target.businessId && Boolean(contract?.paid),
      checkoutUrl: usableCheckout(contract) ? checkoutUrl(contract.checkout_id) : null,
      plans: allowed ? Object.entries(plans).map(([id, plan]) => ({
        id, label: plan.label, amountCents: plan[priceTier],
      })) : [],
      ...(!target.businessId && { subscription: subscriptionView(contract) }),
    });
  }

  const rateLimit = { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } };
  async function startCheckout(request, reply) {
    if (!enabled) fail(409, "A contratação de assinaturas está indisponível.");
    const input = parse(purchase, request.body);
    const plan = plans[input.planId];
    const amountCents = plan[priceTier];
    if (input.amountCents !== amountCents) fail(409, "O preço do plano foi atualizado. Confira o novo valor.");
    const url = await transaction(db, async (client) => {
      const target = await billingTarget(client, request, true);
      if (!target.eligible) fail(409, "A assinatura fica disponível após a aprovação do estabelecimento.");
      const open = await openContract(client, target);
      if (usableCheckout(open) && open.plan_code === input.planId && open.amount_cents === amountCents)
        return checkoutUrl(open.checkout_id);
      if (open) fail(409, "Já existe uma assinatura ou checkout em andamento.");
      const current = await currentContract(client, target);
      if (current?.paid || (target.businessId && await activeLegacySubscription(client, target.businessId)))
        fail(409, "Já existe um plano vigente.");
      const id = randomUUID();
      const result = await asaas(request, "/checkouts", {
        method: "POST",
        body: {
          billingTypes: ["CREDIT_CARD"],
          chargeTypes: ["RECURRENT"],
          minutesToExpire: checkoutMinutes,
          externalReference: id,
          callback: { successUrl: returnUrl, cancelUrl: returnUrl, expiredUrl: returnUrl },
          items: [{ name: "Vila Serra e Mar — Plano " + plan.label,
            description: "Assinatura para anunciantes", quantity: 1, value: amountCents / 100 }],
          subscription: { cycle: plan.cycle, nextDueDate: billingDate.format(new Date()) },
        },
      });
      if (!providerId(result?.id)) fail(502, "O Asaas retornou um checkout inválido.");
      await client.query(`
        INSERT INTO vsm.asaas_contracts (id,business_id,account_id,plan_code,amount_cents,checkout_id,checkout_expires_at)
        VALUES ($1,$2,$3,$4,$5,$6,clock_timestamp()+($7::int * interval '1 minute'))
      `, [id, target.businessId, target.businessId ? null : target.accountId, input.planId,
        amountCents, result.id, checkoutMinutes]);
      return checkoutUrl(result.id);
    });
    return reply.header("Cache-Control", "no-store").send({ url });
  }

  async function cancelCheckout(request, reply) {
    if (!configured) fail(409, "A configuração do Asaas está indisponível.");
    await transaction(db, async (client) => {
      const target = await billingTarget(client, request, true);
      const open = await openContract(client, target);
      if (!open) return;
      if (!open.subscription_id) await checkPayments(client, request, asaas, open);
      if (open.subscription_id) {
        await asaas(request, "/subscriptions/" + open.subscription_id, {
          method: "DELETE", allowMissing: true, ignoreBody: true,
        });
      } else {
        if (open.checkout_paid) fail(409, "Aguarde a confirmação da assinatura antes de cancelar a renovação.");
        await asaas(request, "/checkouts/" + open.checkout_id + "/cancel", {
          method: "POST", body: {}, ignoreBody: true,
        });
      }
      await endContract(client, open, "Cancelada");
    });
    return reply.code(204).send();
  }

  async function refreshPayment(request, reply) {
    if (!configured) fail(409, "A configuração do Asaas está indisponível.");
    await transaction(db, async (client) => {
      const target = await billingTarget(client, request, true);
      const open = await openContract(client, target);
      if (open) await checkPayments(client, request, asaas, open);
    });
    return reply.code(204).send();
  }

  for (const resource of ["/me/asaas-subscription", "/businesses/:id/asaas-subscription"]) {
    app.get(resource, billingState);
    app.post(resource + "/checkout", rateLimit, startCheckout);
    app.post(resource + "/cancel", rateLimit, cancelCheckout);
    app.post(resource + "/refresh", rateLimit, refreshPayment);
  }

  app.get("/billing/asaas/return", async (_request, reply) => reply
    .header("Cache-Control", "no-store")
    .header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
    .type("text/html; charset=utf-8").send(`<!doctype html><html lang="pt-BR">
      <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Vila Serra e Mar</title><main><h1>Assinatura</h1>
      <p>Volte ao Vila Serra e Mar e abra Perfil, depois Assinatura. Toque em Atualizar assinatura para conferir o pagamento.</p></main></html>`));

  app.post("/webhooks/asaas/assinaturas", async (request) => {
    const token = request.headers["asaas-access-token"];
    if (!configured || typeof token !== "string" ||
      !timingSafeEqual(webhookDigest, Buffer.from(hash(token), "hex")))
      fail(403, "Webhook não autorizado.");
    const { id, event, payment, checkout, subscription } = request.body ?? {};
    if (typeof id !== "string" || !/^[\w&-]{1,200}$/.test(id))
      fail(422, "Identificador de evento inválido.");
    const lookup = paymentEvents.has(event) && providerId(payment?.id) ? {
      checkout: payment.checkoutSession, subscription: payment.subscription, payment: payment.id,
    } : (event === "CHECKOUT_PAID" || checkoutEvents.has(event)) && providerId(checkout?.id) ? {
      checkout: checkout.id,
    } : event === "SUBSCRIPTION_DELETED" && providerId(subscription?.id) ? {
      subscription: subscription.id,
    } : null;
    if (lookup) await transaction(db, async (client) => {
      const contract = await row(client, `
        SELECT c.* FROM vsm.asaas_contracts c
        WHERE c.checkout_id=$1 OR c.subscription_id=$2 OR c.id=(
          SELECT contract_id FROM vsm.asaas_contract_payments WHERE id=$3
        )
        ORDER BY (c.subscription_id=$2) DESC NULLS LAST LIMIT 1 FOR UPDATE
      `, [lookup.checkout, lookup.subscription, lookup.payment].map((value) => providerId(value) ? value : null));
      if (!contract) return;
      const seen = await row(client, `
        INSERT INTO vsm.asaas_contract_events(id,contract_id) VALUES ($1,$2)
        ON CONFLICT (id) DO NOTHING RETURNING id
      `, [id, contract.id]);
      if (!seen) return;
      if (lookup.payment) {
        const snapshot = await asaas(request, "/payments/" + lookup.payment, {
          allowMissing: event === "PAYMENT_DELETED",
        });
        if (snapshot?.id === lookup.payment) await recordPayment(client, contract, snapshot);
        if (!snapshot && event === "PAYMENT_DELETED")
          await client.query(`UPDATE vsm.asaas_contract_payments SET status='DELETED', paid_until=NULL
            WHERE id=$1 AND contract_id=$2`, [lookup.payment, contract.id]);
      } else if (event === "CHECKOUT_PAID") {
        await client.query("UPDATE vsm.asaas_contracts SET checkout_paid=true WHERE id=$1", [contract.id]);
        await checkPayments(client, request, asaas, contract);
      } else if (event === "SUBSCRIPTION_DELETED") {
        await endContract(client, contract, "Cancelada");
      } else if (!contract.checkout_paid && !contract.subscription_id) {
        await endContract(client, contract, checkoutEvents.get(event));
      }
    });
    return { ok: true };
  });
}
