(function initRegistrationPayment() {
  'use strict';

  window.lucide?.createIcons?.();
  const status = document.querySelector('[data-copy-status]');

  document.querySelectorAll('[data-copy-value]').forEach((button) => {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      let message = 'Copied';
      try {
        await navigator.clipboard.writeText(button.dataset.copyValue);
      } catch (_) {
        message = 'Copy failed';
      }
      button.textContent = message;
      if (status) status.textContent = message;
      setTimeout(() => { button.textContent = label; }, 2000);
    });
  });

  const methods = document.querySelector('[data-payment-tabs]');
  const tabList = methods?.querySelector('[role="tablist"]');
  if (tabList) {
    const tabs = Array.from(tabList.querySelectorAll('[role="tab"]'));
    const panelOf = (tab) => document.getElementById(tab.getAttribute('aria-controls'));
    const select = (selected) => {
      tabs.forEach((tab) => {
        const isSelected = tab === selected;
        tab.setAttribute('aria-selected', String(isSelected));
        tab.tabIndex = isSelected ? 0 : -1;
        panelOf(tab).hidden = !isSelected;
      });
    };
    tabs.forEach((tab, index) => {
      const panel = panelOf(tab);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', tab.id);
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (event) => {
        const next = {
          ArrowRight: (index + 1) % tabs.length,
          ArrowLeft: (index - 1 + tabs.length) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(tabs[next]);
        tabs[next].focus();
      });
    });
    methods.classList.add('is-tabbed');
    tabList.hidden = false;
    select(tabs[0]);
  }

  document.querySelector('[data-payment-form]')?.addEventListener('submit', (event) => {
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Uploading…';
  });
})();
