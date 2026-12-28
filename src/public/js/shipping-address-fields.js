'use strict';

// Philippine addresses need barangay, province and postal code; other countries do not.
// The server enforces the same rule.
(function () {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();

  function init() {
    document.querySelectorAll('[data-shipping-address-fields]').forEach((group) => {
      const country = group.querySelector('[data-shipping-country]');
      if (!country) return;
      const sync = () => {
        const isPhilippines = country.value === 'PH';
        group.querySelectorAll('[data-shipping-ph-required]').forEach((input) => { input.required = isPhilippines; });
        group.querySelectorAll('[data-shipping-optional]').forEach((label) => { label.hidden = isPhilippines; });
      };
      country.addEventListener('change', sync);
      // Field values are restored after the reset event finishes.
      group.closest('form')?.addEventListener('reset', () => setTimeout(sync, 0));
      sync();
    });
  }
})();
