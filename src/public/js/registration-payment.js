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

  document.querySelector('[data-payment-form]')?.addEventListener('submit', (event) => {
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Uploading…';
  });
})();
