// Vyrobí api/openapi.json (OpenAPI 3 popis verejných tabuliek) z aktuálnych dát v Supabase – iba číta, verejným kľúčom z config.js.
// Spustiť po zmene tabuliek (nový stĺpec, nová tabuľka v api/tables.js): node tools/openapi.js   (overenie: git diff api/openapi.json)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const Api = require("../api/tables.js");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "api/openapi.json");
const SAMPLE = 50; // z koľkých riadkov sa zisťujú typy stĺpcov (rovnako ako na stránke)

// config.js je pre prehliadač (window.CONFIG) → spustí sa v malom pieskovisku
function readConfig(file) {
  const box = { window: {} };
  vm.runInNewContext(fs.readFileSync(file, "utf8"), box);
  return box.window.CONFIG;
}
async function sample(cfg, table) {
  const res = await fetch(`${cfg.url}/rest/v1/${table}?select=*&limit=${SAMPLE}`, { headers: { apikey: cfg.key } });
  if (!res.ok) throw new Error(`${table}: HTTP ${res.status}`);
  return res.json();
}
async function main() {
  const cfg = readConfig(path.join(ROOT, "config.js"));
  const rows = await Promise.all(Api.TABLES.map((t) => sample(cfg, t.name)));
  const spec = Api.openApi(cfg, Object.fromEntries(Api.TABLES.map((t, i) => [t.name, rows[i]])));
  fs.writeFileSync(OUT, `${JSON.stringify(spec, null, 2)}\n`);
  console.log(`api/openapi.json: ${Object.keys(spec.paths).length} tabuliek, ${Object.values(spec.components.schemas).reduce((n, s) => n + Object.keys(s.properties).length, 0)} stĺpcov`);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
