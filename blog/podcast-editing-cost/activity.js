export function estimateEditingCost({episodes, minutes, hours, rate, clips}) {
  const monthlyHours = episodes * hours;
  const yearlyHours = monthlyHours * 12;
  return {
    monthlyHours,
    yearlyHours,
    yearlyCost: yearlyHours * rate,
    monthlyClips: episodes * clips,
    editingPace: minutes > 0 ? hours * 60 / minutes : null,
  };
}

const form = globalThis.document?.getElementById("pec-form");
if (form) {
  const fields = Array.from(form.elements);
  const outputs = document.querySelectorAll("[data-result]");
  const error = document.getElementById("pec-error");
  const number = new Intl.NumberFormat("en-US", {maximumFractionDigits: 2});
  const currency = new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 2,
  });

  function update() {
    const valid = fields.every(field => field.validity.valid);
    error.hidden = valid;
    const result = valid ? estimateEditingCost(
      Object.fromEntries(fields.map(field => [field.name, field.valueAsNumber])),
    ) : {};
    for (const output of outputs) {
      const key = output.dataset.result;
      const value = result[key];
      if (key === "editingPace") {
        output.textContent = value == null ? "" : `About ${number.format(value)} minutes spent editing per recorded minute.`;
      } else {
        output.textContent = value == null ? "—" : (key === "yearlyCost" ? currency : number).format(value);
      }
    }
  }

  form.addEventListener("submit", event => event.preventDefault());
  form.addEventListener("input", update);
  update();
}
