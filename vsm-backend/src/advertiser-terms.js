import { z } from "zod";
import { row } from "./db.js";
import { fail, parse, session } from "./security.js";

export const advertiserTermsVersion = z.literal("2026-12-04");
export const publicProfile = `name,email,phone,
  CASE WHEN google_subject IS NOT NULL THEN 'google' END AS "authProvider",
  advertiser_terms_version AS "advertiserTermsVersion"`;

export function profileResponse({ authProvider, advertiserTermsVersion: accepted, ...profile }) {
  return {
    ...profile,
    ...(authProvider && { authProvider }),
    ...(accepted && { advertiserTermsVersion: accepted }),
  };
}

export function registerAdvertiserTerms(app, db) {
  app.post("/me/advertiser-terms", async (req) => {
    const { accountId, digest } = await session(db, req);
    const { version } = parse(z.object({ version: advertiserTermsVersion }), req.body);
    const profile = await row(db, `UPDATE vsm.accounts
      SET advertiser_terms_accepted_at = CASE
          WHEN advertiser_terms_version = $2 THEN COALESCE(advertiser_terms_accepted_at, now())
          ELSE now()
        END,
        advertiser_terms_version = $2
      WHERE id = $1 AND deleted_at IS NULL AND EXISTS (
        SELECT 1 FROM vsm.sessions WHERE token_hash = $3 AND expires_at > now()
      )
      RETURNING ${publicProfile}`, [accountId, version, digest]);
    if (!profile) fail(401, "Sessão inválida ou expirada.");
    return profileResponse(profile);
  });
}
