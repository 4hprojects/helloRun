// The shared skip link (layouts/nav.ejs) targets #main-content. Most pages have a <main>
// without that id, so give the first one the id and make it focusable.
function initSkipLinkTarget() {
  let target = document.getElementById('main-content');
  if (!target) {
    target = document.querySelector('main');
    if (!target) return;
    target.id = 'main-content';
  }
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
}

// Account menu (layouts/nav.ejs): a disclosure button on desktop. Marking it ready
// lets CSS hide the panel until it is opened; without JS the panel stays visible.
function initAccountMenu() {
  const root = document.querySelector('[data-account-menu]');
  if (!root || root.dataset.accountReady === '1') return;
  const toggle = root.querySelector('[data-account-toggle]');
  const panel = root.querySelector('[data-account-panel]');
  if (!toggle || !panel) return;
  root.dataset.accountReady = '1';

  const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
  const setOpen = (open, { returnFocus = false } = {}) => {
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.classList.toggle('is-open', open);
    if (!open && returnFocus) toggle.focus();
  };
  const firstItem = () => Array.from(panel.querySelectorAll('a, button'))
    .find((el) => !el.disabled && el.offsetParent !== null) || null;

  toggle.addEventListener('click', () => {
    const open = !isOpen();
    setOpen(open);
    if (open) {
      const item = firstItem();
      if (item) item.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (isOpen() && !root.contains(event.target)) setOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isOpen()) setOpen(false, { returnFocus: true });
  });

  root.addEventListener('focusout', (event) => {
    if (isOpen() && event.relatedTarget && !root.contains(event.relatedTarget)) setOpen(false);
  });

  // Choosing an item (install, link, or a form button) closes the panel.
  panel.addEventListener('click', (event) => {
    if (event.target.closest('a, button')) setOpen(false);
  });
}

// Mobile menu toggle
function initMainUi() {
  const menuToggle = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  const runProofCallouts = Array.from(document.querySelectorAll('[data-nav-run-proof-callout]'));
  const backToTopBtn = document.getElementById('globalBackToTopBtn');
  const eventCarousels = Array.from(document.querySelectorAll('[data-event-carousel]'));
  const globalFlash = document.querySelector('[data-global-flash]');

  initSkipLinkTarget();
  initAccountMenu();
  initDeclarativeBehaviors();
  initHighRiskConfirmations();
  initAdminPrivilegeAffordances();
  initOperationalFilterTools();
  initRegistrationDrafts();
  initMobileOperationalTables();
  initOnsiteFieldMode();
  initWorkspaceDrafts();
  initOrganizerBreadcrumbs();

  if (globalFlash) {
    const dismiss = globalFlash.querySelector('[data-dismiss-global-flash]');
    if (dismiss) dismiss.addEventListener('click', () => globalFlash.remove());
  }

  runProofCallouts.forEach((callout) => {
    if (callout.dataset.navRunProofCalloutInitialized === '1') return;
    callout.dataset.navRunProofCalloutInitialized = '1';
    window.setTimeout(() => {
      callout.classList.add('is-dismissed');
    }, 7000);
  });

  if (menuToggle && menuToggle.dataset.navInitialized !== '1') {
    menuToggle.dataset.navInitialized = '1';
  } else if (menuToggle) {
    return;
  }
  
  if (menuToggle && navLinks) {
    navLinks.dataset.navReady = '1';
    const getFocusable = () =>
      Array.from(navLinks.querySelectorAll('a, button, [tabindex]:not([tabindex="-1"])'))
        .filter((el) => !el.disabled && el.offsetParent !== null);

    const firstFocusableLink = () => getFocusable()[0] || null;

    const syncToggleIcon = (isOpen) => {
      // Lucide replaces <i> with <svg> on page load, so query for either
      const existing = menuToggle.querySelector('i, svg');
      if (!existing) return;
      const newIcon = document.createElement('i');
      newIcon.setAttribute('data-lucide', isOpen ? 'x' : 'menu');
      existing.replaceWith(newIcon);
      // Use root to limit re-render to the toggle button only
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons({ root: menuToggle });
      }
    };

    const openMenu = () => {
      navLinks.classList.add('active');
      menuToggle.setAttribute('aria-expanded', 'true');
      menuToggle.setAttribute('aria-label', 'Close navigation menu');
      syncToggleIcon(true);
    };

    const closeMenu = ({ returnFocus = false } = {}) => {
      navLinks.classList.remove('active');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'Open navigation menu');
      syncToggleIcon(false);

      if (returnFocus) {
        menuToggle.focus();
      }
    };

    menuToggle.addEventListener('click', function() {
      const isOpen = navLinks.classList.contains('active');
      if (isOpen) {
        closeMenu();
        return;
      }

      openMenu();
      const firstLink = firstFocusableLink();
      if (firstLink) {
        firstLink.focus();
      }
    });
    
    // Close menu when clicking outside
    document.addEventListener('click', function(event) {
      const eventPath = typeof event.composedPath === 'function' ? event.composedPath() : [];
      const clickInsideNav = eventPath.includes(menuToggle)
        || eventPath.includes(navLinks)
        || Boolean(event.target.closest('.nav-container'));

      if (!clickInsideNav && navLinks.classList.contains('active')) {
        closeMenu();
      }
    });

    navLinks.addEventListener('click', function(event) {
      if (!event.target.closest('a') || !navLinks.classList.contains('active')) return;
      closeMenu();
    });

    // Focus trap: Tab cycles within the open menu; Escape closes it
    document.addEventListener('keydown', function(event) {
      if (!navLinks.classList.contains('active')) return;

      if (event.key === 'Escape') {
        closeMenu({ returnFocus: true });
        return;
      }

      if (event.key === 'Tab') {
        const focusable = getFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey) {
          if (document.activeElement === first) {
            event.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    });

    // Match CSS nav breakpoint: max-width: 900px means >=901px is desktop.
    window.addEventListener('resize', function() {
      if (window.innerWidth >= 901 && navLinks.classList.contains('active')) {
        closeMenu();
      }
    });
  }

  if (backToTopBtn) {
    const toggleBackToTop = () => {
      if (window.scrollY > 300) {
        backToTopBtn.classList.add('visible');
      } else {
        backToTopBtn.classList.remove('visible');
      }
    };

    window.addEventListener('scroll', toggleBackToTop, { passive: true });
    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    toggleBackToTop();
  }

  eventCarousels.forEach(initEventCarousel);
  document.querySelectorAll('[data-leaderboard-carousel]').forEach(initLeaderboardCarousel);
  document.querySelectorAll('[data-my-standings]').forEach(initMyStandings);
  document.querySelectorAll('[data-my-card-standings]').forEach(initMyCardStandings);
}

