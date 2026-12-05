import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db.js";

test("Google, aceite do anunciante e exclusão com PostgreSQL", async () => {
  const home = await mkdtemp(join(tmpdir(), "vsm-google-"));
  const port = Number(process.env.TEST_GOOGLE_PG_PORT || "55442");
  const postgres = new EmbeddedPostgres({
    databaseDir: join(home, "pg"), port, user: "postgres", password: "local-test",
    persistent: false, initdbFlags: ["--encoding=UTF8"], postgresFlags: ["-c", "unix_socket_directories="],
    onLog: () => {}, onError: console.error,
  });
  const origin = "https://api.example.test";
  const clientId = "vsm-test.apps.googleusercontent.com";
  const verifier = "1".repeat(64);
  const challenge = createHash("sha256").update(verifier).digest("hex");
  const version = "2026-12-04";
  let db, app, started;
  let tokenRequests = 0;
  const authorizations = new Map();
  try {
    await postgres.initialise();
    await postgres.start();
    started = true;
    db = new pg.Pool({ host: "127.0.0.1", port, user: "postgres", password: "local-test" });
    await migrate(db);
    app = await createApp({
      db, origin, mediaDir: join(home, "media"),
      google: {
        clientId, clientSecret: "local-test",
        async fetchToken(url, { body }) {
          assert.equal(url, "https://oauth2.googleapis.com/token");
          assert.equal(body.get("client_id"), clientId);
          assert.equal(body.get("redirect_uri"), origin + "/auth/google/callback");
          const record = authorizations.get(body.get("code"));
          const pkce = createHash("sha256").update(body.get("code_verifier")).digest("base64url");
          assert.equal(record.pkce, pkce);
          tokenRequests++;
          const claims = {
            iss: "https://accounts.google.com", aud: clientId, nonce: record.nonce,
            sub: "google-account-1", email: "conta@gmail.com", email_verified: true,
            name: "Conta Google", exp: Math.floor(Date.now() / 1000) + 300,
            ...record.identity,
          };
          const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
          return new Response(JSON.stringify({ id_token: "eyJhbGciOiJSUzI1NiJ9." + payload + ".local" }));
        },
      },
    });
    async function send(method, url, { body, token, status = 200 } = {}) {
      const res = await app.inject({
        method, url, payload: body, headers: token ? { authorization: "Bearer " + token } : {},
      });
      assert.equal(res.statusCode, status, method + " " + url + ": " + res.body);
      return res.headers["content-type"]?.includes("json") ? res.json() : res;
    }
    async function start(purpose, extras = {}, token) {
      const { state, url } = await send("POST", "/auth/google/start",
        { token, body: { purpose, challenge, ...extras } });
      const oauth = new URL(url);
      assert.equal(oauth.origin, "https://accounts.google.com");
      assert.equal(oauth.searchParams.get("state"), state);
      assert.equal(oauth.searchParams.get("code_challenge_method"), "S256");
      assert.equal(oauth.searchParams.get("scope"), "openid email profile");
      const proof = { state, verifier };
      const callback = (code, identity = {}) => {
        authorizations.set(code, { identity, nonce: oauth.searchParams.get("nonce"),
          pkce: oauth.searchParams.get("code_challenge") });
        return "/auth/google/callback?state=" + state + "&code=" + code;
      };
      return { proof, callback };
    }
    const complete = (flow, status = 200, token) =>
      send("POST", "/auth/google/complete", { body: flow.proof, token, status });

    const signup = await start("register", { advertiserTermsVersion: version });
    assert.equal((await complete(signup)).status, "pending");
    await complete({ proof: { ...signup.proof, verifier: "2".repeat(64) } }, 410);
    const callback = signup.callback("signup");
    const success = await send("GET", callback);
    assert.match(success.body, /valeserramar:\/\/auth\/google/);
    assert.equal(success.headers["cache-control"], "no-store");
    await send("GET", callback);
    assert.equal(tokenRequests, 1);
    const { token, profile } = await complete(signup);
    assert.equal(profile.email, "conta@gmail.com");
    assert.equal(profile.authProvider, "google");
    assert.equal(profile.advertiserTermsVersion, version);
    await complete(signup, 410);
    const accepted = await db.query("SELECT advertiser_terms_accepted_at FROM vsm.accounts WHERE email=$1", [profile.email]);
    assert.ok(accepted.rows[0].advertiser_terms_accepted_at);
    await send("POST", "/me/advertiser-terms", { token, body: { version: "inexistente" }, status: 422 });
    await send("POST", "/me/advertiser-terms", { token, body: { version } });
    const reaccepted = await db.query("SELECT advertiser_terms_accepted_at FROM vsm.accounts WHERE email=$1", [profile.email]);
    assert.deepEqual(reaccepted.rows[0], accepted.rows[0]);

    const login = await start("login");
    await send("GET", login.callback("login"));
    assert.equal((await complete(login)).profile.email, profile.email);

    const invalid = await start("register");
    await send("GET", invalid.callback("unverified", { email_verified: false }));
    await complete(invalid, 403);

    await send("POST", "/auth/register", {
      body: { name: "Conta com senha", phone: "12999999999", email: "existente@example.test", password: "exemplo-seguro-123" },
      status: 201,
    });
    const collision = await start("register");
    await send("GET", collision.callback("collision", { sub: "google-account-2", email: "existente@example.test" }));
    await complete(collision, 409);

    const wrong = await start("delete", {}, token);
    await send("GET", wrong.callback("wrong", { sub: "google-account-2" }));
    await complete(wrong, 403, token);
    await send("DELETE", "/me", { token, body: { google: wrong.proof }, status: 403 });

    const deletion = await start("delete", {}, token);
    await send("GET", deletion.callback("deletion"));
    assert.equal((await complete(deletion, 200, token)).status, "confirmed");
    await send("DELETE", "/me", { token, body: { google: deletion.proof }, status: 204 });
    await send("GET", "/me", { token, status: 401 });
    assert.equal((await db.query("SELECT 1 FROM vsm.accounts WHERE email=$1", [profile.email])).rowCount, 0);
  } finally {
    await app?.close();
    await db?.end();
    if (started) await postgres.stop();
    await rm(home, { recursive: true, force: true });
  }
});
