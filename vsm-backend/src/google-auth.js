import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { advertiserTermsVersion, profileResponse, publicProfile } from "./advertiser-terms.js";
import { row, transaction } from "./db.js";
import { fail, hash, issueSession, parse, passwordHash, session } from "./security.js";

const authorizationEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
const tokenEndpoint = "https://oauth2.googleapis.com/token";
const callbackPath = "/auth/google/callback";
const returnToApp = "valeserramar://auth/google";
const randomSecret = () => randomBytes(32).toString("base64url");
const stateToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const digest = z.string().regex(/^[a-f0-9]{64}$/);
const startInput = z.object({
  purpose: z.enum(["login", "register", "delete"]),
  challenge: digest,
  advertiserTermsVersion: advertiserTermsVersion.optional(),
});
export const googleProof = z.object({ state: stateToken, verifier: digest });
const claimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  azp: z.string().optional(),
  sub: z.string().min(1).max(255),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  email_verified: z.literal(true),
  nonce: stateToken,
  exp: z.number().int(),
  name: z.string().optional(),
});

async function exchangeGoogleCode(code, attempt, credentials, redirectUri, fetchToken) {
  const response = await fetchToken(tokenEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      redirect_uri: redirectUri,
      code_verifier: attempt.google_verifier,
    }),
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Google token exchange failed");
  const { id_token: idToken } = await response.json();
  if (typeof idToken !== "string" || idToken.length > 12000)
    throw new Error("Invalid Google ID token");
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Invalid Google ID token");

  // This token comes directly from Google's HTTPS token endpoint, never from the app.
  const claims = claimsSchema.parse(JSON.parse(Buffer.from(parts[1], "base64url")));
  if (claims.aud !== credentials.clientId ||
      (claims.azp && claims.azp !== credentials.clientId) ||
      claims.nonce !== attempt.nonce || claims.exp <= Date.now() / 1000)
    throw new Error("Invalid Google ID token claims");
  return { sub: claims.sub, email: claims.email,
    name: claims.name?.trim().slice(0, 160) || claims.email.split("@")[0].slice(0, 160) };
}