function initRegistrationDrafts() {
  const form = document.getElementById('eventRegisterForm');
  if (!form || !window.localStorage || !window.HelloRunPrivacy?.functional) return;
  const key = `helloRun:registrationDraft:${window.location.pathname}`;
  const maxAge = 7 * 24 * 60 * 60 * 1000;
  const allowedDraftFields = new Set([
    'participationMode',
    'raceDistance',
    'customizedOptionId',
    'registrationPackageId',
    'orderMerch',
    'merchPackageId',
    'addOnProductIds'
  ]);
  const safeFields = () => Array.from(form.elements).filter((field) => (
    field.name
    && allowedDraftFields.has(field.name)
    && field.type !== 'file'
    && field.type !== 'password'
    && field.type !== 'hidden'
    && !field.disabled
  ));
  try {
    const draft = JSON.parse(window.localStorage.getItem(key) || 'null');
    if (draft && Date.now() - Number(draft.savedAt || 0) <= maxAge) {
      safeFields().forEach((field) => {
        if (!(field.name in draft.values)) return;
        if (field.type === 'checkbox' || field.type === 'radio') field.checked = Array.isArray(draft.values[field.name]) ? draft.values[field.name].includes(field.value) : draft.values[field.name] === field.value;
        else field.value = draft.values[field.name];
        field.dispatchEvent(new Event('change', { bubbles: true }));
      });
      const note = document.createElement('div');
      note.className = 'page-message page-message-info registration-draft-note';
      note.textContent = `Draft restored from ${new Date(draft.savedAt).toLocaleString()}. Uploaded files and sensitive fields are never saved.`;
      form.prepend(note);
    } else if (draft) window.localStorage.removeItem(key);
  } catch (_) { window.localStorage.removeItem(key); }
  let timer;
  form.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const values = {};
      safeFields().forEach((field) => {
        if (field.type === 'checkbox') { values[field.name] = values[field.name] || []; if (field.checked) values[field.name].push(field.value); }
        else if (field.type !== 'radio' || field.checked) values[field.name] = field.value;
      });
      window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), values }));
    }, 350);
  });
  form.addEventListener('registration:confirmed-submit', () => window.localStorage.removeItem(key));
}

function initMobileOperationalTables() {
  document.querySelectorAll('table.admin-table, table.registrants-table, table.communication-retries-table').forEach((table) => {
    const labels = Array.from(table.querySelectorAll('thead th')).map((cell) => cell.textContent.trim());
    table.classList.add('mobile-card-table');
    table.querySelectorAll('tbody tr').forEach((row) => Array.from(row.children).forEach((cell, index) => {
      if (labels[index]) cell.dataset.label = labels[index];
    }));
  });
}

function initOnsiteFieldMode() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('fieldMode') !== '1') return;
  document.body.classList.add('onsite-field-mode');
  const status = document.createElement('div');
  status.className = 'field-sync-status';
  status.setAttribute('role', 'status');
  const refresh = () => { status.textContent = navigator.onLine ? 'Online · actions sync immediately' : 'Offline · actions are paused to prevent duplicate check-ins'; status.classList.toggle('is-offline', !navigator.onLine); };
  refresh(); window.addEventListener('online', refresh); window.addEventListener('offline', refresh);
  document.body.appendChild(status);
  document.querySelectorAll('form').forEach((form) => form.addEventListener('submit', (event) => {
    if (!navigator.onLine) { event.preventDefault(); refresh(); status.focus(); return; }
    form.querySelectorAll('button[type="submit"]').forEach((button) => { button.disabled = true; button.textContent = 'Saving…'; });
  }));
}

