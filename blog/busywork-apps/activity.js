(() => {
  const jobs = [...document.querySelectorAll('.bw-job')];
  const hours = document.getElementById('bw-hours');
  const status = document.getElementById('bw-status');
  const on = j => j.querySelector('input[type=checkbox]').checked;
  const mins = j => Math.max(0, Number(j.querySelector('input[type=number]').value) || 0);
  const total = () => jobs.filter(on).reduce((s, j) => s + mins(j), 0);
  const show = () => { hours.textContent = (Math.round(total() / 6) / 10).toString(); jobs.forEach(j => j.classList.toggle('off', !on(j))); };
  const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); status.textContent = msg; } catch { status.textContent = 'Copy did not work. Select the text and copy it.'; } };
  document.getElementById('bw-form').addEventListener('input', show);
  jobs.forEach(j => j.querySelector('.bw-copy').addEventListener('click', () => copy(j.querySelector('.bw-prompt').textContent, 'Prompt copied.')));
  document.getElementById('bw-copy-all').addEventListener('click', () => {
    const picked = jobs.filter(on);
    const text = `My busywork: ${(total() / 60).toFixed(1)} hours a week\n\n` + picked.map(j => `${j.querySelector('strong').textContent} (${mins(j)} min)\nPrompt: ${j.querySelector('.bw-prompt').textContent}`).join('\n\n');
    copy(text, 'Your plan is copied.');
  });
  show();
  // self-check: 90+60+120 = 270 min = 4.5 h with the default ticks
  console.assert(hours.textContent === '4.5', 'busywork total');
})();
