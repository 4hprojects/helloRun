(function initEventRegistrationPage() {
  'use strict';

  // Mirrors the server checks in src/utils/package-shipping.js, which decide.
  const SHIPPING_FIELDS = [
    ['shippingName', 'Enter the name of the person receiving the package.'],
    ['shippingMobile', 'Enter a Philippine mobile number, such as 0917 123 4567.', /^(\+?63|0)9\d{9}$/],
    ['shippingStreet', 'Enter the house number and street.'],
    ['shippingBarangay', 'Enter the barangay.'],
    ['shippingCity', 'Enter the city or municipality.'],
    ['shippingProvince', 'Enter the province, or Metro Manila.'],
    ['shippingPostalCode', 'Enter a 4-digit Philippine postal code.', /^\d{4}$/]
  ];

  const onReady = () => {
    window.lucide?.createIcons?.();
    const successState = document.querySelector('[data-registration-success]');
    if (successState?.dataset.justRegistered === 'true') successState.focus({ preventScroll: true });

    const copyButton = document.querySelector('[data-copy-confirmation]');
    copyButton?.addEventListener('click', async () => {
      const code = document.getElementById('registrationConfirmationCode')?.textContent?.trim() || '';
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
      } catch (_) {
        const selection = window.getSelection();
        const range = document.createRange();
        const codeElement = document.getElementById('registrationConfirmationCode');
        if (!selection || !codeElement) return;
        range.selectNodeContents(codeElement);
        selection.removeAllRanges();
        selection.addRange(range);
        document.execCommand('copy');
        selection.removeAllRanges();
      }
      const label = copyButton.querySelector('span');
      if (label) label.textContent = 'Copied';
      copyButton.setAttribute('aria-label', 'Confirmation code copied');
    });

    const form = document.getElementById('eventRegisterForm');
    const dataElement = document.getElementById('registrationReviewData');
    if (!form || !dataElement) return;

    let data = {};
    try {
      data = JSON.parse(dataElement.textContent || '{}');
    } catch (_) {
      data = {};
    }

    const dialog = document.getElementById('registrationReviewDialog');
    const reviewButton = document.getElementById('reviewRegistrationBtn');
    const confirmButton = document.getElementById('confirmRegistrationBtn');
    const waiverDetails = document.getElementById('waiverDetails');
    const waiverSummary = waiverDetails?.querySelector('summary');
    const waiverAccepted = document.getElementById('waiverAccepted');
    const modeSelect = form.elements.namedItem('participationMode');
    const expectedSignatureName = String(data.expectedSignatureName || '').trim();
    let allowFinalSubmit = false;
    let isSubmitting = false;
    let waiverMustRemainOpen = waiverDetails?.dataset.validationLockedOpen === 'true';

    const setWaiverValidationLock = (locked) => {
      waiverMustRemainOpen = Boolean(locked);
      if (!waiverDetails) return;
      waiverDetails.dataset.validationLockedOpen = waiverMustRemainOpen ? 'true' : 'false';
      if (waiverMustRemainOpen) waiverDetails.open = true;
      if (waiverSummary) {
        if (waiverMustRemainOpen) waiverSummary.setAttribute('aria-disabled', 'true');
        else waiverSummary.removeAttribute('aria-disabled');
      }
    };

    setWaiverValidationLock(waiverMustRemainOpen && !waiverAccepted?.checked);

    const fieldValue = (name) => {
      const field = form.elements.namedItem(name);
      if (!field) return '';
      if (typeof RadioNodeList !== 'undefined' && field instanceof RadioNodeList) return String(field.value || '');
      if (field.type === 'radio') return field.checked ? String(field.value || '') : '';
      return String(field.value || '');
    };

    // Ticking the merch box replaces the entry package with the chosen merch package.
    const orderMerch = document.getElementById('orderMerch');
    const chosenPackageId = () => fieldValue(orderMerch?.checked ? 'merchPackageId' : 'registrationPackageId');

    const selectedAddOnIds = () => Array.from(form.querySelectorAll('input[name="addOnProductIds"]:checked')).map((input) => String(input.value || ''));
    const findByValue = (items, value, key = 'value') => (Array.isArray(items) ? items : []).find((item) => String(item[key] || '') === String(value || '')) || null;
    const formatMoney = (amount, currency) => {
      const numeric = Number(amount);
      if (!Number.isFinite(numeric) || numeric <= 0) return 'Free';
      return `${currency} ${numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };
    const setText = (selector, value) => document.querySelectorAll(selector).forEach((node) => { node.textContent = value; });
    const setRow = (selector, visible) => document.querySelectorAll(selector).forEach((node) => { node.hidden = !visible; });

    // Optional tracking selection, echoed back in the confirm dialog.
    const getTrackingAppSummary = () => {
      const boxes = Array.from(document.querySelectorAll('[data-tracking-app-choice]:checked'));
      if (!boxes.length) return '';
      const otherText = document.getElementById('preferredTrackingAppOther')?.value?.trim() || '';
      return boxes
        .map((box) => {
          const label = box.closest('label')?.querySelector('span')?.textContent?.trim() || '';
          if (box.dataset.trackingAppChoice !== 'other') return label;
          return otherText ? `Other: ${otherText}` : 'Other';
        })
        .filter(Boolean)
        .join(', ');
    };

    const getSelectionSummary = () => {
      const mode = findByValue(data.modes, fieldValue('participationMode'));
      const distance = findByValue(data.distances, fieldValue('raceDistance'));
      const option = findByValue(data.customizedOptions, fieldValue('customizedOptionId'), 'id');
      const packageOption = findByValue(data.packages, chosenPackageId(), 'id');
      const addOns = selectedAddOnIds().map((id) => findByValue(data.addOns, id, 'id')).filter(Boolean);
      const currency = String(option?.currency || data.currency || 'PHP').trim().toUpperCase();
      let registrationAmount = 0;

      if (String(data.feeMode || '') === 'paid') {
        if (option) registrationAmount = Number(option.amount || 0);
        else if (packageOption && packageOption.amount !== null) registrationAmount = Number(packageOption.amount || 0);
        else {
          const distancePrice = data.distancePricing?.[fieldValue('raceDistance')];
          registrationAmount = Number(distancePrice?.amount || 0);
        }
      }

      const addOnAmount = addOns.reduce((total, item) => total + Number(item.amount || 0), 0);
      return {
        modeLabel: mode?.label || fieldValue('participationMode') || 'Not selected',
        distanceLabel: distance?.goalLabel || distance?.title || fieldValue('raceDistance') || 'Not selected',
        optionLabel: option?.label || '',
        packageOption,
        packageLabel: packageOption?.label || '',
        addOns,
        addOnsLabel: addOns.map((item) => item.label).join(', '),
        registrationAmount,
        addOnAmount,
        totalAmount: registrationAmount + addOnAmount,
        currency
      };
    };

    const updateReview = () => {
      const summary = getSelectionSummary();
      const needsMerchItem = Boolean(orderMerch?.checked && !summary.packageOption);
      const registrationLabel = needsMerchItem ? 'Choose an item' : formatMoney(summary.registrationAmount, summary.currency);
      const addOnsLabel = formatMoney(summary.addOnAmount, summary.currency);
      const totalLabel = needsMerchItem ? 'Choose an item' : formatMoney(summary.totalAmount, summary.currency);

      setText('[data-review-mode], [data-dialog-mode]', summary.modeLabel);
      setText('[data-review-distance], [data-dialog-distance]', summary.distanceLabel);
      setText('[data-review-option], [data-dialog-option]', summary.optionLabel || '—');
      setText('[data-review-package], [data-dialog-package]', summary.packageLabel || '—');
      setText('[data-review-registration-cost]', registrationLabel);
      setText('[data-review-addons-cost]', addOnsLabel);
      setText('[data-review-total], [data-dialog-total]', totalLabel);
      setText('[data-dialog-addons]', summary.addOnsLabel || '—');
      setText('[data-dialog-waiver]', document.getElementById('waiverAccepted')?.checked ? 'Accepted and signed' : 'Not confirmed');
      const size = summary.packageOption?.shirtSizes?.length ? fieldValue('packageShirtSize') : '';
      setText('[data-review-size], [data-dialog-size]', size || '—');
      setRow('[data-review-size-row], [data-dialog-size-row]', Boolean(size));
      const address = summary.packageOption?.isShipped
        ? ['shippingName', 'shippingStreet', 'shippingBarangay', 'shippingCity', 'shippingProvince', 'shippingPostalCode']
          .map((name) => fieldValue(name).trim()).filter(Boolean).join(', ')
        : '';
      setText('[data-dialog-address]', address || '—');
      setRow('[data-dialog-address-row]', Boolean(address));

      const profileName = document.querySelector('[data-profile-field="name"]')?.textContent?.trim() || data.profileName || 'Not set';
      setText('[data-dialog-profile]', profileName);

      setRow('[data-review-option-row], [data-dialog-option-row]', Boolean(summary.optionLabel));
      setRow('[data-review-package-row], [data-dialog-package-row]', Boolean(summary.packageLabel));
      setRow('[data-review-addons-row], [data-dialog-addons-row]', summary.addOns.length > 0);

      const trackingLabel = getTrackingAppSummary();
      setText('[data-dialog-tracking]', trackingLabel || '—');
      setRow('[data-dialog-tracking-row]', Boolean(trackingLabel));
    };

    const normalizeName = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const getClientErrors = () => {
      const errors = [];
      const requiredSelections = [
        ['participationMode', 'participationModeGroup', 'Select a participation mode.'],
        ['raceDistance', 'raceDistanceGroup', 'Select a goal or category.']
      ];
      if (form.elements.namedItem('customizedOptionId')) requiredSelections.push(['customizedOptionId', 'customizedOptionGroup', 'Select a signup option.']);
      if (form.elements.namedItem('registrationPackageId')) requiredSelections.push(['registrationPackageId', 'registrationPackageGroup', 'Select a registration package.']);
      requiredSelections.forEach(([name, id, message]) => {
        if (!fieldValue(name)) errors.push({ id, message });
      });

      if (orderMerch?.checked && !chosenPackageId()) errors.push({ id: 'merchPackageId', message: 'Choose a merch item.' });
      const packageOption = getSelectionSummary().packageOption;
      if (packageOption?.shirtSizes?.length && !fieldValue('packageShirtSize')) {
        errors.push({ id: 'packageShirtSize', message: 'Choose a shirt size.' });
      }
      if (packageOption?.isShipped) {
        SHIPPING_FIELDS.forEach(([name, message, pattern]) => {
          const value = fieldValue(name).trim();
          if (!value || (pattern && !pattern.test(value.replace(/[\s\-().]/g, '')))) errors.push({ id: name, message });
        });
      }

      const emergencyFields = document.querySelector('[data-emergency-contact-fields]');
      if (emergencyFields && !emergencyFields.hidden) {
        if (!fieldValue('emergencyContactName').trim()) errors.push({ id: 'emergencyContactName', message: 'Enter an emergency contact name.' });
        if (!fieldValue('emergencyContactNumber').trim()) errors.push({ id: 'emergencyContactNumber', message: 'Enter an emergency contact number.' });
      }

      if (!waiverAccepted?.checked) errors.push({ id: 'waiverAccepted', message: 'Read and accept the event waiver.' });
      const signature = document.getElementById('waiverSignature');
      if (!signature?.value.trim()) errors.push({ id: 'waiverSignature', message: 'Enter your digital signature.' });
      else if (expectedSignatureName && normalizeName(signature.value) !== normalizeName(expectedSignatureName)) {
        errors.push({ id: 'waiverSignature', message: 'Your signature must exactly match your full account name.' });
      }
      return errors;
    };

    const clearClientErrors = () => {
      form.querySelectorAll('.registration-client-field-error').forEach((message) => message.remove());
      form.querySelectorAll('.registration-motion-invalid').forEach((field) => field.classList.remove('registration-motion-invalid'));
      form.querySelectorAll('[aria-invalid="true"]').forEach((field) => field.setAttribute('aria-invalid', 'false'));
      form.querySelectorAll('[aria-describedby]').forEach((field) => {
        const describedBy = String(field.getAttribute('aria-describedby') || '')
          .split(/\s+/)
          .filter((id) => id && !id.startsWith('registrationClientError-'));
        if (describedBy.length) field.setAttribute('aria-describedby', describedBy.join(' '));
        else field.removeAttribute('aria-describedby');
      });
    };

    const showClientErrors = (errors) => {
      clearClientErrors();
      let firstInvalidField = null;
      const hasWaiverAcceptanceError = errors.some((error) => error.id === 'waiverAccepted');
      const hasWaiverSignatureError = errors.some((error) => error.id === 'waiverSignature');
      if (hasWaiverAcceptanceError) setWaiverValidationLock(true);
      if ((hasWaiverAcceptanceError || hasWaiverSignatureError) && waiverDetails) waiverDetails.open = true;
      errors.forEach((error) => {
        const target = document.getElementById(error.id);
        if (!target) return;
        const invalidField = target?.matches('input, select') ? target : target?.querySelector('input:not([disabled]), select:not([disabled])');
        if (!firstInvalidField && invalidField) firstInvalidField = invalidField;
        invalidField?.setAttribute('aria-invalid', 'true');
        const message = document.createElement('small');
        const messageId = `registrationClientError-${error.id}`;
        message.id = messageId;
        message.className = 'error-text registration-client-field-error';
        message.setAttribute('role', 'alert');
        message.textContent = error.message;

        if (error.id === 'waiverAccepted') {
          const checkboxLabel = target.closest('label');
          if (checkboxLabel) checkboxLabel.insertAdjacentElement('afterend', message);
          else target.parentElement?.appendChild(message);
        } else {
          const messageContainer = target.matches('fieldset') ? target : target.closest('.form-group') || target.parentElement;
          messageContainer?.appendChild(message);
        }

        if (invalidField) {
          const describedBy = new Set(String(invalidField.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
          describedBy.add(messageId);
          invalidField.setAttribute('aria-describedby', Array.from(describedBy).join(' '));
        }
      });
      if (firstInvalidField) {
        const motionTarget = firstInvalidField.closest('.form-group, fieldset, .registration-choice-group') || firstInvalidField;
        motionTarget.classList.remove('registration-motion-invalid');
        void motionTarget.offsetWidth;
        motionTarget.classList.add('registration-motion-invalid');
        motionTarget.addEventListener('animationend', () => motionTarget.classList.remove('registration-motion-invalid'), { once: true });
        firstInvalidField.focus({ preventScroll: true });
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        firstInvalidField.scrollIntoView?.({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      }
    };

    // Size and address are asked for only when the chosen package needs them.
    const updatePackageFields = () => {
      const packageOption = getSelectionSummary().packageOption;
      const sizes = packageOption?.shirtSizes || [];
      orderMerch?.setAttribute('aria-expanded', String(orderMerch.checked));
      document.querySelectorAll('[data-merch-details]').forEach((details) => {
        details.hidden = details.dataset.merchDetails !== packageOption?.id;
      });
      const sizeField = document.querySelector('[data-package-size]');
      const sizeSelect = document.getElementById('packageShirtSize');
      if (sizeField) sizeField.hidden = !sizes.length;
      if (sizeSelect) {
        Array.from(sizeSelect.options).forEach((option) => {
          if (!option.value) return;
          const isOffered = sizes.includes(option.value);
          option.hidden = !isOffered;
          option.disabled = !isOffered;
          if (!isOffered && option.selected) sizeSelect.value = '';
        });
      }
      const shippingGroup = document.querySelector('[data-package-shipping]');
      if (shippingGroup) shippingGroup.hidden = !packageOption?.isShipped;
    };

    const updateEmergencyContactVisibility = () => {
      const emergencyFields = document.querySelector('[data-emergency-contact-fields]');
      const isVirtual = fieldValue('participationMode').trim().toLowerCase() === 'virtual';
      if (emergencyFields) emergencyFields.hidden = isVirtual;
    };

    // The tracking-app field is optional. "Other" reveals its own text box, and
    // "Not sure yet" is exclusive: it is an answer on its own, not a qualifier.
    const trackingAppsGroup = document.querySelector('[data-tracking-apps]');
    const trackingAppOther = trackingAppsGroup?.querySelector('[data-tracking-app-other]') || null;
    const trackingAppOtherInput = document.getElementById('preferredTrackingAppOther');

    const trackingAppBoxes = () => Array.from(
      trackingAppsGroup?.querySelectorAll('[data-tracking-app-choice]') || []
    );

    const updateTrackingAppVisibility = () => {
      if (!trackingAppsGroup || !trackingAppOther) return;
      const otherChecked = Boolean(
        trackingAppsGroup.querySelector('[data-tracking-app-choice="other"]')?.checked
      );
      trackingAppOther.hidden = !otherChecked;
      if (!otherChecked && trackingAppOtherInput) trackingAppOtherInput.value = '';
    };

    const applyTrackingAppExclusivity = (changed) => {
      if (!trackingAppsGroup || !changed?.checked) return;
      const isUndecided = changed.dataset.trackingAppChoice === 'undecided';
      trackingAppBoxes().forEach((box) => {
        if (box === changed) return;
        const boxIsUndecided = box.dataset.trackingAppChoice === 'undecided';
        if (isUndecided || boxIsUndecided) box.checked = false;
      });
    };

    trackingAppsGroup?.addEventListener('change', (event) => {
      const changed = event.target.closest('[data-tracking-app-choice]');
      if (!changed) return;
      applyTrackingAppExclusivity(changed);
      updateTrackingAppVisibility();
    });

    form.addEventListener('input', () => {
      updateReview();
      clearClientErrors();
    });
    form.addEventListener('change', () => {
      if (waiverAccepted?.checked) setWaiverValidationLock(false);
      else if (waiverMustRemainOpen && waiverDetails) waiverDetails.open = true;
      updateEmergencyContactVisibility();
      updatePackageFields();
      updateReview();
      clearClientErrors();
    });

    waiverSummary?.addEventListener('click', (event) => {
      if (!waiverMustRemainOpen || waiverAccepted?.checked) return;
      event.preventDefault();
      waiverDetails.open = true;
    });

    waiverSummary?.addEventListener('keydown', (event) => {
      if (!waiverMustRemainOpen || waiverAccepted?.checked || !['Enter', ' ', 'Spacebar'].includes(event.key)) return;
      event.preventDefault();
      waiverDetails.open = true;
    });

    waiverDetails?.addEventListener('toggle', () => {
      if (waiverMustRemainOpen && !waiverAccepted?.checked && !waiverDetails.open) waiverDetails.open = true;
    });

    form.addEventListener('submit', (event) => {
      if (allowFinalSubmit) {
        if (isSubmitting) {
          event.preventDefault();
          return;
        }
        isSubmitting = true;
        if (confirmButton) {
          confirmButton.disabled = true;
          confirmButton.setAttribute('aria-busy', 'true');
          confirmButton.textContent = 'Registering…';
        }
        if (reviewButton) reviewButton.disabled = true;
        form.dispatchEvent(new CustomEvent('registration:confirmed-submit'));
        return;
      }

      event.preventDefault();
      const errors = getClientErrors();
      if (errors.length) {
        showClientErrors(errors);
        return;
      }
      updateReview();
      if (dialog && typeof dialog.showModal === 'function') {
        dialog.showModal();
        window.lucide?.createIcons?.({ root: dialog });
        confirmButton?.focus();
      } else {
        allowFinalSubmit = true;
        form.requestSubmit();
      }
    });

    confirmButton?.addEventListener('click', () => {
      if (isSubmitting) return;
      allowFinalSubmit = true;
      dialog?.close();
      form.requestSubmit();
    });

    dialog?.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });

    updateEmergencyContactVisibility();
    updatePackageFields();
    updateTrackingAppVisibility();
    updateReview();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady, { once: true });
  else onReady();
})();