async function initWorkspaceDrafts() {
  const form = document.querySelector('form.create-event-form, form.policy-editor-form');
  if (!form || !window.localStorage || !window.HelloRunPrivacy?.functional) return;
  const kind = form.classList.contains('policy-editor-form') ? 'policy' : 'event';
  const key = `helloRun:${kind}WorkspaceDraft:${window.location.pathname}`;
  const fields = () => Array.from(form.elements).filter((field) => field.name && field.name !== '_csrf' && field.type !== 'file' && field.type !== 'password' && !field.disabled);
  let timer;
  const status = document.createElement('p');
  status.className = 'workspace-autosave-status';
  status.setAttribute('role', 'status');
  status.textContent = 'Changes are saved locally while you work. Uploaded files require an explicit save.';
  form.prepend(status);
  try {
    const draft = JSON.parse(window.localStorage.getItem(key) || 'null');
    const shouldRestore = draft && Date.now() - Number(draft.savedAt || 0) < 7 * 24 * 60 * 60 * 1000
      ? await window.helloRunConfirm({
        title: `Restore ${kind} draft?`,
        target: `Draft saved ${new Date(draft.savedAt).toLocaleString()}`,
        impact: 'Replaces the current unsaved field values with the local draft.',
        reversibility: 'You can still edit every restored field before saving.',
        privilege: 'This browser profile',
        confirmLabel: 'Restore draft'
      })
      : false;
    if (shouldRestore) {
      fields().forEach((field) => {
        const value = draft.values[field.name]; if (value === undefined) return;
        if (field.type === 'checkbox' || field.type === 'radio') field.checked = Array.isArray(value) ? value.includes(field.value) : value === field.value;
        else field.value = value;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      });
      status.textContent = 'Local draft restored. Review readiness and reselect any upload before saving.';
    }
  } catch (_) { window.localStorage.removeItem(key); }
  form.addEventListener('input', () => {
    status.textContent = 'Unsaved changes…'; clearTimeout(timer);
    timer = setTimeout(() => {
      const values = {};
      fields().forEach((field) => {
        if (field.type === 'checkbox') { values[field.name] = values[field.name] || []; if (field.checked) values[field.name].push(field.value); }
        else if (field.type !== 'radio' || field.checked) values[field.name] = field.value;
      });
      try { window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), values })); status.textContent = `Local draft saved at ${new Date().toLocaleTimeString()}.`; } catch (_) { status.textContent = 'Local autosave unavailable. Use Save Draft.'; }
    }, 500);
  });
  form.addEventListener('submit', () => window.localStorage.removeItem(key));
}

function initOrganizerBreadcrumbs() {
  const match = window.location.pathname.match(/^\/organizer\/events\/([^/]+)(?:\/(.*))?$/);
  if (!match) return;
  const main = document.querySelector('main');
  if (!main || main.querySelector('.organizer-workspace-breadcrumbs')) return;
  const trail = document.createElement('nav');
  trail.className = 'organizer-workspace-breadcrumbs';
  trail.setAttribute('aria-label', 'Event workspace breadcrumb');
  const eventHref = `/organizer/events/${encodeURIComponent(match[1])}`;
  const section = String(match[2] || '').split('/')[0].replaceAll('-', ' ');
  trail.innerHTML = `<a href="/organizer/dashboard">Organizer</a><span>/</span><a href="/organizer/events">Events</a><span>/</span><a href="${eventHref}">Event workspace</a>${section ? `<span>/</span><span aria-current="page">${section}</span>` : ''}`;
  main.prepend(trail);
}

function initOperationalFilterTools() {
  if (!/^\/(admin|organizer)(\/|$)/.test(window.location.pathname)) return;
  const form = document.querySelector('form.admin-filters[method="GET"], form.filter-bar[method="GET"]');
  if (!form) return;
  const params = new URLSearchParams(window.location.search);
  ['type', 'msg'].forEach((key) => params.delete(key));
  const entries = Array.from(params.entries()).filter(([, value]) => String(value).trim() && value !== 'all' && value !== '1');
  const tools = document.createElement('div');
  tools.className = 'operational-filter-tools';
  tools.setAttribute('aria-label', 'Applied filters and saved view');

  const chips = document.createElement('div');
  chips.className = 'operational-filter-chips';
  if (entries.length) {
    entries.forEach(([key, value]) => {
      const link = document.createElement('a');
      const next = new URLSearchParams(params);
      next.delete(key);
      link.href = window.location.pathname + (next.toString() ? '?' + next.toString() : '');
      link.className = 'operational-filter-chip';
      link.textContent = key.replace(/([A-Z])|_/g, ' $1').trim() + ': ' + value + ' ×';
      link.setAttribute('aria-label', `Remove ${key} filter`);
      chips.appendChild(link);
    });
  } else {
    const empty = document.createElement('span');
    empty.className = 'operational-filter-empty';
    empty.textContent = 'No filters applied';
    chips.appendChild(empty);
  }
  tools.appendChild(chips);

  const storageKey = `helloRun:operationalView:${window.location.pathname}`;
  const canStorePreferences = Boolean(window.HelloRunPrivacy?.functional && window.localStorage && window.sessionStorage);
  const actions = document.createElement('div');
  actions.className = 'operational-filter-actions';
  if (canStorePreferences) {
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'btn btn-sm btn-secondary';
    save.textContent = 'Save This View';
    save.addEventListener('click', () => {
      window.localStorage.setItem(storageKey, params.toString());
      save.textContent = 'View Saved';
    });
    actions.appendChild(save);
    const saved = window.localStorage.getItem(storageKey);
    if (saved !== null) {
      const open = document.createElement('a');
      open.className = 'btn btn-sm btn-secondary';
      open.href = window.location.pathname + (saved ? '?' + saved : '');
      open.textContent = 'Open Saved View';
      actions.appendChild(open);
    }
  }
  tools.appendChild(actions);
  form.insertAdjacentElement('afterend', tools);

  const scrollKey = `helloRun:queueScroll:${window.location.pathname}${window.location.search}`;
  const savedScroll = canStorePreferences ? Number(window.sessionStorage.getItem(scrollKey) || 0) : 0;
  if (savedScroll > 0) window.requestAnimationFrame(() => window.scrollTo({ top: savedScroll, behavior: 'auto' }));
  document.querySelectorAll('a[href]').forEach((link) => {
    if (!link.closest('table, .payment-proof-review-list, .review-queue-list, .admin-list')) return;
    const url = new URL(link.href, window.location.origin);
    if (url.origin === window.location.origin && !url.searchParams.has('returnTo')) {
      url.searchParams.set('returnTo', window.location.pathname + window.location.search);
      link.href = url.pathname + url.search + url.hash;
    }
    if (canStorePreferences) link.addEventListener('click', () => window.sessionStorage.setItem(scrollKey, String(window.scrollY)));
  });
}

