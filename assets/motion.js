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

  function sync() {
    const stop = paused || reduced.matches || document.hidden;
    figures.forEach(button => { button.disabled = stop; });
    visible.forEach(video => {
      if (stop || connection?.saveData) video.pause();
      else video.play().catch(() => {});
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
      if (!button.disabled) button.classList.add('hop');
    }
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') hop();
    });
    button.addEventListener('click', hop);
    const reset = () => button.classList.remove('hop');
    button.addEventListener('animationend', reset);
    button.addEventListener('animationcancel', reset);
  });
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  sync();
  if (!('IntersectionObserver' in window)) return;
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
  document.querySelectorAll('.figurine video, .gallery-bg, .ap-pic video').forEach(video => observer.observe(video));
})();
