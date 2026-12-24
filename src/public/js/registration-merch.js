(function initRegistrationMerch() {
  'use strict';

  window.lucide?.createIcons?.();
  const form = document.querySelector('[data-merch-form]');
  if (!form) return;
  const sizeField = form.querySelector('[data-package-size]');
  const sizeSelect = document.getElementById('packageShirtSize');
  const shippingGroup = form.querySelector('[data-package-shipping]');

  // Size and address appear once an item that needs them is chosen.
  const update = () => {
    const chosen = form.querySelector('input[name="registrationPackageId"]:checked');
    const sizes = (chosen?.dataset.sizes || '').split(',').filter(Boolean);
    if (shippingGroup) shippingGroup.hidden = !chosen;
    if (!sizeField || !sizeSelect) return;
    sizeField.hidden = !sizes.length;
    Array.from(sizeSelect.options).forEach((option) => {
      if (!option.value) return;
      const isOffered = sizes.includes(option.value);
      option.hidden = !isOffered;
      option.disabled = !isOffered;
      if (!isOffered && option.selected) sizeSelect.value = '';
    });
  };
  form.addEventListener('change', (event) => { if (event.target.name === 'registrationPackageId') update(); });
  form.addEventListener('submit', () => { form.querySelector('button[type="submit"]').disabled = true; });
  // Coming back with the browser's Back button must not leave the button disabled.
  window.addEventListener('pageshow', () => { form.querySelector('button[type="submit"]').disabled = false; update(); });
  form.querySelector('[aria-invalid="true"]')?.focus();
})();