function getSafeOperationalReturnPath() {
  const value = new URLSearchParams(window.location.search).get('returnTo') || '';
  if (!value.startsWith('/') || value.startsWith('//') || /[\r\n]/.test(value)) return '';
  return value;
}

function initAdminPrivilegeAffordances() {
  const adminMarker = document.querySelector('[data-admin-tier]');
  if (!adminMarker || adminMarker.dataset.adminTier !== 'support') return;

  const fullAdminPatterns = [
    /^\/admin\/(?:analytics|users|audit)\/export\.(?:csv|xlsx)$/,
    /^\/admin\/users(?:\/[^/]+)?\/delete$/,
    /^\/admin\/users\/test-fixtures\/purge$/,
    /^\/admin\/events\/(?:bulk-delete|test-data\/purge)$/,
    /^\/admin\/events\/[^/]+\/delete$/,
    /^\/admin\/communications\/(?:settings|events\/[^/]+|test-email)$/,
    /^\/admin\/(?:homepage-carousel|ads|promote)$/,
    /^\/admin\/submissions\/[^/]+\/correct$/,
    /^\/admin\/(?:privacy-policy|terms-and-conditions|cookie-policy|data-usage-policy|refund-and-cancellation-policy|organiser-terms|community-guidelines|acceptable-use-policy)\/[^/]+\/publish$/
  ];
  const isRestricted = (value) => {
    try {
      const url = new URL(value, window.location.origin);
      return url.origin === window.location.origin && fullAdminPatterns.some((pattern) => pattern.test(url.pathname));
    } catch (_) {
      return false;
    }
  };

  const lock = (element) => {
    if (element.dataset.fullAdminLocked === '1') return;
    element.dataset.fullAdminLocked = '1';
    element.classList.add('full-admin-locked');
    element.setAttribute('aria-disabled', 'true');
    element.setAttribute('title', 'Requires full admin access');
    if ('disabled' in element) element.disabled = true;
    if (element.tagName === 'A') {
      element.addEventListener('click', (event) => event.preventDefault());
    }
  };

  document.querySelectorAll('a[href]').forEach((link) => {
    if (isRestricted(link.getAttribute('href'))) lock(link);
  });
  document.querySelectorAll('form[action]').forEach((form) => {
    if (!isRestricted(form.getAttribute('action'))) return;
    form.querySelectorAll('button[type="submit"], input[type="submit"]').forEach(lock);
    if (!form.querySelector('.full-admin-requirement')) {
      const note = document.createElement('p');
      note.className = 'full-admin-requirement';
      note.textContent = 'Requires full admin access. Support administrators can review this information but cannot submit this action.';
      form.appendChild(note);
    }
  });
  document.querySelectorAll('button[formaction]').forEach((button) => {
    if (isRestricted(button.getAttribute('formaction'))) lock(button);
  });
}

