(() => {
  const toggle = document.querySelector('[aria-controls="more-apps"]');
  if (toggle) {
    const more = document.getElementById('more-apps');
    const label = toggle.textContent;
    more.hidden = true;
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      more.hidden = !more.hidden;
      toggle.setAttribute('aria-expanded', String(!more.hidden));
      toggle.textContent = more.hidden ? label : 'Show fewer';
      if (!more.hidden) more.querySelector('a').focus();
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const root = document.documentElement;
  const buttons = document.querySelectorAll('.pausebtn');
  const figures = document.querySelectorAll('.figurine');
  const visible = new Set();
  let paused = false;

  // WebKit preserves HEVC alpha. Mac Chrome can report HEVC support but lose alpha.
  const format = navigator.vendor?.startsWith('Apple') ? 'mov' : 'webm';
  const flight = figures.length === 2 && 'ResizeObserver' in window && figures[0].animate
    ? setupFlight() : null;

  function sync() {
    const stop = paused || reduced.matches || document.hidden;
    root.classList.toggle('motion-hidden', !!document.hidden);
    flight?.sync(stop, reduced.matches || connection?.saveData);
    figures.forEach(button => { button.disabled = reduced.matches || !!connection?.saveData; });
    visible.forEach(video => {
      if (stop || connection?.saveData) video.pause();
      else {
        if (!video.src) video.src = video.dataset[format] || video.dataset.src;
        if (video.paused) video.play().catch(() => {});
      }
    });
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    paused = root.classList.toggle('paused');
    buttons.forEach(control => {
      control.setAttribute('aria-pressed', String(paused));
      control.textContent = paused ? 'Play motion' : 'Pause motion';
      control.setAttribute('aria-label', control.textContent);
    });
    sync();
  }));
  figures.forEach(button => {
    function hop() {
      if (!paused && !button.disabled && !button.classList.contains('flying')) button.classList.add('hop');
    }
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') hop();
    });
    button.addEventListener('click', hop);
    const reset = event => { if (event.animationName === 'hop') button.classList.remove('hop'); };
    button.addEventListener('animationend', reset);
    button.addEventListener('animationcancel', reset);
  });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  sync();
  const videos = document.querySelectorAll('.figurine video, .gallery-bg, .ap-pic video');
  if (!('IntersectionObserver' in window)) {
    videos.forEach(video => visible.add(video));
    sync();
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else {
        visible.delete(target);
        target.pause();
      }
    }
    sync();
  });
  videos.forEach(video => observer.observe(video));

  function setupFlight() {
    const page = document.getElementById('main');
    const home = page.querySelector('.fight');
    const perches = page.querySelectorAll('.perch');
    const minis = ['adam', 'robot'].map(name => page.querySelector('.mini[src*="' + name + '"]'));
    const layer = document.createElement('div');
    layer.className = 'flight-layer';
    const riders = Array.from(figures, button => ({button}));
    let stops = [], origin, height, current, active = false, frozen = false;

    function measure() {
      if (!active || frozen) return;
      const bounds = page.getBoundingClientRect();
      origin = bounds.top + window.scrollY;
      height = window.innerHeight;
      stops = [];
      function pair(element, swap) {
        const box = element.getBoundingClientRect();
        const w = box.height * 9 / 16;
        const y = box.top - bounds.top + box.height / 2;
        const left = box.left - bounds.left + w / 2;
        const points = [left, left + box.width - w].map(x => ({x, y, w}));
        stops.push({y, points: swap ? points.reverse() : points});
      }
      pair(home, false);
      perches.forEach((spot, index) => {
        if (index === perches.length - 1) {
          // Ignore the card's reveal transform, which can still be running.
          const points = minis.map(img => {
            const w = img.offsetWidth;
            let x = w / 2, y = img.offsetHeight / 2;
            for (let el = img; el && el !== page; el = el.offsetParent) {
              x += el.offsetLeft;
              y += el.offsetTop;
            }
            return {x, y, w};
          });
          stops.push({y: (points[0].y + points[1].y) / 2, points});
        }
        pair(spot, index % 2 === 0);
        // Long card grids can span many screens. Only use their outer gutters on wide displays.
        if (bounds.width >= 1440 && spot.matches('.apps-stop,.own-stop')) {
          const bottom = spot.parentElement.getBoundingClientRect().bottom - bounds.top;
          const first = stops.at(-1);
          for (let y = first.y + 660; y < bottom - 240; y += 660) {
            stops.push({y, points: first.points.map(point => ({...point, y}))});
          }
        }
      });
      current = null;
      choose();
    }

    const transform = ({x, y, w}, lean = 0) =>
      `translate(${x}px,${y}px) rotate(${lean}deg) scale(${w / 180})`;

    function move(rider, to, index, top) {
      const {button, destination, animation} = rider;
      if (destination && destination.x === to.x && destination.y === to.y && destination.w === to.w) return;
      let from = destination, lean = 0;
      if (animation) {
        // Sample once on interruption, before cancelling the previous animation.
        const m = new DOMMatrix(getComputedStyle(button).transform);
        from = {x: m.e, y: m.f, w: 180 * Math.hypot(m.a, m.b)};
        lean = Math.atan2(m.b, m.a) * 180 / Math.PI;
        animation.cancel();
      }
      rider.destination = to;
      button.style.transform = transform(to);
      if (!from) return;
      if (Math.abs(from.y - to.y) > height * 1.35 && (from.y < top || from.y > top + height)) {
        from = {...to, y: from.y < top ? top - to.w : top + height + to.w};
      }
      const dx = to.x - from.x, dy = to.y - from.y;
      const bend = (index ? -1 : 1) * Math.min(110, Math.abs(dy) * .23);
      const arc = [.15, .3, .45, .6, .75].map(offset => {
        const t = offset / .87, curve = 4 * t * (1 - t);
        const point = {
          x: from.x + dx * t + bend * curve,
          y: from.y + (dy + 5) * t - (index ? 24 : 64) * curve,
          w: (from.w + (to.w - from.w) * t) * (1 - .16 * curve),
        };
        return {offset, transform: transform(point, Math.sign(dx || bend) * 11 * curve)};
      });
      button.classList.add('flying');
      button.tabIndex = -1;
      // Launch, bank, then rise a few pixels to settle on the disc.
      const trip = button.animate([
        {transform: transform(from, lean)},
        ...arc,
        {transform: transform({...to, y: to.y + 5}, -2), offset: .87},
        {transform: transform(to)}
      ], {duration: 1120, delay: index && !animation ? 150 : 0, fill: 'backwards', easing: 'ease-in-out'});
      rider.animation = trip;
      trip.onfinish = () => {
        if (rider.animation !== trip) return;
        rider.animation = null;
        button.classList.remove('flying');
        choose();
      };
    }

    function choose() {
      if (!active || frozen || !stops.length) return;
      const top = window.scrollY - origin;
      const distance = stop => Math.abs(stop.y - top - height / 2);
      const next = stops.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      if (next !== current) {
        current = next;
        riders.forEach((rider, i) => move(rider, next.points[i], i, top));
      }
      // Only visible, parked buttons belong in the tab sequence. Offscreen focus scrolls the page.
      riders.forEach(({button, destination: point, animation}) => {
        const edge = point.w * 8 / 9;
        const reachable = !animation && point.y - edge >= top + 96 && point.y + edge <= top + height;
        if (button.tabIndex !== (reachable ? 0 : -1)) button.tabIndex = reachable ? 0 : -1;
      });
    }

    const resize = new ResizeObserver(measure);
    let pending = false;
    window.addEventListener('scroll', () => {
      if (pending || frozen || !active) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; choose(); });
    }, {passive: true});
    window.addEventListener('resize', measure);
    return {sync(stop, still) {
      if (still && active) {
        active = false;
        resize.disconnect();
        riders.forEach(rider => {
          rider.animation?.cancel();
          rider.animation = rider.destination = null;
          rider.button.classList.remove('flying');
          rider.button.style.transform = '';
          rider.button.tabIndex = 0;
        });
        home.append(...figures);
        layer.remove();
        page.classList.remove('flight-page');
      } else if (!still && !active && !stop) {
        active = true;
        frozen = false;
        page.classList.add('flight-page');
        page.prepend(layer);
        layer.append(...figures);
        resize.observe(page);
        measure();
      } else if (active && frozen !== stop) {
        frozen = stop;
        riders.forEach(({animation}) => frozen ? animation?.pause() : animation?.play());
        if (!frozen) measure();
      }
    }};
  }
})();
