const express = require("express");
const path = require("path");
const app = express();
app.use(express.json({ limit: "1mb" }));
app.disable("etag");
app.use(express.static(__dirname));
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  next();
});
const PORT = process.env.PORT || 3000;
const APIFY_TOKEN = process.env.APIFY_TOKEN;
const ACTOR = "agenttoolworks~ad-library-scraper";
const jobs = new Map();
app.get("/api/health", (_req, res) => res.json({ ok: true, providerConfigured: Boolean(APIFY_TOKEN) }));
function normalizeAds(items) {
  return items.map((item) => {
    const firstShown = item.firstShown || item.firstShownAt || null;
    const lastShown = item.lastShown || item.lastShownAt || null;
    const images = Array.isArray(item.images) ? item.images : [];
    const imageFromArray = images.find((image) => typeof image === "string") ||
      images.map((image) => image && (image.originalImageUrl || image.resizedImageUrl || image.url)).find(Boolean);
    const videoUrls = Array.isArray(item.videoUrls) ? item.videoUrls : (item.videoUrl ? [item.videoUrl] : []);
    return {
      advertiserName: item.advertiserName || item.pageName || item.brandName || "Anunciante",
      title: item.title || item.headline || "",
      body: item.body || item.description || item.text || "",
      imageUrl: item.imageUrl || item.image || imageFromArray || "",
      previewUrl: item.previewUrl || item.thumbnailUrl || "",
      videoUrls,
      firstShown: typeof firstShown === "string" ? firstShown.slice(0, 10) : null,
      lastShown: typeof lastShown === "string" ? lastShown.slice(0, 10) : null,
      adLibraryUrl: item.adUrl || item.adLibraryUrl || item.url || ""
    };
  });
}
app.post("/api/search", async (req, res) => {
  if (!APIFY_TOKEN) return res.status(503).json({ error: "Falta configurar a chave segura do provedor no servidor." });
  const query = String(req.body.query || "").trim().slice(0, 100);
  const country = String(req.body.country || "BR").toUpperCase();
  const maxResults = Math.min(1000, Math.max(1, Number(req.body.maxResults) || 250));
  if (!query) return res.status(400).json({ error: "Digite uma palavra-chave." });
  if (!/^[A-Z]{2}$/.test(country)) return res.status(400).json({ error: "País inválido." });
  try {
    const start = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${encodeURIComponent(APIFY_TOKEN)}&waitForFinish=0`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ query, countries: [country], platforms: ["meta"], maxResultsPerPlatform: maxResults, activeOnly: true, strictMatch: false, includeDetails: false })
    });
    const started = await start.json();
    if (!start.ok || !started.data?.id) return res.status(502).json({ error: started.error?.message || started.message || "O provedor não conseguiu iniciar a pesquisa." });
    const id = started.data.id;
    jobs.set(id, { id, query, maxResults, status: "running", createdAt: Date.now() });
    return res.json({ jobId: id, status: "running", query });
  } catch (_error) {
    return res.status(502).json({ error: "Não foi possível iniciar a coleta. Tente novamente." });
  }
});
app.get("/api/search/:id", async (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "Pesquisa não encontrada. Inicie uma nova pesquisa." });
  if (job.status === "complete") return res.json(job.result);
  try {
    const poll = await fetch(`https://api.apify.com/v2/actor-runs/${encodeURIComponent(job.id)}?token=${encodeURIComponent(APIFY_TOKEN)}`);
    const body = await poll.json();
    if (!poll.ok || !body.data) return res.status(502).json({ error: "Não foi possível consultar o andamento da coleta." });
    const status = body.data.status;
    if (status === "READY" || status === "RUNNING") return res.json({ status: "running", query: job.query });
    if (status !== "SUCCEEDED") return res.status(502).json({ error: `A coleta terminou com status ${status || "desconhecido"}.` });
    const dataUrl = `https://api.apify.com/v2/datasets/${encodeURIComponent(body.data.defaultDatasetId)}/items?token=${encodeURIComponent(APIFY_TOKEN)}&clean=true&format=json&limit=${job.maxResults}`;
    const dataResponse = await fetch(dataUrl);
    const items = await dataResponse.json();
    if (!dataResponse.ok || !Array.isArray(items)) return res.status(502).json({ error: "O provedor não entregou uma lista válida de anúncios." });
    const ads = normalizeAds(items);
    job.result = { ads, count: ads.length, requested: job.maxResults, status: "complete", source: "Meta Ad Library via Apify" };
    job.status = "complete";
    return res.json(job.result);
  } catch (_error) {
    return res.status(502).json({ error: "Falha ao consultar o andamento da coleta. Tente novamente." });
  }
});
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.listen(PORT, () => console.log(`Miner Ads listening on ${PORT}`));
