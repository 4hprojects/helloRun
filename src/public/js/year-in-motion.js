'use strict';
(() => {
  if (window.lucide?.createIcons) window.lucide.createIcons();
  const root = document.querySelector('[data-yim-year]');
  if (!root) return;
  const year = root.dataset.yimYear;
  const endpoint = `/api/runner/year-in-motion/${year}`;
  const message = root.querySelector('[data-yim-message]');
  const announce = (text) => { if (message) message.textContent = text; };
  async function request(path, method, body) {
    const response = await fetch(`${endpoint}/${path}`, { method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf || '' }, body: JSON.stringify(body) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'Unable to save. Please retry.');
    return data;
  }
  const goal = root.querySelector('[data-yim-goal]');
  if (goal) {
    const save = async (remove) => {
      if (remove && !await (window.helloRunConfirm?.({ title: 'Remove personal goal?', message: 'Your approved activity stays in your year.', confirmLabel: 'Remove goal' }) ?? Promise.resolve(false))) return;
      const buttons = goal.querySelectorAll('button');
      buttons.forEach((button) => { button.disabled = true; });
      try {
        await request('goal', remove ? 'DELETE' : 'PUT', { version: Number(goal.dataset.version), targetKm: Number(new FormData(goal).get('targetKm')) });
        window.location.reload();
      } catch (error) { announce(error.message); }
      finally { buttons.forEach((button) => { button.disabled = false; }); }
    };
    goal.addEventListener('submit', (event) => { event.preventDefault(); save(false); });
    goal.querySelector('[data-remove-goal]').addEventListener('click', () => save(true));
  }
  if (root.hasAttribute('data-yim-recap')) {
    const slides = [...root.querySelectorAll('.yim-slide')];
    let index = 0;
    const show = (next, focus = true) => {
      index = Math.max(0, Math.min(slides.length - 1, next));
      slides.forEach((slide, i) => { slide.hidden = i !== index; });
      root.querySelector('[data-slide-status]').textContent = `Card ${index + 1} of ${slides.length}`;
      root.querySelector('[data-slide-back]').disabled = index === 0;
      root.querySelector('[data-slide-next]').disabled = index === slides.length - 1;
      root.querySelectorAll('[data-slide-jump]').forEach(button => {
        if (Number(button.dataset.slideJump) === index) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
      });
      if (focus) slides[index].focus({ preventScroll: true });
      if (index === slides.length - 1 && window.HelloRunPrivacy?.analytics) fetch('/api/year-in-motion/events', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf || '' }, body: JSON.stringify({ event: 'recap_completed' }) }).catch(() => {});
    };
    root.querySelector('[data-slide-back]').addEventListener('click', () => show(index - 1));
    root.querySelector('[data-slide-next]').addEventListener('click', () => show(index + 1));
    root.querySelector('[data-slide-replay]').addEventListener('click', () => show(0));
    root.querySelectorAll('[data-slide-jump]').forEach(button => button.addEventListener('click', () => show(Number(button.dataset.slideJump))));
    root.addEventListener('keydown', (event) => { if (event.target.closest?.('dialog, input, textarea, select, [contenteditable=true]') || event.altKey || event.ctrlKey || event.metaKey) return; if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); show(index + (event.key === 'ArrowRight' ? 1 : -1)); } });
    show(0, false);
  }
})();
