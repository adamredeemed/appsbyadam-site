/* Product pages: count the visit and the Buy tap (counts only, nothing about the person), and carry where the visitor
   came from (utm tags kept by signup.js) through Payhip's checkout, so the sale in Steward shows which post sold it. */
import { countFormStep } from "./form-api.mjs";

export function buyLink(href, saved) {
  const url = new URL(href);
  const tags = { utm_source: "appsbyadam", ...saved };
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
    const value = String(tags[key] || "").replace(/[<>]/g, "").slice(0, 200);
    if (value) url.searchParams.set(`metadata[${key}]`, value);
  }
  return url.href;
}

const buy = globalThis.document?.querySelector("a[data-buy]");
if (buy) {
  const list = "product-" + document.body.dataset.product;
  countFormStep(list, "visit", "base");
  buy.addEventListener("click", () => {
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem("aba_attribution") || "{}"); } catch {}
    buy.href = buyLink(buy.href, saved);
    countFormStep(list, "provider-click", "base");
  });
}

// The bottom bar steps aside once the price box is on screen, so it never covers the real Buy button.
const price = globalThis.document?.querySelector("#price");
if (price) new IntersectionObserver(([seen]) =>
  document.querySelector(".sticky").classList.toggle("off", seen.isIntersecting)).observe(price);