function returnPage(reply, message) {
  return reply.type("text/html; charset=utf-8")
    .header("Cache-Control", "no-store")
    .header("Referrer-Policy", "no-referrer")
    .header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
    .send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Vale, Serra e Mar</title>
      <style>body{font:16px system-ui,sans-serif;background:#f2f7f3;color:#143d31;max-width:28rem;margin:18vh auto;padding:1.5rem}
      h1{font-size:1.65rem}a{display:inline-block;margin-top:1rem;background:#1d6b54;color:white;padding:.8rem 1.15rem;border-radius:.7rem;text-decoration:none}</style>
      <main><h1>Vale, Serra e Mar</h1><p>${message}</p>
      <a href="${returnToApp}">Voltar ao app</a></main></html>`);
}

export function registerGoogleAuth(app, { db, origin, config = {} }) {
  const credentials = { clientId: config.clientId?.trim(), clientSecret: config.clientSecret?.trim() };
  const redirectUri = origin + callbackPath;
  const enabled = Boolean(credentials.clientId && credentials.clientSecret && origin.startsWith("https://"));
  const limited = (max) => ({ config: { rateLimit: { max, timeWindow: "1 minute" } } });

  app.post("/auth/google/start", limited(12), async (req, reply) => {
    if (!enabled) return reply.code(503).send({ message: "O acesso com Google está indisponível." });
    const input = parse(startInput, req.body);
    let accountId = null;
    if (input.purpose === "delete") {
      ({ accountId } = await session(db, req));
      const account = await row(db, "SELECT google_subject FROM vsm.accounts WHERE id = $1", [accountId]);
      if (!account?.google_subject) fail(403, "Confirme a exclusão com a senha da conta.");
    }
    const state = randomSecret();
    const nonce = randomSecret();
    const googleVerifier = randomSecret();
    await db.query("DELETE FROM vsm.google_auth_attempts WHERE expires_at <= now()");
    await db.query(`INSERT INTO vsm.google_auth_attempts
      (state_hash, challenge, nonce, google_verifier, purpose, account_id, advertiser_terms_version)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [hash(state), input.challenge, nonce, googleVerifier, input.purpose, accountId,
      input.purpose === "register" ? input.advertiserTermsVersion ?? null : null]);
    const url = new URL(authorizationEndpoint);
    url.search = new URLSearchParams({
      client_id: credentials.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      prompt: "select_account",
      state,
      nonce,
      code_challenge: createHash("sha256").update(googleVerifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    return reply.header("Cache-Control", "no-store").send({ state, url: url.href });
  });

  app.get(callbackPath, { ...limited(60), logLevel: "silent" }, async (req, reply) => {
    const state = stateToken.safeParse(req.query?.state);
    if (!enabled || !state.success)
      return returnPage(reply, "Este acesso é inválido ou expirou. Inicie novamente pelo app.");

    const key = hash(state.data);
    const attempt = await row(db, `UPDATE vsm.google_auth_attempts SET status = 'verifying'
      WHERE state_hash = $1 AND status = 'pending' AND expires_at > now()
      RETURNING nonce, google_verifier`, [key]);
    if (!attempt)
      return returnPage(reply, "Este acesso já foi usado ou expirou. Volte ao app para continuar.");

    const code = req.query?.code;
    if (typeof code !== "string" || !code || code.length > 4096 || req.query?.error) {
      await db.query("UPDATE vsm.google_auth_attempts SET status = 'cancelled' WHERE state_hash = $1", [key]);
      return returnPage(reply, "A autorização foi cancelada. Volte ao app para tentar novamente.");
    }

    let identity;
    try {
      identity = await exchangeGoogleCode(code, attempt, credentials, redirectUri, config.fetchToken ?? fetch);
    } catch {
      await db.query("UPDATE vsm.google_auth_attempts SET status = 'failed' WHERE state_hash = $1", [key]);
      return returnPage(reply, "O Google não concluiu a autorização. Volte ao app para tentar novamente.");
    }
    await db.query(`UPDATE vsm.google_auth_attempts SET status = 'ready', identity = $2
      WHERE state_hash = $1 AND expires_at > now()`, [key, identity]);
    return returnPage(reply, "Autorização concluída. Volte ao app para continuar.");
  });

  app.post("/auth/google/complete", limited(30), async (req, reply) => {
    const proof = parse(googleProof, req.body);
    const result = await transaction(db, async (client) => {
      const key = hash(proof.state);
      const attempt = await row(client, `SELECT * FROM vsm.google_auth_attempts
        WHERE state_hash = $1 AND challenge = $2 AND expires_at > now() FOR UPDATE`,
      [key, hash(proof.verifier)]);
      if (!attempt) fail(410, "Este acesso expirou. Inicie novamente.");
      if (["pending", "verifying"].includes(attempt.status)) return { status: "pending" };
      if (attempt.status !== "ready") fail(403, "A autorização com Google não foi concluída.");

      const identity = attempt.identity;
      if (attempt.purpose === "delete") {
        const { accountId } = await session(client, req);
        const account = await row(client, "SELECT google_subject FROM vsm.accounts WHERE id = $1", [accountId]);
        if (attempt.account_id !== accountId || account?.google_subject !== identity.sub)
          fail(403, "Confirme com a conta Google vinculada ao Vale, Serra e Mar.");
        return { status: "confirmed" };
      }

      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", ["vsm-google:" + identity.sub]);
      let account = await row(client, `SELECT id, ${publicProfile} FROM vsm.accounts
        WHERE google_subject = $1 AND deleted_at IS NULL FOR NO KEY UPDATE`, [identity.sub]);
      if (!account) {
        if (await row(client, "SELECT 1 FROM vsm.accounts WHERE email = $1", [identity.email]))
          fail(409, "Este e-mail já tem uma conta. Entre com sua senha.");
        if (attempt.purpose !== "register")
          fail(404, "Crie sua conta com o Google primeiro.");

        const secret = await passwordHash(randomSecret());
        account = await row(client, `INSERT INTO vsm.accounts
          (id, email, name, phone, password_hash, google_subject, advertiser_terms_version, advertiser_terms_accepted_at)
          VALUES ($1,$2,$3,'',$4,$5,$6,CASE WHEN $6::text IS NOT NULL THEN now() END)
          RETURNING id, ${publicProfile}`,
        [randomUUID(), identity.email, identity.name, secret, identity.sub, attempt.advertiser_terms_version]);
      }
      const { id, ...profile } = account;
      const token = await issueSession(client, id);
      await client.query("DELETE FROM vsm.google_auth_attempts WHERE state_hash = $1", [key]);
      return { status: "authenticated", token, profile: profileResponse(profile) };
    });
    return reply.header("Cache-Control", "no-store").send(result);
  });
}

export async function consumeGoogleDeletion(client, accountId, { state, verifier }) {
  const proof = await row(client, `DELETE FROM vsm.google_auth_attempts AS attempt
    USING vsm.accounts AS account WHERE attempt.state_hash = $1 AND attempt.challenge = $2
      AND attempt.purpose = 'delete' AND attempt.account_id = $3 AND attempt.status = 'ready'
      AND attempt.expires_at > now() AND account.id = $3 AND account.deleted_at IS NULL
      AND attempt.identity->>'sub' = account.google_subject RETURNING attempt.state_hash`,
  [hash(state), hash(verifier), accountId]);
  if (!proof) fail(403, "A confirmação com Google é inválida ou expirou.");
}
