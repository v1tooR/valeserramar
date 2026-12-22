import fs from "node:fs";
const log = (o) =>
  fs.appendFileSync(
    "dist/monitor-seo.jsonl",
    JSON.stringify({ data: new Date().toISOString(), ...o }) + "\n",
  );
for (const strategy of ["mobile", "desktop"]) {
  try {
    const q = new URLSearchParams({
      url: "https://portal.valeserraemar.com.br/",
      strategy,
    });
    if (process.env.PSI_KEY) q.set("key", process.env.PSI_KEY);
    const r = await fetch(
      "https://www.googleapis.com/pagespeedonline/v5/runPagespeed?" + q,
      { signal: AbortSignal.timeout(150000) },
    );
    if (!r.ok) {
      log({ strategy, erro: r.status });
      process.exitCode = 1;
      continue;
    }
    const j = await r.json(),
      m = j.lighthouseResult;
    log({
      strategy,
      score: m.categories.performance.score,
      LCPms: m.audits["largest-contentful-paint"].numericValue,
      CLS: m.audits["cumulative-layout-shift"].numericValue,
      crux: j.loadingExperience?.metrics || null,
    });
    if (
      m.categories.performance.score < 0.8 ||
      m.audits["largest-contentful-paint"].numericValue > 2500
    )
      process.exitCode = 1;
  } catch {
    log({ strategy, erro: "Falha de consulta" });
    process.exitCode = 1;
  }
}