function initHighRiskConfirmations() {
  const forms = Array.from(new Set([
    ...document.querySelectorAll('form[data-high-risk-confirm]'),
    ...Array.from(document.querySelectorAll('[type="submit"][data-high-risk-confirm]')).map((button) => button.form).filter(Boolean)
  ]));
  let modal = document.getElementById('highRiskConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'highRiskConfirmModal';
    modal.className = 'high-risk-confirm-backdrop';
    modal.hidden = true;
    modal.innerHTML = [
      '<div class="high-risk-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="highRiskConfirmTitle" tabindex="-1">',
      '<p class="high-risk-confirm-kicker">Review this action</p>',
      '<h2 id="highRiskConfirmTitle">Confirm action</h2>',
      '<dl class="high-risk-confirm-summary">',
      '<div><dt>Target</dt><dd data-confirm-target></dd></div>',
      '<div><dt>Impact</dt><dd data-confirm-impact></dd></div>',
      '<div><dt>Reversibility</dt><dd data-confirm-reversibility></dd></div>',
      '<div><dt>Required access</dt><dd data-confirm-privilege></dd></div>',
      '</dl>',
      '<p class="high-risk-confirm-warning" data-confirm-warning></p>',
      '<div class="high-risk-confirm-actions">',
      '<button type="button" class="btn btn-secondary" data-confirm-cancel>Cancel</button>',
      '<button type="button" class="btn btn-danger" data-confirm-proceed>Confirm action</button>',
      '</div>',
      '</div>'
    ].join('');
    document.body.appendChild(modal);
  }

  if (modal.dataset.initialized === '1') return;
  modal.dataset.initialized = '1';
  const dialog = modal.querySelector('.high-risk-confirm-dialog');
  const title = modal.querySelector('#highRiskConfirmTitle');
  const target = modal.querySelector('[data-confirm-target]');
  const impact = modal.querySelector('[data-confirm-impact]');
  const reversibility = modal.querySelector('[data-confirm-reversibility]');
  const privilege = modal.querySelector('[data-confirm-privilege]');
  const warning = modal.querySelector('[data-confirm-warning]');
  const cancel = modal.querySelector('[data-confirm-cancel]');
  const proceed = modal.querySelector('[data-confirm-proceed]');
  let activeForm = null;
  let activeTrigger = null;
  let activeResolve = null;

  const close = (confirmed = false) => {
    modal.hidden = true;
    document.body.classList.remove('high-risk-confirm-open');
    if (activeTrigger) activeTrigger.focus();
    if (activeResolve) activeResolve(confirmed);
    activeForm = null;
    activeTrigger = null;
    activeResolve = null;
  };

  window.helloRunConfirm = (options = {}, trigger = document.activeElement) => new Promise((resolve) => {
    activeResolve = resolve;
    const source = { dataset: {
      confirmTitle: options.title,
      confirmTarget: options.target,
      confirmImpact: options.impact || options.message,
      confirmReversibility: options.reversibility,
      confirmPrivilege: options.privilege,
      confirmWarning: options.warning,
      confirmButton: options.confirmLabel
    } };
    open(source, trigger);
    activeForm = null;
  });

  const open = (form, trigger) => {
    const source = trigger?.matches?.('[data-high-risk-confirm]') ? trigger : form;
    activeForm = form;
    activeTrigger = trigger || form.querySelector('[type="submit"]');
    title.textContent = source.dataset.confirmTitle || 'Confirm action';
    target.textContent = source.dataset.confirmTarget || 'Selected record';
    impact.textContent = source.dataset.confirmImpact || 'This changes platform data and may notify affected users.';
    reversibility.textContent = source.dataset.confirmReversibility || 'Review the result after completion.';
    privilege.textContent = source.dataset.confirmPrivilege || 'Administrator';
    warning.textContent = source.dataset.confirmWarning || 'Confirm the target and impact before continuing.';
    proceed.textContent = source.dataset.confirmButton || 'Confirm action';
    proceed.disabled = false;
    modal.hidden = false;
    document.body.classList.add('high-risk-confirm-open');
    dialog.focus();
  };

  forms.forEach((form) => {
    if (form.dataset.highRiskInitialized === '1') return;
    form.dataset.highRiskInitialized = '1';
    form.addEventListener('submit', (event) => {
      if (form.dataset.highRiskConfirmed === '1') return;
      if (event.submitter?.matches?.('[data-skip-high-risk-confirm]')) return;
      const triggerRequiresConfirm = event.submitter?.matches?.('[data-high-risk-confirm]');
      if (!form.matches('[data-high-risk-confirm]') && !triggerRequiresConfirm) return;
      if (!form.reportValidity()) return;
      event.preventDefault();
      open(form, event.submitter);
    });
  });

  cancel.addEventListener('click', () => close(false));
  proceed.addEventListener('click', () => {
    if (!activeForm) {
      close(true);
      return;
    }
    const form = activeForm;
    const submitter = activeTrigger?.matches?.('[type="submit"]') ? activeTrigger : null;
    form.dataset.highRiskConfirmed = '1';
    proceed.disabled = true;
    proceed.textContent = 'Submitting...';
    close(true);
    form.requestSubmit(submitter || undefined);
  });
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close(false);
  });
  modal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(false);
    if (event.key === 'Tab') {
      const focusable = [cancel, proceed].filter((item) => !item.disabled);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

function initDeclarativeBehaviors() {
  let toast = document.getElementById('globalActionToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'globalActionToast';
    toast.className = 'inline-action-toast';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    toast.hidden = true;
    document.body.appendChild(toast);
  }
  let toastTimer;
  window.helloRunToast = (message, tone = 'error') => {
    window.clearTimeout(toastTimer);
    toast.textContent = String(message || 'Action failed.');
    toast.dataset.tone = tone;
    toast.hidden = false;
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 6000);
  };

  window.helloRunPrompt = (options = {}, trigger = document.activeElement) => new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'high-risk-confirm-backdrop';
    backdrop.innerHTML = [
      '<div class="high-risk-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="helloRunPromptTitle" tabindex="-1">',
      '<h2 id="helloRunPromptTitle"></h2>',
      '<label><span data-prompt-label></span><textarea rows="4" maxlength="500" data-prompt-input></textarea></label>',
      '<div class="high-risk-confirm-actions">',
      '<button type="button" class="btn btn-secondary" data-prompt-cancel>Cancel</button>',
      '<button type="button" class="btn btn-primary" data-prompt-submit>Continue</button>',
      '</div></div>'
    ].join('');
    document.body.appendChild(backdrop);
    document.body.classList.add('high-risk-confirm-open');
    const dialog = backdrop.querySelector('[role="dialog"]');
    const input = backdrop.querySelector('[data-prompt-input]');
    const cancel = backdrop.querySelector('[data-prompt-cancel]');
    const submit = backdrop.querySelector('[data-prompt-submit]');
    backdrop.querySelector('#helloRunPromptTitle').textContent = options.title || 'Add a note';
    backdrop.querySelector('[data-prompt-label]').textContent = options.label || 'Optional note';
    input.value = options.value || '';
    input.required = options.required === true;
    submit.textContent = options.confirmLabel || 'Continue';
    const close = (value) => {
      backdrop.remove();
      document.body.classList.remove('high-risk-confirm-open');
      trigger?.focus?.();
      resolve(value);
    };
    cancel.addEventListener('click', () => close(null));
    submit.addEventListener('click', () => {
      if (!input.reportValidity()) return;
      close(input.value.trim());
    });
    backdrop.addEventListener('click', (event) => { if (event.target === backdrop) close(null); });
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close(null);
      if (event.key === 'Tab') {
        const focusable = [input, cancel, submit];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    input.focus();
  });

  document.querySelectorAll('[data-auto-submit]').forEach((control) => {
    if (control.dataset.autoSubmitInitialized === '1') return;
    control.dataset.autoSubmitInitialized = '1';
    control.addEventListener('change', () => control.form?.requestSubmit());
  });
  document.querySelectorAll('img[data-fallback-src], img[data-hide-on-error]').forEach((image) => {
    if (image.dataset.errorFallbackInitialized === '1') return;
    image.dataset.errorFallbackInitialized = '1';
    image.addEventListener('error', () => {
      const fallback = String(image.dataset.fallbackSrc || '').trim();
      if (fallback && image.src !== new URL(fallback, window.location.href).href) {
        image.src = fallback;
      } else {
        image.hidden = true;
      }
    });
  });
}

