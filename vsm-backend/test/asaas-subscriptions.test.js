import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { createApp } from "../src/app.js";
import { advertiserRecord, subscriptions } from "../src/admin/data.js";
import { migrate, migrateAsaasSubscriptions } from "../src/db.js";
import { issueSession, passwordHash } from "../src/security.js";

test("Assinaturas de produção: valor, autorização, conciliação, renovação e cancelamento", async () => {
  const tmp = await mkdtemp(join(tmpdir(), "vsm-billing-"));
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  const postgres = new EmbeddedPostgres({
    databaseDir: join(tmp, "pg"), port, user: "postgres", password: "billing-test",
    persistent: false, initdbFlags: ["--encoding=UTF8"],
    postgresFlags: ["-c", "unix_socket_directories="], onLog: () => {},
  });
  const webhookToken = "teste-de-integracao-no-servidor";
  const calls = [];
  const payments = new Map();
  const checkouts = [];
  let db;
  let app;
  let started = false;
  const clientClosures = [];
  try {
    await postgres.initialise();
    await postgres.start();
    started = true;
    db = new pg.Pool({ host: "127.0.0.1", port, user: "postgres", password: "billing-test" });
    db.on("connect", (client) => clientClosures.push(new Promise((resolve) => client.once("end", resolve))));
    await migrate(db);
    await migrateAsaasSubscriptions(db);
    const fetcher = async (value, options) => {
      const url = new URL(value);
      assert.equal(url.origin, "https://api.asaas.com");
      assert.equal(options.headers.access_token, "fake-production-key");
      calls.push({ path: url.pathname, method: options.method });
      if (url.pathname === "/v3/checkouts") {
        assert.equal(options.method, "POST");
        const body = JSON.parse(options.body);
        assert.deepEqual(body.billingTypes, ["CREDIT_CARD"]);
        assert.deepEqual(body.chargeTypes, ["RECURRENT"]);
        assert.equal(body.callback.successUrl, "https://api.example.test/billing/asaas/return");
        checkouts.push(body);
        return Response.json({ id: "checkout-" + checkouts.length });
      }
      if (url.pathname === "/v3/payments") {
        const checkout = url.searchParams.get("checkoutSession");
        const subscription = url.searchParams.get("subscription");
        const matches = [...payments.values()].filter((p) =>
          checkout ? p.checkoutSession === checkout : p.subscription === subscription);
        return Response.json({ data: matches.map((p) => {
          if (p.id !== "pay_account") return p;
          const { checkoutSession, ...payment } = p;
          return payment;
        }) });
      }
      if (url.pathname.startsWith("/v3/payments/"))
        return Response.json(payments.get(url.pathname.split("/").at(-1)));
      if (url.pathname === "/v3/subscriptions/sub_test" && options.method === "DELETE")
        return new Response(null, { status: 200 });
      throw new Error("Operação inesperada no teste: " + url.pathname);
    };
    app = await createApp({
      db, origin: "https://api.example.test", mediaDir: join(tmp, "media"),
      asaas: { apiKey: "fake-production-key", webhookToken, enabled: true, fetcher },
    });
    const send = (method, url, payload, headers = {}) => app.inject({ method, url, payload, headers });
    const account = async (email) => {
      const id = randomUUID();
      await db.query("INSERT INTO vsm.accounts(id,email,name,phone,password_hash) VALUES ($1,$2,'Teste','12999999999',$3)",
        [id, email, await passwordHash("senha-fixture-123")]);
      return { id, headers: { authorization: "Bearer " + await issueSession(db, id) } };
    };
    const first = await account("billing@example.test");
    const other = await account("other@example.test");
    const id = randomUUID();
    await db.query("INSERT INTO vsm.businesses(id,owner_id,data) VALUES ($1,$2,'{}')", [id, first.id]);
    const path = "/businesses/" + id + "/asaas-subscription";
    const read = async () => (await send("GET", "/businesses/" + id + "/subscription",
      undefined, first.headers)).json();
    const checkout = (owner, amountCents = 8000, planId = "monthly") =>
      send("POST", path + "/checkout", { planId, amountCents }, owner.headers);
    const event = async (event, data, id = "evt_" + randomUUID(), token = webhookToken) =>
      send("POST", "/webhooks/asaas/assinaturas", { id, event, ...data }, { "asaas-access-token": token });

    assert.equal((await send("GET", path, undefined, first.headers)).json().canCheckout, false);
    assert.equal((await checkout(first)).statusCode, 409);
    await db.query("UPDATE vsm.businesses SET status='Aprovado' WHERE id=$1", [id]);
    assert.equal((await checkout(other)).statusCode, 404);
    assert.equal((await checkout(first, 1)).statusCode, 409);
    const offers = await send("GET", path, undefined, first.headers);
    assert.deepEqual(offers.json().plans.map((plan) => plan.amountCents), [8000, 70000]);
    const responses = await Promise.all([checkout(first), checkout(first)]);
    for (const response of responses) {
      assert.equal(response.statusCode, 200, response.body);
      assert.deepEqual(response.json(), { url: "https://asaas.com/checkoutSession/show?id=checkout-1" });
    }
    assert.equal(checkouts.length, 1);
    assert.equal(checkouts[0].subscription.cycle, "MONTHLY");
    assert.equal(checkouts[0].items[0].value, 80);
    assert.equal((await checkout(first, 70000, "annual")).statusCode, 409);
    assert.equal((await read()).status, "Aguardando pagamento");
    assert.equal((await send("GET", "/billing/asaas/return")).statusCode, 200);
    assert.equal((await read()).status, "Aguardando pagamento");
    assert.equal((await event("CHECKOUT_PAID", { checkout: { id: "checkout-1" } }, "evt_forged", "errado")).statusCode, 403);
    assert.equal((await event("CHECKOUT_PAID", { checkout: { id: "checkout-1" } })).statusCode, 200);
    assert.equal((await read()).status, "Confirmando pagamento");

    const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
    const snapshot = {
      id: "pay_initial", subscription: "sub_test", checkoutSession: "checkout-1",
      billingType: "CREDIT_CARD", value: 79.99, dueDate: today, status: "CONFIRMED",
    };
    payments.set(snapshot.id, snapshot);
    const confirmed = () => event("PAYMENT_CONFIRMED", { payment: snapshot });
    assert.equal((await confirmed()).statusCode, 200);
    assert.equal((await read()).status, "Confirmando pagamento");
    snapshot.value = 80;
    assert.equal((await confirmed()).statusCode, 200);
    const active = await read();
    assert.equal(active.status, "Ativa");
    assert.equal(active.amount, 80);
    assert.ok(active.dueDate > today);
    assert.equal((await send("DELETE", "/me", { password: "senha-fixture-123" }, first.headers)).statusCode, 409);
    assert.equal((await send("GET", path, undefined, first.headers)).statusCode, 200);

    const renewal = { ...snapshot, id: "pay_renewal", checkoutSession: null, dueDate: active.dueDate, status: "RECEIVED" };
    payments.set(renewal.id, renewal);
    const renewed = () => event("PAYMENT_RECEIVED", { payment: renewal }, "evt_renewal&1");
    assert.equal((await renewed()).statusCode, 200);
    const count = calls.length;
    assert.equal((await renewed()).statusCode, 200);
    assert.equal(calls.length, count);
    assert.ok((await read()).dueDate > active.dueDate);
    renewal.status = "REFUNDED";
    assert.equal((await event("PAYMENT_REFUNDED", { payment: renewal })).statusCode, 200);
    assert.equal((await event("PAYMENT_RECEIVED", { payment: { ...renewal, status: "RECEIVED" } })).statusCode, 200);
    assert.equal((await read()).dueDate, active.dueDate);

    assert.equal((await send("POST", path + "/cancel", undefined, other.headers)).statusCode, 404);
    assert.equal((await send("POST", path + "/cancel", undefined, first.headers)).statusCode, 204);
    assert.equal((await read()).status, "Ativa até o fim do período");
    assert.equal((await checkout(first)).statusCode, 409);
    assert.equal((await event("SUBSCRIPTION_DELETED", { subscription: { id: "sub_test" } })).statusCode, 200);
    assert.equal((await read()).status, "Ativa até o fim do período");
    assert.equal(calls.filter((call) => call.method === "DELETE").length, 1);

    const annualId = randomUUID();
    await db.query("INSERT INTO vsm.businesses(id,owner_id,status,data) VALUES ($1,$2,'Aprovado','{}')", [annualId, other.id]);
    const annual = "/businesses/" + annualId + "/asaas-subscription";
    const annualPurchase = () => send("POST", annual + "/checkout", { planId: "annual", amountCents: 70000 }, other.headers);
    assert.equal((await annualPurchase()).statusCode, 200);
    assert.equal(checkouts[1].subscription.cycle, "YEARLY");
    assert.equal(checkouts[1].items[0].value, 700);
    assert.equal((await event("CHECKOUT_EXPIRED", { checkout: { id: "checkout-2" } })).statusCode, 200);
    assert.equal((await annualPurchase()).statusCode, 200);
    assert.equal(checkouts.length, 3);

    // O assinante novo ainda não tem estabelecimento e o webhook pode atrasar.
    const newcomer = await account("primeiro-pagamento@example.test");
    const accountBilling = "/me/asaas-subscription";
    const readAccount = async (owner = newcomer) => {
      const result = await send("GET", accountBilling, undefined, owner.headers);
      assert.equal(result.statusCode, 200, result.body);
      return result.json();
    };
    const announcement = {
      name: "Primeiro anúncio", segment: "Restaurantes", region: "Vale do Paraíba",
      city: "Aparecida", district: "Centro", description: "Descrição do anúncio para teste.",
      address: "Rua de teste", cep: "12570000", number: "10", phone: "12999999999",
      instagram: "", latitude: null, longitude: null, photo: "", gallery: [],
      hours: Array.from({ length: 7 }, (_, index) => ({
        day: String(index), open: false, from: "", to: "",
      })),
      acceptsReservations: false, amenities: [], rooms: [], checkIn: "", checkOut: "",
    };
    const create = (key, owner = newcomer) => send("POST", "/businesses", announcement,
      { ...owner.headers, "idempotency-key": key });
    const initially = await readAccount();
    assert.equal(initially.subscription.status, "Não contratada");
    assert.equal(initially.canCheckout, true);
    const blocked = await create("new-business");
    assert.equal(blocked.statusCode, 402, blocked.body);
    assert.match(blocked.json().message, /Confirme o pagamento/);

    const start = () => send("POST", accountBilling + "/checkout",
      { planId: "annual", amountCents: 70000 }, newcomer.headers);
    const orders = await Promise.all([start(), start()]);
    for (const order of orders) {
      assert.equal(order.statusCode, 200, order.body);
      assert.match(order.json().url, /checkout-4$/);
    }
    assert.equal(checkouts.length, 4);
    const pending = await readAccount();
    assert.equal(pending.canRegister, false);
    assert.equal(pending.subscription.status, "Aguardando pagamento");
    assert.equal((await advertiserRecord(db, newcomer.id)).checkout_status, "Aguardando pagamento");
    assert.equal((await subscriptions(db, { q: "primeiro-pagamento@" })).records[0].account_id, newcomer.id);
    assert.equal((await create("new-business")).statusCode, 402);
    assert.equal((await send("DELETE", "/me", { password: "senha-fixture-123" }, newcomer.headers)).statusCode, 409);
    assert.equal((await readAccount(other)).subscription.status, "Não contratada");

    const accountPayment = {
      id: "pay_account", subscription: "sub_account", checkoutSession: "checkout-4",
      billingType: "CREDIT_CARD", value: 700, dueDate: today, status: "CONFIRMED",
    };
    payments.set(accountPayment.id, accountPayment);
    assert.equal((await send("POST", accountBilling + "/refresh", undefined, newcomer.headers)).statusCode, 204);
    const paid = await readAccount();
    assert.equal(paid.canRegister, true);
    assert.equal(paid.subscription.planId, "annual");
    assert.equal(paid.subscription.amount, 700);
    assert.match(paid.subscription.dueDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal((await subscriptions(db, { account: newcomer.id, status: "Ativa" })).records[0].business_id, null);
    assert.equal((await create("other-business", other)).statusCode, 402);

    const creations = await Promise.all([create("new-business"), create("new-business-2")]);
    assert.deepEqual(creations.map((response) => response.statusCode).sort(), [201, 402]);
    const registered = creations.find((response) => response.statusCode === 201).json();
    const matchingKey = creations[0].statusCode === 201 ? "new-business" : "new-business-2";
    assert.equal((await create(matchingKey)).json().id, registered.id);
    const linked = await send("GET", "/businesses/" + registered.id + "/subscription",
      undefined, newcomer.headers);
    assert.deepEqual(linked.json(), { status: "Ativa", plan: "Anual", amount: 700, dueDate: paid.subscription.dueDate });
    assert.equal((await readAccount()).canRegister, false);
    assert.equal((await subscriptions(db, { account: newcomer.id, status: "Ativa" })).records[0].business_id, registered.id);
    await migrate(db);
    const linkedAfterMigration = await send("GET", "/businesses/" + registered.id + "/subscription",
      undefined, newcomer.headers);
    assert.deepEqual(linkedAfterMigration.json(), linked.json());
  } finally {
    await app?.close();
    await db?.end();
    await Promise.all(clientClosures);
    if (started) await postgres.stop();
    await rm(tmp, { recursive: true, force: true });
  }
});
