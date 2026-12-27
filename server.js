const express = require("express");
const path = require("path");

const app = express();
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
const APIFY_TOKEN = process.env.APIFY_TOKEN;
const ACTOR = "agenttoolworks~ad-library-scraper";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, providerConfigured: Boolean(APIFY_TOKEN) });
});

app.post("/api/search", async (req, res) => {
  if (!APIFY_TOKEN) return res.status(503).json({ error: "Falta configurar a chave segura do provedor no servidor." });
  const query = String(req.body.query || "").trim().slice(0, 100);
  const country = String(req.body.country || "BR").toUpperCase();
  const maxResults = Math.min(1000, Math.max(1, Number(req.body.maxResults) || 250));
  if (!query) return res.status(400).json({ error: "Digite uma palavra-chave." });
  if (!/^[A-Z]{2}$/.test(country)) return res.status(400).json({ error: "País inválido." });

  try {
    const start = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${encodeURIComponent(APIFY_TOKEN)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query,
        countries: [country],
        platforms: ["meta"],
        maxResultsPerPlatform: maxResults,
        activeOnly: true,
        strictMatch: false,
        includeDetails: false
      })
    });
    const started = await start.json();
    if (!start.ok || !started.data?.id) {
      return res.status(502).json({ error: started.error?.message || started.message || "O provedor não conseguiu iniciar a pesquisa." });
    }

    const runId = started.data.id;
    let run = started.data;
    const deadline = Date.now() + 240000;
    while (run.status === "READY" || run.status === "RUNNING") {
      if (Date.now() > deadline) return res.status(504).json({ error: "A pesquisa demorou demais. Tente reduzir o limite de resultados." });
      await sleep(2500);
      const poll = await fetch(`https://api.apify.com/v2/actor-runs/${runId}?token=${encodeURIComponent(APIFY_TOKEN)}`);
      const body = await poll.json();
      if (!poll.ok) return res.status(502).json({ error: "Não foi possível consultar o andamento da pesquisa." });
      run = body.data;
    }
    if (run.status !== "SUCCEEDED") {
      return res.status(502).json({ error: `A coleta terminou com status ${run.status || "desconhecido"}.` });
    }

    const dataUrl = `https://api.apify.com/v2/datasets/${run.defaultDatasetId}/items?token=${encodeURIComponent(APIFY_TOKEN)}&clean=true&format=json&limit=${maxResults}`;
    const dataResponse = await fetch(dataUrl);
    const items = await dataResponse.json();
    if (!dataResponse.ok || !Array.isArray(items)) return res.status(502).json({ error: "O provedor não entregou uma lista válida de anúncios." });
    const ads = items.filter((item) => item.rowType === "ad" && item.platform === "meta");
    res.json({ ads, count: ads.length, requested: maxResults, status: "complete", source: "Meta Ad Library via Apify" });
  } catch (error) {
    res.status(500).json({ error: "Falha ao consultar o provedor. Tente novamente.", detail: process.env.NODE_ENV === "development" ? error.message : undefined });
  }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`Miner Ads listening on ${PORT}`));
