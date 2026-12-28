import { countFormStep, saveForm } from "./form-api.mjs";
import { choices, paths, helpFor } from "./contact-flow.mjs";

const apps = JSON.parse(document.querySelector("#contact-apps").textContent);
const stage = document.querySelector("#contact-step");
const count = document.querySelector("#contact-count");
const bar = document.querySelector("#contact-progress");
const controls = document.querySelector(".contact-controls");
const back = controls.querySelector("button");
const consent = controls.querySelector("input");
const answers = {};
const measured = new Set();
let path = paths.sales;
let index = 0;
let appPage = 0;
let email = "";
let note = "";

function make(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  el.textContent = text;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function measure(event, variant = answers.reason || "base") {
  const key = event + ":" + variant;
  if (!consent.checked || measured.has(key)) return;
  measured.add(key);
  countFormStep("contact", event, variant);
}

function measureScreen() {
  if (index === 0) measure("contact-step-1", "base");
  else measure(`contact-step-${index + 1}`);
}
consent.addEventListener("change", measureScreen);

function title(text, copy) {
  stage.append(make("h1", text, { id: "contact-title", tabindex: "-1" }), make("p", copy));
}

function card(icon, text, action, { selected = false, href, newTab = false } = {}) {
  const el = make(href ? "a" : "button", "", { class: `sf-pick contact-pick${selected ? " is-selected" : ""}` });
  el.append(make("span", icon, { class: "contact-icon", "aria-hidden": "true" }),
    make("span", text), make("span", selected ? "✓" : "→", { class: "contact-arrow", "aria-hidden": "true" }));
  if (href) {
    el.href = href;
    if (newTab) {
      el.target = "_blank";
      el.rel = "noopener";
      el.setAttribute("aria-label", text + " (opens in a new tab)");
    }
  } else {
    el.type = "button";
  }
  if (action) el.addEventListener("click", action);
  return el;
}

function select(step, value) {
  if (step === "reason" && value !== answers.reason) {
    for (const key of ["app", "goal", "issue"]) delete answers[key];
    appPage = 0;
  }
  answers[step] = value;
  if (step === "reason") path = paths[value];
  next();
}

function next() {
  index++;
  render("forward");
}

function renderChoices(step) {
  const group = make("div", "", { class: "contact-options" });
  for (const [value, icon, label] of choices[step]) {
    group.append(card(icon, label, () => select(step, value), { selected: answers[step] === value }));
  }
  stage.append(group);
}

function renderApps() {
  title("Which app is it?", "Pick the app you have in mind.");
  const start = appPage * 3;
  const group = make("div", "", { class: "contact-options contact-options-list" });
  for (const [offset, app] of apps.slice(start, start + 3).entries()) {
    const value = start + offset;
    group.append(card("▦", app.name, () => select("app", value), { selected: answers.app === value }));
  }
  group.append(card("✎", "Something else / I’m not sure", () => select("app", -1), { selected: answers.app === -1 }));
  stage.append(group);
  if (apps.length > 3) {
    const pager = make("div", "", { class: "contact-pager" });
    const pages = Math.ceil(apps.length / 3);
    for (const [label, delta, disabled] of [["← Previous apps", -1, appPage === 0], ["More apps →", 1, appPage + 1 === pages]]) {
      const button = make("button", label, { type: "button", class: "contact-back" });
      button.disabled = disabled;
      button.addEventListener("click", () => {
        appPage += delta;
        render(delta > 0 ? "forward" : "back");
      });
      pager.append(button);
    }
    stage.append(pager);
  }
}

function renderHelp() {
  const help = helpFor(answers.reason, apps[answers.app], answers.issue);
  title(help.title, help.copy);
  const links = make("div", "", { class: "contact-options contact-options-list contact-links" });
  for (const [label, href] of help.links) {
    links.append(card("↗", label, () => measure("contact-help-link"), { href, newTab: true }));
  }
  const buttons = make("div", "", { class: "contact-options" });
  buttons.append(card("✓", "That fixed it", () => {
    measure("contact-resolved");
    finish(true);
  }), card("→", "Still need help", next));
  stage.append(links, buttons);
}

function renderEmail() {
  title("Where can we reply?", "We’ll use your email to get back to you about this request.");
  const form = make("form", "", { class: "contact-form", novalidate: "" });
  const address = make("input", "", { id: "contact-address", type: "email", autocomplete: "email", maxlength: "200", required: "", "aria-describedby": "contact-error" });
  const details = make("textarea", "", { id: "contact-note", rows: "3", maxlength: "500" });
  const trap = make("input", "", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", class: "sf-trap", "aria-hidden": "true" });
  const error = make("p", "", { id: "contact-error", class: "sf-err", role: "alert" });
  const send = make("button", "Send my request", { class: "sf-go", type: "submit" });
  address.value = email;
  details.value = note;
  address.addEventListener("input", () => { email = address.value; address.removeAttribute("aria-invalid"); error.textContent = ""; });
  details.addEventListener("input", () => { note = details.value; });
  form.append(make("label", "Your email", { for: address.id }), address,
    make("label", "Anything else we should know? (optional)", { for: details.id }), details, trap, error, send);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (send.disabled) return;
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(address.value.trim())) {
      error.textContent = "Enter an email like name@example.com.";
      address.setAttribute("aria-invalid", "true");
      address.focus();
      return;
    }
    send.disabled = back.disabled = true;
    send.textContent = "Sending your request…";
    error.textContent = "";
    try {
      await saveForm({
        list: "contact", answer: answers.reason, email: address.value.trim(), website: trap.value,
        contact: { app: apps[answers.app]?.inbox_name || apps[answers.app]?.name || (answers.app === -1 ? "Something else" : ""),
          goal: answers.goal || "", issue: answers.issue || "", note: details.value },
      });
      measure("contact-submitted");
      finish(false);
    } catch {
      error.textContent = "We couldn’t send your request. Please try again or use the email link below.";
    } finally {
      send.disabled = back.disabled = false;
      send.textContent = "Send my request";
    }
  });
  stage.append(form);
}