function initEventCarousel(carousel) {
  if (!carousel || carousel.dataset.carouselInitialized === '1') return;
  carousel.dataset.carouselInitialized = '1';

  const track = carousel.querySelector('[data-carousel-track]');
  const prevBtn = carousel.parentElement?.querySelector('[data-carousel-prev]');
  const nextBtn = carousel.parentElement?.querySelector('[data-carousel-next]');
  const dotsWrap = carousel.parentElement?.querySelector('[data-carousel-dots]');
  const controls = carousel.parentElement?.querySelector('[data-carousel-controls]');
  const status = carousel.parentElement?.querySelector('[data-carousel-status]');
  const cards = Array.from(track?.querySelectorAll('.featured-event-card') || []);
  const loops = carousel.dataset.carouselLoop !== '0';
  if (!track || !cards.length) return;

  const getStep = () => {
    const card = cards[0];
    const styles = window.getComputedStyle(track);
    const gap = Number.parseFloat(styles.columnGap || styles.gap || '0') || 0;
    return card.getBoundingClientRect().width + gap;
  };

  const getVisibleCount = () => Math.max(1, Math.round(track.clientWidth / Math.max(1, getStep())));
  const getPageCount = () => Math.max(1, Math.ceil(cards.length / getVisibleCount()));
  const getCurrentPage = () => {
    const lastPage = getPageCount() - 1;
    // A partly filled last page cannot scroll a full page width.
    if (lastPage > 0 && track.scrollLeft >= track.scrollWidth - track.clientWidth - 2) return lastPage;
    return Math.min(lastPage, Math.round(track.scrollLeft / Math.max(1, getStep() * getVisibleCount())));
  };

  const renderDots = () => {
    if (!dotsWrap) return;
    const pageCount = getPageCount();
    dotsWrap.innerHTML = '';
    if (pageCount <= 1) return;
    for (let index = 0; index < pageCount; index += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'featured-events-dot';
      dot.setAttribute('aria-label', `Show featured event page ${index + 1}`);
      dot.addEventListener('click', () => {
        track.scrollTo({ left: index * getStep() * getVisibleCount(), behavior: getScrollBehavior() });
      });
      dotsWrap.appendChild(dot);
    }
  };

  const getScrollBehavior = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  const updateState = () => {
    const page = getCurrentPage();
    const pageCount = getPageCount();
    if (controls) controls.hidden = pageCount <= 1;
    if (prevBtn) prevBtn.disabled = pageCount <= 1 || (!loops && page <= 0);
    if (nextBtn) nextBtn.disabled = pageCount <= 1 || (!loops && page >= pageCount - 1);
    if (dotsWrap) {
      Array.from(dotsWrap.children).forEach((dot, index) => {
        dot.setAttribute('aria-current', index === page ? 'true' : 'false');
      });
    }
    if (status && status.dataset.currentPage !== String(page)) {
      status.dataset.currentPage = String(page);
      status.textContent = `Featured events page ${page + 1} of ${pageCount}.`;
    }
  };

  const moveByPage = (direction) => {
    const pageCount = getPageCount();
    if (pageCount <= 1) return;
    const currentPage = getCurrentPage();
    const targetPage = loops
      ? (currentPage + direction + pageCount) % pageCount
      : Math.min(pageCount - 1, Math.max(0, currentPage + direction));
    const pageWidth = getStep() * getVisibleCount();
    track.scrollTo({ left: targetPage * pageWidth, behavior: getScrollBehavior() });
  };

  if (prevBtn) prevBtn.addEventListener('click', () => moveByPage(-1));
  if (nextBtn) nextBtn.addEventListener('click', () => moveByPage(1));
  track.addEventListener('scroll', () => window.requestAnimationFrame(updateState), { passive: true });
  window.addEventListener('resize', () => {
    renderDots();
    updateState();
  });

  renderDots();
  updateState();

  // Suppress browser native tooltips for badges to use custom CSS tooltips
  const badgesWithTooltip = document.querySelectorAll('.mode-badge[title]');
  badgesWithTooltip.forEach((badge) => {
    badge.addEventListener('mouseenter', function() {
      this.setAttribute('data-native-title', this.title);
      this.removeAttribute('title');
    });
    badge.addEventListener('mouseleave', function() {
      const nativeTitle = this.getAttribute('data-native-title');
      if (nativeTitle) {
        this.setAttribute('title', nativeTitle);
      }
    });
    // Restore title for keyboard/accessibility
    badge.addEventListener('focus', function() {
      this.setAttribute('data-native-title', this.title || '');
      this.removeAttribute('title');
    });
  });
}

