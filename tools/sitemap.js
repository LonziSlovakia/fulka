// Mapa stránok pre vyhľadávače → sitemap.xml (Google ju číta podľa robots.txt a Search Console).
// Sezóny sa berú z databázy (verejné čítanie, kľúč z config.js): predvolená sezóna = hlavná adresa, ostatné ?sezona=<id>
// – rovnako ako kanonická adresa v render.js (seasonUrl + seo). Spúšťa ho GitHub Action kalendar.yml (zmena = commit),
// ručne: node tools/sitemap.js sitemap.xml
const fs = require("fs");
const path = require("path");

const SITE = "https://ful.upcba.sk/";
const PAGES = ["hra/", "api/"];

// sezóny (zoradené od najnovšej) → adresy: predvolená = prebiehajúca, inak najnovšia (bez parametra)
function urls(seasons) {
  const main = seasons.find((s) => s.state === "live") || seasons[0];
  return [SITE]
    .concat(seasons.filter((s) => s !== main).map((s) => `${SITE}?sezona=${encodeURIComponent(s.id)}`))
    .concat(PAGES.map((p) => SITE + p));
}
// adresy → XML (& v adrese ako &amp;)
const xml = (list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list.map((u) => `  <url><loc>${u.replace(/&/g, "&amp;")}</loc></url>`).join("\n")}
</urlset>
`;

// config.js je kód pre prehliadač (window.CONFIG = {…}) → vytiahnuť url a kľúč
function config(file) {
  const src = fs.readFileSync(file, "utf8");
  const get = (k) => (new RegExp(`${k}:\\s*"([^"]+)"`).exec(src) || [])[1];
  return { url: get("url"), key: get("key") };
}

async function main(out) {
  const cfg = config(path.join(__dirname, "..", "config.js"));
  const res = await fetch(`${cfg.url}/rest/v1/fulka_seasons?select=id,state,sort&order=sort.desc`, { headers: { apikey: cfg.key } });
  if (!res.ok) throw new Error(`databáza odpovedala HTTP ${res.status}`);
  const seasons = await res.json();
  if (!seasons.length) throw new Error("žiadna sezóna – sitemap nechávam tak");
  fs.writeFileSync(out, xml(urls(seasons)));
  console.log(`${out}: ${urls(seasons).length} adries`);
}

if (require.main === module) main(process.argv[2] || "sitemap.xml").catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { urls, xml };