function finish(resolved) {
  stage.replaceChildren(make("span", "✓", { class: "contact-win", "aria-hidden": "true" }));
  stage.className = "contact-arrive";
  if (resolved) title("Glad that helped.", "You’re all set now. If you need a hand later, you can come back here anytime.");
  else title("Your request is in.", "Look for a reply by email. We aim to get back to you within two business days.");
  stage.append(card("↗", "Back to the apps", null, { href: "/#apps" }));
  count.textContent = "Complete";
  bar.value = bar.max;
  controls.hidden = true;
  focusTitle();
}

function focusTitle() {
  const heading = stage.querySelector("h1");
  heading.focus({ preventScroll: true });
  if (heading.getBoundingClientRect().top < 80) heading.scrollIntoView({ block: "start", behavior: "instant" });
}

function render(direction) {
  const step = path[index];
  count.textContent = `Step ${index + 1} of ${path.length}`;
  bar.max = path.length;
  bar.value = index + 1;
  count.hidden = bar.hidden = controls.hidden = false;
  back.hidden = index === 0;
  stage.replaceChildren();
  stage.className = "";
  if (step === "app") renderApps();
  else if (step === "help") renderHelp();
  else if (step === "email") renderEmail();
  else {
    const copy = {
      reason: ["What can we help with?", "Pick what brought you here. We’ll take it one step at a time."],
      goal: ["What would you like to know?", "We’ll use this to point you in the right direction."],
      issue: ["What’s happening?", "Pick the closest match and we’ll try a quick fix first."],
    };
    title(...copy[step]);
    renderChoices(step);
  }
  if (direction) {
    stage.classList.add("contact-arrive", direction);
    focusTitle();
  }
  measureScreen();
}

back.addEventListener("click", () => {
  index--;
  render("back");
});
render();
