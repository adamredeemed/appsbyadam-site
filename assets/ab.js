/* Page A/B tests (Adam, 2026-11-18; the list and the rules live in the HQ repo, plans/tests/tests.json).
   The build puts the tests that are switched on into <script type="application/json" id="ab-cfg">:
     {"app-cta": {"b": {"text": "Try it free for a month"}}, "app-hero-pic": {"b": {"src": "/assets/x.gif"}}}
   Page markup: version A is what the HTML already shows, on an element with data-ab="<test id>"; a click on any
   element with data-ab-goal="<test id>" is that test's goal. Each visitor keeps one version (sticky, like the forms).
   An off test is simply left out of ab-cfg, so everyone sees A and nothing is counted.
   Counts only (visit, goal per version) go to Keyword DMs /api/form-event as list "ab-<test id>". */
(function () {
  var el = document.getElementById("ab-cfg"); if (!el) return;
  var cfg = {}; try { cfg = JSON.parse(el.textContent) || {}; } catch (e) { return; }
  var API = "https://keyword-dms-08203886.base44.app/api/form-event", store = null, d = document;
  try { store = window.localStorage; } catch (e) {}
  function ping(id, v, ev) {
    var body = JSON.stringify({ list: "ab-" + id, event: ev, variant: v });
    try { if (navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: "text/plain" }))) return; } catch (e) {}
    try { fetch(API, { method: "POST", body: body, keepalive: true, mode: "no-cors" }); } catch (e) {}
  }
  Object.keys(cfg).forEach(function (id) {
    var els = d.querySelectorAll('[data-ab="' + id + '"]'); if (!els.length) return;  // test not on this page
    var key = "aba_ab_" + id, v = null;
    try { v = store && store.getItem(key); } catch (e) {}
    if (v !== "a" && v !== "b") { v = Math.random() < 0.5 ? "a" : "b"; try { store && store.setItem(key, v); } catch (e) {} }
    var b = cfg[id].b || {};
    if (v === "b") [].forEach.call(els, function (e) {
      if (b.text != null) e.textContent = b.text;
      if (b.src != null) e.setAttribute("src", b.src);
      if (b.href != null) e.setAttribute("href", b.href);
    });
    ping(id, v, "visit");
    var done = false;
    [].forEach.call(d.querySelectorAll('[data-ab-goal="' + id + '"]'), function (g) {
      g.addEventListener("click", function () { if (!done) { done = true; ping(id, v, "goal"); } });
    });
  });
})();
