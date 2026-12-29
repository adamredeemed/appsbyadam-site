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
  const sources = new Map();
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
        const src = sources.get(video);
        if (!src) return;
        if (!video.src) video.src = src;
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
      if (!paused && !flight?.performing() && !button.disabled && !button.classList.contains('flying')) button.classList.add('hop');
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
  // Only ambient players have a declared source. Flight owns the temporary move URLs.
  document.querySelectorAll('.figurine video:not(.move), .gallery-bg, .ap-pic video').forEach(video => {
    const src = video.dataset[format] || video.dataset.src;
    if (src) sources.set(video, src);
  });
  if (!('IntersectionObserver' in window)) {
    sources.forEach((src, video) => visible.add(video));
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
  sources.forEach((src, video) => observer.observe(video));

  function setupFlight() {
    const page = document.getElementById('main');
    const home = page.querySelector('.fight');
    const perches = page.querySelectorAll('.perch');
    const minis = ['adam', 'robot'].map(name => page.querySelector('.mini[src*="' + name + '"]'));
    const layer = document.createElement('div');
    layer.className = 'flight-layer';
    const riders = Array.from(figures, button => ({button, label: button.getAttribute('aria-label')}));
    let stops = [], origin, height, current, active = false, frozen = false;

    const clip = home.querySelector('.spar');
    const idles = riders.map(({button}) => button.querySelector('video:not(.move)'));
    const moves = riders.map(({button}) => button.querySelector('.move'));
    const labels = {volley: 'Play the volley again', dance: 'Play the dance again',
      point: 'Play the welcome again', bow: 'Play the bow again', clap: 'Play the glove clap again',
      show: 'Play the show again', bye: 'Play the goodbye wave again'};
    let nextFlip = 0;
    const cast = clip ? [...figures, clip] : figures;
    const timing = {load: 2500, entry: 1850, approach: 420, fade: 120, bump: 5.12, trail: 450};
    let first = !!clip && !reduced.matches && !connection?.saveData && !window.location.hash && !window.scrollY;
    let show, arena;

    function measure() {
      if (!active || frozen) return;
      const bounds = page.getBoundingClientRect();
      origin = bounds.top + window.scrollY;
      height = window.innerHeight;
      stops = [];
      function pair(element) {
        const box = element.getBoundingClientRect();
        const w = box.height * 9 / 16;
        const y = box.top - bounds.top + box.height / 2;
        const left = box.left - bounds.left + w / 2;
        const points = [left, left + box.width - w].map(x => ({x, y, w}));
        stops.push({y, points, key: element, move: element.dataset.move});
      }
      pair(home);
      const box = home.getBoundingClientRect();
      const w = Math.min(box.width / 2.1, box.height / 1.7);
      const x = box.left - bounds.left + box.width / 2, y = stops[0].y;
      const changed = arena && (arena.x !== x || arena.y !== y || arena.w !== w);
      arena = {x, y, w, left: bounds.left, points: [
        {x: x - .444*w, y, w}, {x: x + .456*w, y: y - .0056*w, w}
      ]};
      if (clip) Object.assign(clip.style, {
        width: 2.214*w + 'px', height: 1.522*w + 'px',
        left: (x - 1.107*w) + 'px', top: (y - .835*w) + 'px'
      });
      if (changed && show && !show.move && show.phase !== 'loading') clearShow();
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
          stops.push({y: (points[0].y + points[1].y) / 2, points, key: minis});
        }
        pair(spot);
        // Long card grids can span many screens. Only use their outer gutters on wide displays.
        if (bounds.width >= 1440 && spot.matches('.apps-stop,.own-stop')) {
          const bottom = spot.parentElement.getBoundingClientRect().bottom - bounds.top;
          const first = stops.at(-1);
          for (let y = first.y + 660, n = 1; y < bottom - 240; y += 660, n++) {
            stops.push({y, key: index + ':' + n, points: first.points.map(point => ({...point, y}))});
          }
        }
      });
      // A remeasurement of the same perch is not a fresh landing.
      current = stops.find(stop => stop.key === current?.key);
      choose(true);
      if (first && current === stops[0] && !window.scrollY && !window.location.hash) start(true);
      first = false;
    }

    const transform = ({x, y, w}, lean = 0) =>
      `translate(${x}px,${y}px) rotate(${lean}deg) scale(${w / 180})`;

    function move(rider, to, index, top, flip) {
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
        return {offset, transform: transform(point, lean * (1 - t) + flip * t + Math.sign(dx || bend) * 11 * curve)};
      });
      button.classList.add('flying');
      button.tabIndex = -1;
      // Launch, bank, then rise a few pixels to settle on the disc.
      const trip = button.animate(glide ? [{transform: transform(from, lean)}, {transform: transform(to)}] : [
        {transform: transform(from, lean)},
        ...arc,
        {transform: transform({...to, y: to.y + 5}, flip - 2), offset: .87},
        {transform: transform(to, flip)}
      ], {duration: glide ? 520 : 1120, delay: index && !animation && !glide ? 150 : 0, fill: 'backwards', easing: 'ease-in-out'});
      rider.animation = trip;
      trip.onfinish = () => {
        if (rider.animation !== trip) return;
        rider.animation = null;
        button.classList.remove('flying');
        choose(!!show?.move);
      };
    }

    function choose(measured = false) {
      if (!active || !stops.length) return;
      const top = window.scrollY - origin;
      const distance = stop => Math.abs(stop.y - top - height / 2);
      const next = measured && show?.move && current ? current : stops.reduce((a, b) => distance(a) <= distance(b) ? a : b);
      if (frozen) {
        if (show?.move && next !== current) clearShow();
        return;
      }
      if (show && !show.move && next === stops[0] && !(show.phase === 'loading' && show.entry && window.scrollY)) {
        current = next;
        return;
      }
      const arriving = next !== current;
      if (arriving && show) clearShow();
      if (arriving || measured) {
        current = next;
        const action = moves.every(Boolean) && next.move;
        const from = riders[0].destination;
        const flip = arriving && from && Math.abs(from.y - next.points[0].y) > .6 * height
          ? nextFlip++ % 2 : -1;
        riders.forEach((rider, i) => {
          move(rider, next.points[i], i, top, i === flip ? 360 : 0);
          rider.button.setAttribute('aria-label', action ? labels[action] : clip && next === stops[0]
            ? 'Play friendly spar with Adam and the robot' : rider.label);
        });
        if (arriving && action) startMove(action);
      }
      if (show?.move && show.phase === 'loading') resume();
      // Only visible, parked buttons belong in the tab sequence. Offscreen focus scrolls the page.
      riders.forEach(({button, destination: point, animation}) => {
        const edge = point.w * 8 / 9;
        const reachable = !animation && point.y - edge >= top + 96 && point.y + edge <= top + height;
        if (button.tabIndex !== (reachable ? 0 : -1)) button.tabIndex = reachable ? 0 : -1;
      });
    }

    function startMove(move) {
      if (!idles.every(v => v?.dataset[format])) return;
      const run = show = {move, media: moves, phase: 'loading', fades: []};
      moves.forEach((v, i) => {
        riders[i].button.classList.remove('hop');
        v.onerror = () => fail(run);
        // A short buffer gap holds both riders, so they stay in step.
        v.onwaiting = () => {
          if (show !== run || !['spar', 'present-spar'].includes(run.phase)) return;
          run.buffering = true;
          moves.forEach(m => m.pause());
          cancelAnimationFrame(run.frame);
          resume();
        };
        v.oncanplay = () => {
          if (show === run && (run.phase === 'loading' || run.buffering)) resume();
        };
        v.preload = 'auto';
        v.src = idles[i].dataset[format].replace('.' + format, '-' + move + '.' + format);
        v.load(); // Fresh source selection also resets replay to time zero.
      });
    }

    // Time, rider, glove x/y, arc height in board widths. Zero arc follows a glove.
    const hits = [
      [.60, 0, .95, .38, .28], [1.50, 1, .14, .42, 0],
      [1.65, 1, .04, .42, .28], [2.75, 0, .65, .42, 0]
    ];
    function volley(run) {
      const time = moves[0].currentTime;
      const end = hits.findIndex(hit => hit[0] > time);
      if (end <= 0) {
        if (run.effect) run.effect.style.opacity = run.trail.style.opacity = 0;
        return;
      }
      const a = hits[end - 1], b = hits[end];
      const t = (time - a[0]) / (b[0] - a[0]);
      const bounds = layer.getBoundingClientRect();
      const boxes = moves.map(v => v.getBoundingClientRect());
      const w = boxes[0].height * 9 / 16;
      const glove = ([, i, x, y]) => [boxes[i].left + boxes[i].width*x - bounds.left,
        boxes[i].top + boxes[i].height*y - bounds.top];
      const [ax, ay] = glove(a), [bx, by] = glove(b);
      const x = ax + (bx - ax)*t, y = ay + (by - ay)*t - 4*t*(1-t)*a[4]*w;
      if (!run.effect) {
        run.effect = document.createElement('span');
        run.effect.className = 'spark';
        run.effect.setAttribute('aria-hidden', 'true');
        run.effect.style.width = run.effect.style.height = .13*w + 'px';
        run.trail = document.createElement('span');
        run.trail.className = 'spark-trail';
        run.trail.setAttribute('aria-hidden', 'true');
        layer.append(run.trail, run.effect);
      }
      const pulse = 1 + .15*Math.max(0, 1 - (time - a[0])*10);
      run.effect.style.opacity = end === hits.length - 1 ? Math.min(1, 4*(1-t)) : 1;
      const dx = bx - ax, dy = by - ay - 4*(1 - 2*t)*a[4]*w;
      const gap = Math.abs(boxes[1].left - boxes[0].left);
      const length = Math.min(2*w, Math.max(.12*w, .22*(gap - w))) * Math.min(1, t*8);
      run.trail.style.opacity = run.effect.style.opacity;
      run.trail.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(dy, dx)}rad) scale(${length},${.08*w})`;
      run.effect.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + pulse + ')';
    }

    // Cross high/low, brake, then let the shared clip drive the glove bump.
    function start(entry) {
      const run = show = {entry, media: [clip], phase: 'loading', fades: []};
      layer.classList.add('busy');
      riders.forEach(({button}) => {
        button.classList.remove('hop');
        button.tabIndex = -1;
        if (entry) button.style.visibility = 'hidden';
      });
      run.timer = setTimeout(() => fail(run), timing.load);
      clip.onerror = () => fail(run);
      clip.onseeked = clip.oncanplay = () => {
        if (show === run && clip.readyState >= 3) resume();
      };
      clip.onwaiting = () => {
        if (show !== run || run.phase !== 'spar' || clip.readyState >= 3) return;
        clip.pause();
        cancelAnimationFrame(run.frame);
      };
      if (!clip.src || clip.error) {
        clip.preload = 'auto';
        if (!clip.dataset[format]) return fail(run);
        clip.src = clip.dataset[format];
      } else clip.currentTime = 0;
      resume();
    }

    function fail(run) {
      if (show !== run || run.phase === 'settle') return;
      if (run.move) return clearShow();
      run.failed = true;
      if (run.phase === 'loading') resume();
      else if (run.phase !== 'entry') finish();
    }

    function resume() {
      const run = show;
      if (frozen) return;
      if (run.buffering) {
        if (moves.some(v => !v.ended && v.readyState < 3)) {
          if (!run.timer) run.timer = setTimeout(() => fail(run), timing.load);
          return;
        }
        run.buffering = false;
        clearTimeout(run.timer);
        run.timer = null;
      }
      if (run.move && run.phase === 'loading') {
        if (!run.timer) run.timer = setTimeout(() => fail(run), timing.load);
        if (riders.some(r => r.animation) || moves.some(v => v.readyState < 3 || v.seeking)) return;
        clearTimeout(run.timer);
        return present(run, true);
      }
      if (run.phase === 'loading') {
        if (!run.failed && (clip.readyState < 3 || clip.seeking)) return;
        clearTimeout(run.timer);
        if (run.failed && !run.entry) return finish();
        approach(run);
      } else if (run.phase === 'present-spar' || run.phase === 'present-idle') {
        if (!run.timer) run.timer = setTimeout(() => fail(run), timing.load);
        if (run.phase === 'present-spar') playClip(run);
        if (run.presented.size === run.cancelPresentation.length) completeHandover(run);
      } else if (run.phase === 'spar') {
        if (!run.move && !clip.ended && clip.readyState < 3) return;
        playClip(run);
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
      const dx = (points[i].x - x) / (side*w), dy = (points[i].y - y) / (side*w);
      curve(17, [.51, -.23, 3, 1], [dx, dy, 2, 1], [dx, dy, 0, 1]);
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
        if (run.failed || clip.readyState < 2) return finish();
        const {x, y, w} = arena;
        run.effect = document.createElement('span');
        run.effect.className = 'bump';
        Object.assign(run.effect.style, {left: (x + .021*w) + 'px', top: (y - .100*w) + 'px',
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
      if (frozen) return;
      if (run.phase === 'entry') riders.forEach(ribbon);
      else if (run.phase === 'spar') {
        if (run.media.every(v => v.ended)) {
          run.effect?.remove();
          run.trail?.remove();
          return present(run, false);
        }
        if (run.move === 'volley') volley(run);
        else if (!run.move) {
          const t = clip.currentTime;
          const pop = Math.min(1, Math.max(0, (t - timing.bump) / .38));
          run.effect.style.opacity = .8 * Math.sin(pop * Math.PI);
          run.effect.style.transform = 'translate(-50%,-50%) scale(' + (.2 + 1.1 * pop) + ')';
        }
      } else return;
      run.frame = requestAnimationFrame(tick);
    }

    function playClip(run) {
      for (const v of run.media) if (v.paused && !v.ended) v.play().catch(error => {
        if (error.name !== 'AbortError') fail(run);
      });
    }

    function present(run, into) {
      run.phase = into ? 'present-spar' : 'present-idle';
      const presented = run.presented = new Set();
      run.cancelPresentation = (into ? run.media : idles).map(v => {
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
      run.timer = null;
      run.cancelPresentation.forEach(cancel => cancel());
      run.cancelPresentation = [];
      run.fades.forEach(a => a.cancel());
      run.phase = into ? 'spar' : 'settle';
      const incoming = into ? run.media : idles;
      const outgoing = into ? idles : run.media;
      // Transformed buttons create stacking contexts around the idle videos.
      (run.move ? idles : figures).forEach(el => { el.style.zIndex = into ? '2' : '1'; });
      run.media.forEach(v => { v.style.zIndex = into ? '1' : '2'; });
      incoming.forEach(v => { v.style.opacity = '1'; });
      run.fades = outgoing.map(v => {
        v.style.opacity = '1';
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
      show.trail?.remove();
      show.fades.forEach(a => a.cancel());
      show.cancelPresentation?.forEach(cancel => cancel());
      [...idles, ...show.media].forEach(v => { v.style.opacity = v.style.zIndex = ''; });
      if (show.move) {
        show = null;
        moves.forEach(v => {
          v.oncanplay = v.onerror = v.onwaiting = null;
          v.pause();
          v.removeAttribute('src');
          v.load();
        });
        syncVideos();
        return;
      }
      clip.onwaiting = clip.onseeked = clip.oncanplay = clip.onerror = null;
      clip.pause();
      riders.forEach(r => {
        r.button.style.zIndex = '';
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
      if (pending || !active || (frozen && !show?.move)) return;
      pending = true;
      requestAnimationFrame(() => { pending = false; choose(); });
    }, {passive: true});
    window.addEventListener('resize', measure);
    return {performing: () => !!show, holdsIdle(video) {
      return show?.holdIdle && !['present-idle', 'settle'].includes(show.phase) && idles.includes(video);
    }, replay() {
      if (show && !show.move) return true;
      if (!active || frozen || riders.some(r => r.animation)) return false;
      if (current?.move && moves.every(Boolean)) {
        clearShow();
        startMove(current.move);
        resume();
        return true;
      }
      if (!clip || current !== stops[0]) return false;
      start(false);
      return true;
    }, sync(stop, still) {
      if (still) first = false;
      if (still && active) {
        clearShow();
        active = false;
        current = null;
        resize.disconnect();
        riders.forEach(rider => {
          rider.animation?.cancel();
          rider.animation = rider.destination = null;
          rider.button.classList.remove('flying');
          rider.button.style.transform = '';
          rider.button.tabIndex = 0;
          rider.button.setAttribute('aria-label', rider.label);
        });
        home.append(...cast);
        layer.remove();
        page.classList.remove('flight-page');
      } else if (!still && !active && !stop) {
        active = true;
        frozen = false;
        page.classList.add('flight-page');
        page.prepend(layer);
        layer.append(...cast);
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
            if (show.move || show.phase.startsWith('present-')) {
              clearTimeout(show.timer);
              show.timer = null;
            }
            cancelAnimationFrame(show.frame);
            show.media.forEach(v => v.pause());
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
