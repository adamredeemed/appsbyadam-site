(() => {
  const finder = document.querySelector("#app-finder");
  if (!finder) return;
  const input = finder.querySelector("#finder-query");
  const results = finder.querySelector("#finder-results");
  const status = finder.querySelector(".finder-status");
  const normalize = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const rows = Array.from(results.children, (row) => ({
    row,
    search: normalize(row.dataset.search).join(" "),
  }));

  function filter() {
    const words = normalize(input.value);
    let count = 0;
    for (const { row, search } of rows) {
      const matches = words.length > 0 && words.every((word) => search.includes(word));
      row.hidden = !matches;
      if (matches) count++;
    }
    results.hidden = count === 0;
    status.textContent = words.length === 0 ? "" : count === 0
      ? "No matches. Try a shorter search."
      : count === 1 ? "1 app found." : `${count} apps found.`;
    results.scrollTop = 0;
  }

  input.addEventListener("input", filter);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" && !results.hidden) {
      event.preventDefault();
      results.querySelector("li:not([hidden]) a").focus();
    }
  });
  for (const button of finder.querySelectorAll(".finder-examples button")) {
    button.addEventListener("click", () => {
      input.value = button.textContent;
      filter();
      input.focus();
    });
  }
  filter();
  finder.hidden = false;

  // Ribbon: slow auto-spin; grab and drag to turn it, it keeps the flick speed then eases back to auto.
  const ribbon = document.querySelector(".gallery-ribbon");
  const ring = ribbon && ribbon.querySelector(".gallery-ring");
  const still = matchMedia("(width < 640px), (prefers-reduced-motion: reduce)");
  if (ring) {
    let angle = 0, speed = 0, visible = true, drag = null, last = performance.now();
    const AUTO = 360 / 70; // deg per second
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(ribbon);
    ribbon.addEventListener("pointerdown", (e) => {
      if (still.matches) return;
      drag = { x: e.clientX, t: e.timeStamp, v: 0 };
      ribbon.setPointerCapture(e.pointerId); ribbon.classList.add("dragging");
    });
    ribbon.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dt = Math.max(1, e.timeStamp - drag.t);
      angle += dx * 0.35; drag.v = (dx * 0.35) / dt * 1000;
      drag.x = e.clientX; drag.t = e.timeStamp;
    });
    const end = () => { if (!drag) return; speed = Math.max(-720, Math.min(720, drag.v)); drag = null; ribbon.classList.remove("dragging"); };
    ribbon.addEventListener("pointerup", end); ribbon.addEventListener("pointercancel", end);
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!document.documentElement.classList.contains("paused") && !still.matches && visible && !drag) { speed += (AUTO - speed) * Math.min(1, dt * 1.5); angle += speed * dt; }
      ring.style.setProperty("--spin", angle.toFixed(2) + "deg");
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