// Adds the signed-in runner's own row to each homepage board. One request for all slides;
// a failure leaves the public standings as they are.
function initMyStandings(board) {
  if (board.dataset.standingsInitialized === '1') return;
  board.dataset.standingsInitialized = '1';
  loadMyStandings(board);
}

// `onSignedOut` runs when the session has ended since the page loaded.
function loadMyStandings(board, onSignedOut) {
  const slides = Array.from(board.querySelectorAll('[data-leaderboard-slide][data-event-slug]'));
  if (!slides.length) return;
  const events = slides.map((slide) => slide.dataset.eventSlug).join(',');

  fetch(`/api/leaderboard/my-standings?events=${encodeURIComponent(events)}`, {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin'
  })
    .then((response) => {
      if (response.status === 401) onSignedOut?.();
      return response.ok ? response.json() : null;
    })
    .then((data) => {
      (data?.standings || []).forEach((standing) => {
        const slide = slides.find((item) => item.dataset.eventSlug === standing.eventSlug);
        if (slide) renderMyStanding(slide, standing);
      });
    })
    .catch(() => {});
}

// Own rank on the leaderboard directory cards: one request, at most 20 cards (the API limit).
function initMyCardStandings(grid) {
  if (grid.dataset.standingsInitialized === '1') return;
  grid.dataset.standingsInitialized = '1';
  const cards = Array.from(grid.querySelectorAll('[data-event-slug]')).slice(0, 20);
  if (!cards.length) return;
  const events = cards.map((card) => card.dataset.eventSlug).join(',');

  fetch(`/api/leaderboard/my-standings?events=${encodeURIComponent(events)}`, {
    headers: { Accept: 'application/json' },
    credentials: 'same-origin'
  })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      (data?.standings || []).forEach((standing) => {
        const card = cards.find((item) => item.dataset.eventSlug === standing.eventSlug);
        const note = card?.querySelector('[data-my-standing-note]');
        if (!note) return;
        if (standing.state === 'ranked') {
          note.textContent = `Your rank: ${standing.own.rank} of ${standing.population} in ${standing.groupLabel}`;
        } else if (standing.state === 'pending') {
          note.textContent = 'Your entry is waiting for verification.';
        } else {
          return;
        }
        note.hidden = false;
      });
    })
    .catch(() => {});
}

function buildStandingRow(entry, isMine) {
  const row = document.createElement('tr');
  if (isMine) row.className = 'home-leaderboard-row-mine';
  const rankCell = document.createElement('td');
  rankCell.className = 'home-leaderboard-rank-cell';
  const rank = document.createElement('span');
  rank.className = `home-leaderboard-rank home-leaderboard-rank-${Number(entry.rank) || 0}`;
  rank.textContent = String(entry.rank ?? '–');
  rankCell.append(rank);
  const runner = document.createElement('th');
  runner.scope = 'row';
  runner.className = 'home-leaderboard-runner';
  runner.textContent = isMine ? `You (${entry.runnerName})` : entry.runnerName;
  const metrics = document.createElement('td');
  metrics.className = 'home-leaderboard-metrics';
  const primary = document.createElement('strong');
  primary.textContent = entry.primaryMetric || '';
  metrics.append(primary);
  if (entry.secondaryMetric) {
    const secondary = document.createElement('small');
    secondary.textContent = entry.secondaryMetric;
    metrics.append(secondary);
  }
  row.append(rankCell, runner, metrics);
  return row;
}

