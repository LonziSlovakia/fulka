/* Verejné API FULky (stránka /api/): popis tabuliek a stĺpcov na jednom mieste – číta ho stránka (api.js) aj generátor tools/openapi.js.
   Stĺpce sa na stránke berú naživo z dát (aj nové stĺpce sa ukážu samé); popis je iba pri tých, ktoré poznáme.
   Čisté funkcie (testované v tests/api.test.js): typ stĺpca z hodnôt, zoznam stĺpcov, príklad curl, OpenAPI. */
(() => {
  "use strict";
  const SITE = "https://ful.upcba.sk/";
  const TS = "čas vytvorenia / poslednej zmeny (UTC)";
  const TABLES = [
    { name: "fulka_seasons", title: "Sezóny", desc: "Sezóny ligy od najnovšej. Naraz prebieha najviac jedna (state = live).",
      example: "select=id,name,state,start_date&order=sort.desc",
      cols: { id: "skratka sezóny, napr. z26", name: "celý názov", short: "krátky názov", state: "stav: soon = pripravujeme, live = prebieha, done = skončená",
        seed_mode: "semifinále: auto = podľa tabuľky, manual = ručne", sort: "poradie (väčšie = novšia sezóna)",
        signup_date: "začiatok prihlasovania", draft_date: "draft tímov", start_date: "prvý zápas", created_at: TS, updated_at: TS } },
    { name: "fulka_teams", title: "Tímy", desc: "Všetky tímy aj s farbami a logami (aj tie, ktoré ešte nehrali). Cesta loga je od " + SITE + ".",
      example: "select=id,venue,name,color,logo&order=name",
      cols: { id: "skratka tímu, napr. gia", name: "názov, napr. Giants", venue: "miesto (prvá časť názvu), napr. Veľká sála", abbr: "trojpísmenová skratka",
        color: "hlavná farba", color_dark: "tmavší odtieň", ink: "farba textu na hlavnej farbe", logo: "logo (cesta od " + SITE + " alebo URL)",
        logo_anim: "animované logo WebP (cesta od " + SITE + ")", created_at: TS, updated_at: TS } },
    { name: "fulka_season_teams", title: "Tímy v sezóne", desc: "Ktoré tímy hrajú v ktorej sezóne.",
      example: "select=season_id,team_id&season_id=eq.z26",
      cols: { season_id: "sezóna (fulka_seasons.id)", team_id: "tím (fulka_teams.id)" } },
    { name: "fulka_players", title: "Hráči", desc: "Všetci hráči. Fotka je cesta v úložisku – celá adresa v časti Fotky a logá.",
      example: "select=id,name,photo_face&order=name",
      cols: { id: "id hráča, napr. p-stefanak-jakub", name: "meno", photo: "celá postava, priehľadné pozadie (cesta v úložisku, prázdne = bez fotky)",
        photo_head: "výrez hlavy a pliec", photo_face: "malý štvorec (avatar)", created_at: TS, updated_at: TS } },
    { name: "fulka_roster", title: "Súpisky", desc: "Hráč v sezóne patrí do jedného tímu; každý tím má najviac jedného kapitána.",
      example: "select=team_id,number,captain,player:fulka_players(name)&season_id=eq.z26&order=team_id",
      cols: { season_id: "sezóna", player_id: "hráč (fulka_players.id)", team_id: "tím", captain: "kapitán", number: "číslo dresu" } },
    { name: "fulka_matches", title: "Zápasy", desc: "Rozpis a stav zápasov. Výsledok sa ráta z gólov (fulka_goals). Časy sú v UTC.",
      example: "select=id,starts_at,status,home:fulka_teams!home_id(name),away:fulka_teams!away_id(name)&season_id=eq.z26&order=starts_at",
      cols: { id: "id zápasu, napr. z26-01, z26-sf1", season_id: "sezóna", stage: "fáza: R = základná časť, SF1/SF2 = semifinále, B3 = o 3. miesto, F = finále",
        round: "kolo (základná časť)", home_id: "domáci tím (prázdne = playoff, tímy ešte nie sú isté)", away_id: "hostia",
        window_from: "týždeň, keď sa má hrať – od", window_to: "týždeň – do", starts_at: "presný termín (prázdne = termín sa hľadá)",
        orig_starts_at: "pôvodný termín pri presune", moved: "presunutý zápas", status: "plan = neodohraný, done = odohraný", note: "poznámka",
        created_at: TS, updated_at: TS } },
    { name: "fulka_goals", title: "Góly", desc: "Góly zápasov v poradí. Skóre = počet gólov strany h (domáci) a a (hostia).",
      example: "select=match_id,seq,side,scorer:fulka_players!scorer_id(name)&match_id=eq.z26-01&order=seq",
      cols: { id: "id gólu", match_id: "zápas (fulka_matches.id)", seq: "poradie gólu v zápase", side: "h = domáci, a = hostia",
        scorer_id: "strelec (prázdne = neznámy)", assist_id: "asistencia (prázdne = bez)", created_at: TS, updated_at: TS } },
    { name: "fulka_settings", title: "Nastavenia", desc: "Nastavenia webu (bodovanie, poradie kritérií v tabuľke…) ako jeden JSON.",
      example: "select=data",
      cols: { id: "vždy 1", data: "nastavenia (JSON objekt)", updated_at: TS } },
  ];

  // typ stĺpca podľa hodnôt zo všetkých riadkov → { type, format, nullable } (OpenAPI)
  function typeOf(values) {
    const seen = values.filter((v) => v !== null && v !== undefined);
    const nullable = seen.length < values.length;
    const v = seen[0];
    if (v === undefined) return { type: "string", nullable: true };
    if (typeof v === "boolean") return { type: "boolean", nullable };
    if (typeof v === "number") return { type: seen.every(Number.isInteger) ? "integer" : "number", nullable };
    if (typeof v === "object") return { type: Array.isArray(v) ? "array" : "object", nullable };
    if (seen.every((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))) return { type: "string", format: "date", nullable };
    if (seen.every((x) => /^\d{4}-\d{2}-\d{2}T/.test(x))) return { type: "string", format: "date-time", nullable };
    return { type: "string", nullable };
  }
  // stĺpce tabuľky: najprv tie z dát (v poradí z databázy), potom známe, ktoré v dátach nie sú (prázdna tabuľka)
  function columns(table, rows) {
    const names = [];
    rows.forEach((r) => Object.keys(r).forEach((k) => { if (!names.includes(k)) names.push(k); }));
    Object.keys(table.cols).forEach((k) => { if (!names.includes(k)) names.push(k); });
    return names.map((name) => Object.assign({ name, desc: table.cols[name] || "" }, typeOf(rows.map((r) => r[name]))));
  }
  const typeName = (c) => (c.format || c.type) + (c.nullable ? " | null" : "");
  // príkaz curl pre jednu požiadavku (dotaz v úvodzovkách, aby ho shell nerozdelil na &)
  const curl = (cfg, table, query) => `curl -H "apikey: ${cfg.key}" "${cfg.url}/rest/v1/${table}${query ? `?${query}` : ""}"`;

  // OpenAPI 3.0 popis: cesta pre každú tabuľku (GET s filtrami podľa stĺpcov) + schéma riadku; samples = { tabuľka: riadky }
  function openApi(cfg, samples) {
    const paths = {};
    const schemas = {};
    const common = [
      { name: "select", in: "query", description: "stĺpce oddelené čiarkou, napr. id,name; vnorené tabuľky cez cudzí kľúč, napr. home:fulka_teams!home_id(name)", schema: { type: "string" } },
      { name: "order", in: "query", description: "zoradenie, napr. name alebo starts_at.desc", schema: { type: "string" } },
      { name: "limit", in: "query", description: "najviac riadkov", schema: { type: "integer" } },
      { name: "offset", in: "query", description: "preskočiť riadkov", schema: { type: "integer" } },
    ];
    TABLES.forEach((t) => {
      const cols = columns(t, samples[t.name] || []);
      schemas[t.name] = { type: "object", description: t.desc, properties: Object.fromEntries(cols.map((c) => [c.name,
        Object.assign({ type: c.type }, c.format ? { format: c.format } : {}, c.nullable ? { nullable: true } : {}, c.desc ? { description: c.desc } : {})])) };
      paths[`/${t.name}`] = { get: {
        tags: [t.title], summary: t.title, description: `${t.desc}\n\nPríklad: ?${t.example}`,
        parameters: common.concat(cols.map((c) => ({ name: c.name, in: "query", description: `filter, napr. eq.hodnota, neq., gt., lt., in.(a,b), is.null${c.desc ? ` – ${c.desc}` : ""}`, schema: { type: "string" } }))),
        responses: { 200: { description: "riadky tabuľky", content: { "application/json": { schema: { type: "array", items: { $ref: `#/components/schemas/${t.name}` } } } } } },
      } };
    });
    return {
      openapi: "3.0.3",
      info: { title: "FULka – verejné dáta", version: "1",
        description: `Iba čítanie: sezóny, tímy, hráči, súpisky, zápasy a góly florbalovej ligy FULka. Návod a skúšanie: ${SITE}api/\n\nKľúč (verejný) do hlavičky apikey: ${cfg.key}\n\nŠtruktúra sa môže zmeniť – aktuálne stĺpce sú vždy na ${SITE}api/.` },
      servers: [{ url: `${cfg.url}/rest/v1` }],
      security: [{ apikey: [] }],
      paths,
      components: { schemas, securitySchemes: { apikey: { type: "apiKey", in: "header", name: "apikey" } } },
    };
  }

  const Api = { SITE, TABLES, typeOf, columns, typeName, curl, openApi };
  if (typeof module !== "undefined" && module.exports) module.exports = Api;
  else window.Api = Api;
})();
