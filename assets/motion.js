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

  function syncVideos() {
    const stop = paused || reduced.matches || document.hidden || connection?.saveData;
    visible.forEach(video => {
      if (stop || flight?.holdsIdle(video)) video.pause();
      else {
        if (!video.src) video.src = video.dataset[format] || video.dataset.src;
        if (video.paused) video.play().catch(() => {});
      }
    });
  }

  function sync() {
    const stop = paused || reduced.matches || document.hidden;
    root.classList.toggle('motion-hidden', !!document.hidden);
    flight?.sync(stop, reduced.matches || connection?.saveData);
    figures.forEach(button => { button.disabled = reduced.matches || !!connection?.saveData; });
    syncVideos();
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
    button.addEventListener('click', () => {
      if (!flight?.replay()) hop();
    });
    const reset = event => { if (event.animationName === 'hop') button.classList.remove('hop'); };
    button.addEventListener('animationend', reset);
    button.addEventListener('animationcancel', reset);
  });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  sync();
  root.classList.remove('motion-pending');
  const videos = document.querySelectorAll('.figurine video:not(.spar), .gallery-bg, .ap-pic video');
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
    const riders = Array.from(figures, button => ({button, label: button.getAttribute('aria-label')}));
    let stops = [], origin, height, current, active = false, frozen = false;

    const clips = riders.map(({button}) => button.querySelector('.spar'));
    const idles = riders.map(({button}) => button.querySelector('video'));
    const available = clips.every(Boolean);
    const timing = {load: 2500, entry: 1850, approach: 420, fade: 120, bump: 5.3, trail: 450};
    let first = available && !reduced.matches && !connection?.saveData && !window.location.hash && !window.scrollY;
    let show, arena;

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
      const box = home.getBoundingClientRect();
      const w = Math.min(box.width / 2.2, box.height / 2.1);
      const x = box.left - bounds.left + box.width / 2, y = stops[0].y;
      const changed = arena && (arena.x !== x || arena.y !== y || arena.w !== w);
      arena = {x, y, w, left: bounds.left, points: [-1, 1].map(side =>
        ({x: x + side * .47 * w, y: y - side * .15 * w, w}))};
      if (changed && show && show.phase !== 'loading') clearShow();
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
      if (first && current === stops[0] && !window.scrollY && !window.location.hash) start(true);
      first = false;
    }

    const transform = ({x, y, w}, lean = 0) =>
      `translate(${x}px,${y}px) rotate(${lean}deg) scale(${w / 180})`;

    function move(rider, to, index, top) {
      const {button, destination, animation} = rider;
      if (destination && destination.x === to.x && destination.y === to.y && destination.w === to.w) return;
      let from = destination, lean = rider.lean || 0;
      rider.lean = 0;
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
      const glide = Math.abs(from.y - to.y) < to.w && Math.abs(from.x - to.x) < to.w;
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
      const trip = button.animate(glide ? [{transform: transform(from, lean)}, {transform: transform(to)}] : [
        {transform: transform(from, lean)},
        ...arc,
        {transform: transform({...to, y: to.y + 5}, -2), offset: .87},
        {transform: transform(to)}
      ], {duration: glide ? 520 : 1120, delay: index && !animation && !glide ? 150 : 0, fill: 'backwards', easing: 'ease-in-out'});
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
      if (show && next === stops[0] && !(show.phase === 'loading' && show.entry && window.scrollY)) {
        current = next;
        return;
      }
      if (show) clearShow();
      if (next !== current) {
        current = next;
        riders.forEach((rider, i) => {
          move(rider, next.points[i], i, top);
          if (available) rider.button.setAttribute('aria-label', next === stops[0]
            ? 'Play friendly spar with Adam and the robot' : rider.label);
        });
      }
      // Only visible, parked buttons belong in the tab sequence. Offscreen focus scrolls the page.
      riders.forEach(({button, destination: point, animation}) => {
        const edge = point.w * 8 / 9;
        const reachable = !animation && point.y - edge >= top + 96 && point.y + edge <= top + height;
        if (button.tabIndex !== (reachable ? 0 : -1)) button.tabIndex = reachable ? 0 : -1;
      });
    }

    // Wait for the pair, cross high/low, brake, then use the slower clip as the
    // clock for the jabs and glove bump. Only the active scene requests frames.
    function start(entry) {
      const run = show = {entry, phase: 'loading', fades: [], waiting: new Set()};
      layer.classList.add('busy');
      riders.forEach(({button}) => {
        button.classList.remove('hop');
        button.tabIndex = -1;
        if (entry) button.style.visibility = 'hidden';
      });
      run.timer = setTimeout(() => fail(run), timing.load);
      clips.forEach(v => {
        v.onerror = () => fail(run);
        v.onseeked = v.oncanplay = () => {
          if (v.readyState < 3) return;
          run.waiting.delete(v);
          if (show === run) resume();
        };
        v.onwaiting = () => {
          if (show !== run || run.phase !== 'spar' || v.readyState >= 3) return;
          run.waiting.add(v);
          clips.forEach(c => c.pause());
          cancelAnimationFrame(run.frame);
        };
        if (!v.src || v.error) {
          v.preload = 'auto';
          v.src = v.dataset[format];
        } else v.currentTime = 0;
      });
      resume();
    }

    function fail(run) {
      if (show !== run || run.phase === 'settle') return;
      run.failed = true;
      if (run.phase === 'loading') resume();
      else if (run.phase !== 'entry') finish();
    }

    function resume() {
      const run = show;
      if (frozen || run.waiting.size) return;
      if (run.phase === 'loading') {
        if (!run.failed && !clips.every(v => v.readyState >= 3 && !v.seeking)) return;
        clearTimeout(run.timer);
        if (run.failed && !run.entry) return finish();
        approach(run);
      } else if (run.phase === 'present-spar' || run.phase === 'present-idle') {
        if (!run.timer) run.timer = setTimeout(() => fail(run), timing.load);
        if (run.phase === 'present-spar') playClips(run);
        if (run.presented.size === 2) completeHandover(run);
      } else if (run.phase === 'spar') {
        if (clips.some(v => !v.ended && v.readyState < 3)) return;
        playClips(run);
        tick();
      } else if (run.phase === 'entry' && run.entry) tick();
    }

    // Sample cubic curves once. The same frames drive both the board and its wake.
    function route(i) {
      const {x, y, w, left, points} = arena;
      const side = i ? 1 : -1;
      const edge = i ? window.innerWidth - left + w : -left - w;
      const frames = [];
      let a = [(edge - x) / (side * w), .18, -10, .78];
      function curve(n, b, c, d) {
        for (let j = frames.length ? 1 : 0; j <= n; j++) {
          const t = j / n, u = 1 - t;
          const [dx, dy, lean, size] = a.map((v, k) =>
            u ** 3 * v + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k]);
          frames.push({x: x + side * dx * w, y: y + side * dy * w, w: size * w, lean: side * lean});
        }
        a = d;
      }
      curve(42, [.6, -.68, -22, .88], [-.85, -.65, 12, .72], [-.85, 0, 19, .71]);
      curve(24, [-.85, .42, 22, .7], [-.38, .53, 8, .77], [0, .39, -6, .84]);
      curve(28, [.4, .24, -15, .94], [.68, -.23, -18, 1], [.59, -.23, -8, 1]);
      curve(17, [.51, -.23, 3, 1], [.47, -.15, 2, 1], [.47, -.15, 0, 1]);
      frames[frames.length - 1] = {...points[i], lean: 0};
      return frames;
    }

    function approach(run) {
      run.phase = 'entry';
      if (run.entry) {
        const svg = tag => document.createElementNS('http://www.w3.org/2000/svg', tag);
        run.effect = svg('svg');
        run.effect.setAttribute('class', 'ribbons');
        run.effect.setAttribute('aria-hidden', 'true');
        layer.prepend(run.effect);
        run.paths = ['#C8F031', '#F5F3EE'].map(color => [0.09, .21, .85].map(opacity => {
          const path = svg('path');
          path.setAttribute('fill', color);
          path.setAttribute('opacity', opacity);
          run.effect.append(path);
          return path;
        }));
      }
      riders.forEach((r, i) => {
        const to = arena.points[i];
        r.route = run.entry ? route(i) : [r.destination, to];
        r.destination = to;
        r.button.style.transform = transform(to);
        r.animation = r.button.animate(r.route.map(p => ({transform: transform(p, p.lean)})),
          {duration: run.entry ? timing.entry : timing.approach, easing: run.entry ? 'linear' : 'ease-in-out', fill: 'both'});
        r.button.style.visibility = '';
      });
      riders[0].animation.onfinish = () => {
        if (show !== run) return;
        run.effect?.remove();
        riders.forEach(r => { r.animation.cancel(); r.animation = null; });
        if (run.failed || clips.some(v => v.readyState < 2)) return finish();
        const {x, y, w} = arena;
        run.effect = document.createElement('span');
        run.effect.className = 'bump';
        Object.assign(run.effect.style, {left: (x - .03*w) + 'px', top: (y - .11*w) + 'px',
          width: .27*w + 'px', height: .27*w + 'px'});
        layer.append(run.effect);
        present(run, true);
      };
      if (run.entry) tick();
    }

    function ribbon(r, i) {
      const last = r.route.length - 1;
      const head = Math.min(1, (r.animation.currentTime || 0) / timing.entry) * last;
      const length = Math.round(last * timing.trail / timing.entry);
      const tail = Math.max(0, Math.floor(head) - length);
      const line = r.route.slice(tail, Math.floor(head) + 1).map(p => {
        const angle = p.lean * Math.PI / 180;
        return [p.x - .62*p.w*Math.sin(angle), p.y + .62*p.w*Math.cos(angle)];
      });
      if (line.length < 2) return;
      show.paths[i].forEach((path, k) => {
        const l = [], right = [];
        line.forEach(([x, y], j) => {
          const a = line[j - 1] || line[j], b = line[j + 1] || line[j];
          const dx = b[0] - a[0], dy = b[1] - a[1];
          const size = arena.w * [.09, .047, .014][k] * j / length * Math.min(1, (last - head) / length);
          const f = size / (Math.hypot(dx, dy) || 1);
          l.push([x + dy*f, y - dx*f]);
          right.push([x - dy*f, y + dx*f]);
        });
        path.setAttribute('d', 'M' + l.concat(right.reverse()).join('L') + 'Z');
      });
    }

    function tick() {
      const run = show;
      cancelAnimationFrame(run.frame);
      if (frozen || run.waiting.size) return;
      if (run.phase === 'entry') riders.forEach(ribbon);
      else if (run.phase === 'spar') {
        const t = Math.min(...clips.map(v => v.currentTime));
        if (clips.every(v => v.ended)) {
          present(run, false);
          return;
        }
        // Correct drift larger than one 24 fps frame, without seeking every frame.
        clips.forEach(v => {
          if (!v.seeking && !v.ended && v.currentTime - t > .055) v.currentTime = t;
        });
        const pulse = (start, end) => t > start && t < end ? Math.sin(Math.PI * (t-start)/(end-start)) ** 2 : 0;
        const jab = pulse(.9, 1.3) - pulse(1.9, 2.8) + pulse(2.9, 3.9);
        riders.forEach((r, i) => {
          const p = arena.points[i], dodge = i ? jab > 0 : jab < 0;
          r.destination = {...p, x: p.x + p.w * jab * (dodge ? .052 : .04)};
          r.lean = jab * (dodge ? 4 : -2);
          r.button.style.transform = transform(r.destination, r.lean);
        });
        const pop = Math.min(1, Math.max(0, (t - timing.bump) / .38));
        run.effect.style.opacity = .8 * Math.sin(pop * Math.PI);
        run.effect.style.transform = 'translate(-50%,-50%) scale(' + (.2 + 1.1 * pop) + ')';
      } else return;
      run.frame = requestAnimationFrame(tick);
    }

    function playClips(run) {
      clips.forEach(v => {
        if (v.paused && !v.ended) v.play().catch(error => {
          if (error.name !== 'AbortError') fail(run);
        });
      });
    }

    function present(run, into) {
      run.phase = into ? 'present-spar' : 'present-idle';
      const presented = run.presented = new Set();
      run.cancelPresentation = (into ? clips : idles).map(v => {
        let frame;
        const ready = () => {
          if (show !== run || run.presented !== presented || presented.has(v)) return;
          presented.add(v);
          resume();
        };
        if (v.requestVideoFrameCallback) {
          frame = v.requestVideoFrameCallback(ready);
          return () => v.cancelVideoFrameCallback(frame);
        }
        v.addEventListener('playing', ready);
        v.addEventListener('timeupdate', ready);
        return () => {
          v.removeEventListener('playing', ready);
          v.removeEventListener('timeupdate', ready);
        };
      });
      run.timer = setTimeout(() => fail(run), timing.load);
      if (!into) syncVideos();
      resume();
    }

    function completeHandover(run) {
      const into = run.phase === 'present-spar';
      clearTimeout(run.timer);
      run.cancelPresentation.forEach(cancel => cancel());
      run.cancelPresentation = [];
      run.fades.forEach(a => a.cancel());
      run.phase = into ? 'spar' : 'settle';
      const incoming = into ? clips : idles;
      const outgoing = into ? idles : clips;
      incoming.forEach(v => {
        v.style.opacity = '1';
        v.style.zIndex = '1';
      });
      run.fades = outgoing.map(v => {
        v.style.opacity = '1';
        v.style.zIndex = '2';
        return v.animate([{opacity: 1}, {opacity: 0}], {duration: timing.fade, fill: 'both'});
      });
      let remaining = run.fades.length;
      run.fades.forEach(a => {
        a.onfinish = () => {
          if (show !== run || --remaining) return;
          if (!into) return finish();
          run.holdIdle = true;
          idles.forEach(v => v.pause());
        };
      });
      if (into) resume();
    }

    function clearShow() {
      if (!show) return;
      clearTimeout(show.timer);
      cancelAnimationFrame(show.frame);
      show.effect?.remove();
      show.fades.forEach(a => a.cancel());
      show.cancelPresentation?.forEach(cancel => cancel());
      [...idles, ...clips].forEach(v => {
        v.style.opacity = '';
        v.style.zIndex = '';
      });
      clips.forEach(v => {
        v.onwaiting = v.onseeked = v.oncanplay = v.onerror = null;
        v.pause();
      });
      riders.forEach(r => {
        r.button.style.visibility = '';
        r.route = null;
      });
      layer.classList.remove('busy');
      show = current = null;
      syncVideos();
    }

    function finish() {
      clearShow();
      choose();
    }

    const resize = new ResizeObserver(measure);
    let pending = false;
    window.addEventListener('scroll', () => {
      if (pending || frozen || !active) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; choose(); });
    }, {passive: true});
    window.addEventListener('resize', measure);
    return {holdsIdle(video) {
      return show?.holdIdle && !['present-idle', 'settle'].includes(show.phase) && idles.includes(video);
    }, replay() {
      if (show) return true;
      if (!available || !active || frozen || current !== stops[0] || riders.some(r => r.animation)) return false;
      start(false);
      return true;
    }, sync(stop, still) {
      if (still) first = false;
      if (still && active) {
        clearShow();
        active = false;
        resize.disconnect();
        riders.forEach(rider => {
          rider.animation?.cancel();
          rider.animation = rider.destination = null;
          rider.lean = 0;
          rider.button.classList.remove('flying');
          rider.button.style.transform = '';
          rider.button.tabIndex = 0;
          if (available) rider.button.setAttribute('aria-label', rider.label);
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
        if (show) {
          show.fades.forEach(a => {
            if (frozen && a.playState === 'running') a.pause();
            else if (!frozen && a.playState === 'paused') a.play();
          });
          if (frozen) {
            if (show.phase.startsWith('present-')) {
              clearTimeout(show.timer);
              show.timer = null;
            }
            cancelAnimationFrame(show.frame);
            clips.forEach(v => v.pause());
          }
        }
        if (!frozen) {
          measure();
          if (show) resume();
        }
      }
    }};
  }
})();
