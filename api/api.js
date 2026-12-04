/* Stránka /api/: návod na čítanie verejných dát FULky a skúšanie požiadaviek naživo (popis tabuliek je v tables.js). */
(() => {
  "use strict";
  const CFG = window.CONFIG;
  const A = window.Api;
  const app = document.getElementById("app");
  const REST = `${CFG.url}/rest/v1/`;
  const FILES = `${CFG.url}/storage/v1/object/public/${CFG.bucket}/`;
  const ZIG = '<svg aria-hidden="true" width="132" height="18" viewBox="0 0 132 18"><polyline points="0,15 11,3 22,15 33,3 44,15 55,3 66,15 77,3 88,15 99,3 110,15 121,3 132,15" fill="none" stroke="#FFFFFF" stroke-width="3"></polyline></svg>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const SAMPLE = 50; // z koľkých riadkov sa zisťujú stĺpce a ich typy

  // GET na REST API Supabase → { ok, status, ms, body }
  async function get(table, query) {
    const t0 = performance.now();
    try {
      const res = await fetch(`${REST}${table}${query ? `?${query}` : ""}`, { headers: { apikey: CFG.key }, cache: "no-store" });
      const body = await res.json().catch(() => null);
      return { ok: res.ok, status: res.status, ms: Math.round(performance.now() - t0), body };
    } catch (e) {
      return { ok: false, status: 0, ms: Math.round(performance.now() - t0), body: { message: "Bez spojenia s databázou." } };
    }
  }

  /* ---------- Časti stránky ---------- */
  const code = (s) => `<pre class="api-code"><code>${esc(s)}</code></pre>`;
  const copyBtn = (text) => `<button type="button" class="api-copy" data-copy="${esc(text)}">Kopírovať</button>`;
  const head = (id, title, hint) => `<div class="sec-head"><h2 id="${id}">${title}</h2>${ZIG}${hint ? `<span class="sec-hint">${hint}</span>` : ""}</div>`;

  function header() {
    return `<header class="top"><div class="wrap top-in">
      <a class="brand" href="../"><img src="../assets/logos/ful-mark-160.webp" alt="" width="52" height="52">
        <span class="brand-name"><b>FULka</b><small>API · verejné dáta ligy</small></span></a>
      <nav class="nav" aria-label="API"><a href="#zaciname">Začíname</a><a href="#filtre">Filtre</a><a href="#tabulky">Tabuľky</a><a href="#openapi">OpenAPI</a></nav></div></header>`;
  }
  function intro() {
    return `<section class="sec api-intro"><div class="wrap">
      <span class="kicker sm">Pre vývojárov</span>
      <h1>Dáta FULky</h1>
      <p class="api-lead">Sezóny, tímy, hráči, súpisky, zápasy a góly florbalovej ligy FULka si môžeš čítať cez REST API – zadarmo a bez registrácie.
        Iba čítanie, rovnaké dáta, aké sú na webe. Každú požiadavku si nižšie vyskúšaš priamo na stránke.</p>
      <ul class="api-notes">
        <li>Stĺpce tabuliek na tejto stránke sa čítajú naživo z databázy, takže sú vždy aktuálne – aj keď sa štruktúra časom zmení.</li>
        <li>Prosíme šetrne: dáta sa menia zriedka (po zápasoch), stačí ich načítať raz za pár minút, nie pri každom kliknutí.</li>
      </ul></div></section>`;
  }
  function start() {
    const ex = A.TABLES.find((t) => t.name === "fulka_matches");
    const js = `const res = await fetch("${REST}fulka_teams?select=id,name,color", {\n  headers: { apikey: "${CFG.key}" },\n});\nconst teams = await res.json(); // [{ id: "gia", name: "Giants", color: "#…" }, …]`;
    return `<section class="sec"><div class="wrap">${head("zaciname", "Začíname")}
      <div class="api-grid">
        <div class="api-box"><h3>Adresa</h3>${code(REST + "<tabuľka>?<dotaz>")}</div>
        <div class="api-box"><h3>Kľúč do hlavičky <code>apikey</code></h3>${code(CFG.key)}${copyBtn(CFG.key)}
          <p>Kľúč je verejný (rovnaký používa web), smie iba čítať.</p></div>
      </div>
      <h3 class="api-h3">Príklad: curl</h3>${code(A.curl(CFG, ex.name, ex.example))}${copyBtn(A.curl(CFG, ex.name, ex.example))}
      <h3 class="api-h3">Príklad: JavaScript (z ľubovoľného webu, CORS je povolený)</h3>${code(js)}${copyBtn(js)}
      <h3 class="api-h3" id="fotky">Fotky a logá</h3>
      <ul class="api-notes">
        <li>Fotky hráčov (<code>photo</code>, <code>photo_head</code>, <code>photo_face</code>) sú cesty v úložisku: celá adresa = <code>${esc(FILES)}</code> + cesta.</li>
        <li>Logá tímov (<code>logo</code>, <code>logo_anim</code>) sú cesty na webe: celá adresa = <code>${esc(A.SITE)}</code> + cesta (ak to nie je celá URL).</li>
      </ul></div></section>`;
  }
  function filters() {
    const rows = [
      ["select=id,name", "iba tieto stĺpce"], ["name=eq.Giants", "rovná sa"], ["status=neq.done", "nerovná sa"],
      ["starts_at=gt.2026-11-01", "väčšie (gte. = väčšie alebo rovné), lt. / lte. = menšie"], ["team_id=in.(gia,bre)", "jedna z hodnôt"],
      ["starts_at=is.null", "prázdne (is.not.null = vyplnené)"], ["name=ilike.*ak*", "obsahuje text (bez ohľadu na veľké písmená)"],
      ["order=starts_at.desc", "zoradenie (.asc / .desc, viac stĺpcov čiarkou)"], ["limit=10&offset=20", "stránkovanie"],
      ["select=id,home:fulka_teams!home_id(name)", "vnorená tabuľka cez cudzí kľúč (napr. meno domáceho tímu)"],
    ];
    return `<section class="sec"><div class="wrap">${head("filtre", "Filtre", 'API je <a href="https://postgrest.org/en/stable/references/api/tables_views.html" target="_blank" rel="noopener">PostgREST</a> – tu sú najčastejšie')}
      <div class="api-table-wrap"><table class="api-table"><thead><tr><th>Dotaz</th><th>Čo robí</th></tr></thead>
      <tbody>${rows.map(([q, d]) => `<tr><td><code>${esc(q)}</code></td><td>${esc(d)}</td></tr>`).join("")}</tbody></table></div>
      <p class="api-small">Viac podmienok spojíš znakom <code>&amp;</code> (všetky musia platiť). Čas je v UTC (Bratislava = UTC + 1 h, v lete + 2 h).</p></div></section>`;
  }
  function tableCard(t) {
    return `<article class="api-card" data-table="${esc(t.name)}">
      <div class="api-card-head"><h3>${esc(t.title)}</h3><code>${esc(t.name)}</code></div>
      <p>${esc(t.desc)}</p>
      <div class="api-cols"><p class="api-small">Načítavam stĺpce…</p></div>
      <form class="api-try" data-try="${esc(t.name)}">
        <label><span>${esc(REST + t.name)}?</span><input name="q" value="${esc(t.example)}" spellcheck="false" autocomplete="off"></label>
        <button type="submit" class="btn-white">Vyskúšať</button>
      </form>
      <div class="api-out" hidden></div></article>`;
  }
  function tables() {
    return `<section class="sec"><div class="wrap">${head("tabulky", "Tabuľky", `${A.TABLES.length} verejných tabuliek`)}
      <div class="api-cards">${A.TABLES.map(tableCard).join("")}</div></div></section>`;
  }
  function openapi() {
    const url = `${A.SITE}api/openapi.json`;
    return `<section class="sec"><div class="wrap">${head("openapi", "OpenAPI")}
      <p class="api-lead">Popis API v štandarde OpenAPI 3 pre nástroje (Postman, Insomnia, generátory klientov):</p>
      <p class="api-links"><a class="btn-white" href="openapi.json">openapi.json</a>
        <a class="api-link" href="https://editor.swagger.io/?url=${encodeURIComponent(url)}" target="_blank" rel="noopener">Otvoriť v Swagger Editore →</a></p>
      <p class="api-small">Súbor sa robí z aktuálnych dát pri zmene databázy; najčerstvejšie stĺpce sú vždy vyššie na tejto stránke.</p></div></section>`;
  }
  function footer() {
    return `<footer class="foot"><div class="wrap foot-in"><img src="../assets/logos/ful-mark-160.webp" alt="" width="36" height="36" loading="lazy">
      <span class="t">FULka · API · iba čítanie verejných dát</span><a class="admin" href="../">Späť na web</a></div></footer>`;
  }

  /* ---------- Naživo: stĺpce a skúšanie ---------- */
  function colsHtml(cols) {
    return `<div class="api-table-wrap"><table class="api-table"><thead><tr><th>Stĺpec</th><th>Typ</th><th>Popis</th></tr></thead><tbody>${cols.map((c) =>
      `<tr><td><code>${esc(c.name)}</code></td><td class="api-type">${esc(A.typeName(c))}</td><td>${esc(c.desc || "–")}</td></tr>`).join("")}</tbody></table></div>`;
  }
  async function loadCols(card) {
    const t = A.TABLES.find((x) => x.name === card.dataset.table);
    const r = await get(t.name, `select=*&limit=${SAMPLE}`);
    card.querySelector(".api-cols").innerHTML = colsHtml(A.columns(t, r.ok && Array.isArray(r.body) ? r.body : []));
  }
  async function tryIt(form) {
    const out = form.nextElementSibling;
    const q = form.q.value.trim().replace(/^\?/, "");
    out.hidden = false;
    out.innerHTML = '<p class="api-small">Načítavam…</p>';
    const r = await get(form.dataset.try, q);
    const n = Array.isArray(r.body) ? `${r.body.length} ${r.body.length === 1 ? "riadok" : r.body.length < 5 && r.body.length ? "riadky" : "riadkov"} · ` : "";
    out.innerHTML = `<p class="api-status ${r.ok ? "ok" : "err"}">${r.status || "chyba"} · ${n}${r.ms} ms ${copyBtn(A.curl(CFG, form.dataset.try, q))}</p>
      ${code(JSON.stringify(r.body, null, 2))}`;
  }
  function copy(btn) {
    const done = () => { btn.textContent = "Skopírované"; setTimeout(() => { btn.textContent = "Kopírovať"; }, 1500); };
    if (navigator.clipboard) navigator.clipboard.writeText(btn.dataset.copy).then(done, () => {});
  }

  app.innerHTML = header() + `<main>${intro()}${start()}${filters()}${tables()}${openapi()}</main>` + footer();
  app.querySelectorAll(".api-card").forEach(loadCols);
  app.addEventListener("submit", (e) => { const f = e.target.closest("[data-try]"); if (f) { e.preventDefault(); tryIt(f); } });
  app.addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (b) copy(b); });
})();
