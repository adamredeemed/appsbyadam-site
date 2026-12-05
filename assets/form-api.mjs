// Shared transport for the Apps by Adam tap-through forms.
const API = "https://keyword-dms-08203886.base44.app/api/";

export function countFormStep(list, event, variant) {
  const body = JSON.stringify({ list, event, variant });
  try {
    if (navigator.sendBeacon?.(API + "form-event", new Blob([body], { type: "text/plain" }))) return;
  } catch {}
  fetch(API + "form-event", { method: "POST", body, keepalive: true, mode: "no-cors" }).catch(() => {});
}

export async function saveForm(data) {
  const response = await fetch(API + "signup", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error(result.error || "failed");
}
