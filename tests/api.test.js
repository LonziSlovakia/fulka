const test = require("node:test");
const assert = require("node:assert/strict");
const A = require("../api/tables.js");

const CFG = { url: "https://x.supabase.co", key: "sb_publishable_test" };

test("typeOf: typy z hodnôt", () => {
  assert.deepEqual(A.typeOf(["a", "b"]), { type: "string", nullable: false });
  assert.deepEqual(A.typeOf([1, null]), { type: "integer", nullable: true });
  assert.deepEqual(A.typeOf([1, 2.5]), { type: "number", nullable: false });
  assert.deepEqual(A.typeOf([true]), { type: "boolean", nullable: false });
  assert.deepEqual(A.typeOf([{ a: 1 }]), { type: "object", nullable: false });
  assert.deepEqual(A.typeOf(["2026-10-06", null]), { type: "string", format: "date", nullable: true });
  assert.deepEqual(A.typeOf(["2026-10-06T19:15:00+00:00"]), { type: "string", format: "date-time", nullable: false });
  assert.deepEqual(A.typeOf([null, null]), { type: "string", nullable: true });
  assert.deepEqual(A.typeOf([]), { type: "string", nullable: true }); // prázdna tabuľka
});

test("columns: poradie z dát, nové stĺpce aj známe bez dát", () => {
  const t = { cols: { id: "id", name: "meno", old: "chýba v dátach" } };
  const cols = A.columns(t, [{ id: "a", name: "A", extra: 1 }, { id: "b", name: null }]);
  assert.deepEqual(cols.map((c) => c.name), ["id", "name", "extra", "old"]);
  assert.equal(cols[1].nullable, true);
  assert.equal(cols[2].desc, ""); // nový stĺpec bez popisu
  assert.equal(A.typeName(cols[1]), "string | null");
});

test("curl: dotaz v úvodzovkách s kľúčom", () => {
  assert.equal(A.curl(CFG, "fulka_teams", "select=id&order=name"), 'curl -H "apikey: sb_publishable_test" "https://x.supabase.co/rest/v1/fulka_teams?select=id&order=name"');
  assert.equal(A.curl(CFG, "fulka_teams", ""), 'curl -H "apikey: sb_publishable_test" "https://x.supabase.co/rest/v1/fulka_teams"');
});

test("openApi: cesta a schéma pre každú tabuľku, kľúč v hlavičke", () => {
  const spec = A.openApi(CFG, { fulka_teams: [{ id: "gia", name: "Giants", created_at: "2026-10-17T23:46:02+00:00" }] });
  assert.equal(spec.openapi, "3.0.3");
  assert.equal(spec.servers[0].url, "https://x.supabase.co/rest/v1");
  assert.deepEqual(Object.keys(spec.paths), A.TABLES.map((t) => `/${t.name}`));
  assert.deepEqual(spec.components.securitySchemes.apikey, { type: "apiKey", in: "header", name: "apikey" });
  const teams = spec.components.schemas.fulka_teams.properties;
  assert.equal(teams.created_at.format, "date-time");
  assert.equal(teams.name.description, "názov, napr. Giants");
  assert.ok(teams.logo_anim); // známy stĺpec, aj keď nie je v ukážke
  const params = spec.paths["/fulka_teams"].get.parameters.map((p) => p.name);
  assert.ok(["select", "order", "limit", "offset", "id", "name"].every((p) => params.includes(p)));
});
