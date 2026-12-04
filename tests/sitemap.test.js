const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../tools/sitemap.js");

test("sitemap: prebiehajúca sezóna je hlavná adresa, ostatné s ?sezona=", () => {
  const u = S.urls([{ id: "l27", state: "soon" }, { id: "z27", state: "live" }, { id: "z26", state: "done" }]);
  assert.deepEqual(u, ["https://ful.upcba.sk/", "https://ful.upcba.sk/?sezona=l27", "https://ful.upcba.sk/?sezona=z26", "https://ful.upcba.sk/hra/", "https://ful.upcba.sk/api/"]);
});
test("sitemap: bez prebiehajúcej je hlavná najnovšia; & sa v XML escapuje", () => {
  assert.equal(S.urls([{ id: "l27", state: "soon" }, { id: "z26", state: "done" }])[1], "https://ful.upcba.sk/?sezona=z26");
  assert.match(S.xml(["https://x/?a=1&b=2"]), /<loc>https:\/\/x\/\?a=1&amp;b=2<\/loc>/);
});