function renderMyStanding(slide, standing) {
  const table = slide.querySelector('.home-leaderboard-table');
  const body = table?.querySelector('tbody');
  const note = slide.querySelector('[data-my-standing-note]');
  if (!body || !note) return;

  const notes = {
    not_registered: 'You are not registered for this event.',
    unranked: 'You have no verified result here yet.',
    pending: 'Your entry is waiting for verification.',
    not_listed: 'You are not shown on this leaderboard.'
  };
  const message = standing.state === 'ranked'
    ? `You are ranked ${standing.own.rank} of ${standing.population} in ${standing.groupLabel}.`
    : notes[standing.state];
  if (!message) return;
  note.textContent = message;
  note.hidden = false;
  slide.dataset.ownStanding = '1';

  // Swap the whole table body, so the top rows and the own row always come from one response.
  if (!standing.entries?.length) return;
  const rows = standing.entries.map((entry) => buildStandingRow(entry, entry.isCurrentUser));
  if (standing.state === 'ranked' && !standing.entries.some((entry) => entry.isCurrentUser)) {
    const ownRow = buildStandingRow(standing.own, true);
    ownRow.classList.add('home-leaderboard-row-gap');
    rows.push(ownRow);
  }
  body.replaceChildren(...rows);
  table.classList.toggle('home-leaderboard-table-compact', rows.length > 5);
  if (standing.groupKey !== slide.dataset.groupKey) {
    const caption = table.querySelector('caption');
    const link = slide.querySelector('.home-leaderboard-footer a');
    if (caption) caption.textContent = `Top verified standings, ${standing.groupLabel}`;
    if (link) link.href = `/events/${standing.eventSlug}/leaderboard?distance=${encodeURIComponent(standing.groupKey)}`;
  }
}

function initLeaderboardCarousel(carousel) {
  if (carousel.dataset.carouselInitialized === '1') return;
  carousel.dataset.carouselInitialized = '1';

  const AUTO_ADVANCE_MS = 7000;
  const track = carousel.querySelector('[data-leaderboard-track]');
  const slides = Array.from(carousel.querySelectorAll('[data-leaderboard-slide]'));
  const controls = carousel.querySelector('[data-leaderboard-controls]');
  const toggle = carousel.querySelector('[data-leaderboard-toggle]');
  const dots = Array.from(carousel.querySelectorAll('[data-leaderboard-dot]'));
  const current = carousel.querySelector('[data-leaderboard-current]');
  const status = carousel.querySelector('[data-leaderboard-status]');
  if (!track || !controls || !toggle || slides.length < 2) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Temporary holds: auto-advance resumes when they clear. `playing` is the visitor's choice.
  const holds = { hover: false, focus: false, offscreen: false };
  let playing = !reducedMotion.matches;
  let index = 0;
  let timer = null;
  let settleTimer = null;

  const schedule = () => {
    window.clearTimeout(timer);
    if (!playing || document.hidden || Object.values(holds).some(Boolean)) return;
    timer = window.setTimeout(() => goTo(index + 1), AUTO_ADVANCE_MS);
  };

  const setPlaying = (next) => {
    playing = next;
    carousel.dataset.playing = playing ? '1' : '0';
    toggle.setAttribute('aria-label', playing ? 'Pause automatic slides' : 'Play automatic slides');
    schedule();
  };

  const render = () => {
    slides.forEach((slide, position) => { slide.inert = position !== index; });
    dots.forEach((dot, position) => dot.setAttribute('aria-current', position === index ? 'true' : 'false'));
    if (current) current.textContent = String(index + 1);
  };

  const scrollToIndex = (behavior) => {
    // Scroll the track only; scrollIntoView could move the page.
    track.scrollTo({ left: index * track.clientWidth, behavior });
  };

  const goTo = (nextIndex) => {
    index = (nextIndex + slides.length) % slides.length;
    render();
    scrollToIndex(reducedMotion.matches ? 'auto' : 'smooth');
    schedule();
  };

  const announce = () => {
    if (status) status.textContent = `Event ${index + 1} of ${slides.length}: ${slides[index].dataset.slideTitle}`;
  };

  const goToManually = (nextIndex) => {
    setPlaying(false);
    goTo(nextIndex);
    announce();
  };

  carousel.querySelector('[data-leaderboard-prev]')?.addEventListener('click', () => goToManually(index - 1));
  carousel.querySelector('[data-leaderboard-next]')?.addEventListener('click', () => goToManually(index + 1));
  dots.forEach((dot, position) => dot.addEventListener('click', () => goToManually(position)));

  toggle.addEventListener('click', () => {
    // Pressing play overrides the hover and focus that the press itself causes.
    holds.hover = false;
    holds.focus = false;
    setPlaying(!playing);
  });

  // A scroll that settles on a different slide was a swipe or trackpad scroll.
  track.addEventListener('scroll', () => {
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(() => {
      const settled = Math.min(slides.length - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth)));
      if (settled === index) return;
      index = settled;
      render();
      setPlaying(false);
      announce();
    }, 150);
  }, { passive: true });

  const setHold = (name, value) => {
    holds[name] = value;
    schedule();
  };
  carousel.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse') setHold('hover', true);
  });
  carousel.addEventListener('pointerleave', () => setHold('hover', false));
  carousel.addEventListener('focusin', (event) => {
    if (event.target.matches(':focus-visible')) setHold('focus', true);
  });
  carousel.addEventListener('focusout', (event) => {
    if (!carousel.contains(event.relatedTarget)) setHold('focus', false);
  });
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) setPlaying(false); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => setHold('offscreen', !entry.isIntersecting), { threshold: 0.4 }).observe(carousel);
  }
  window.addEventListener('resize', () => {
    window.clearTimeout(settleTimer);
    scrollToIndex('auto');
  });

  controls.hidden = false;
  render();
  setPlaying(playing);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initMainUi);
} else {
  initMainUi();
}
