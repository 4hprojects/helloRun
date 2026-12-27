(function () {
  'use strict';

  function initializeIcons() {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }

  function setupFilters() {
    var filters = document.querySelector('[data-badge-filters]');
    if (!filters) return;

    var buttons = Array.from(filters.querySelectorAll('[data-scope]'));
    var cards = Array.from(document.querySelectorAll('[data-badge-grid] [data-badge-scope]'));
    var status = document.querySelector('[data-badge-filter-status]');

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        var selectedScope = button.dataset.scope || 'all';
        var visibleCount = 0;

        buttons.forEach(function (candidate) {
          var isSelected = candidate === button;
          candidate.classList.toggle('is-active', isSelected);
          candidate.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
        });

        cards.forEach(function (card) {
          var isVisible = selectedScope === 'all' || card.dataset.badgeScope === selectedScope;
          card.hidden = !isVisible;
          if (isVisible) visibleCount += 1;
        });

        if (status) {
          var scopeLabel = selectedScope === 'all' ? 'all' : button.childNodes[0].textContent.trim();
          status.textContent = 'Showing ' + scopeLabel + ' ' + visibleCount + ' verified badge' + (visibleCount === 1 ? '' : 's') + '.';
        }
      });
    });
  }

  initializeIcons();
  setupFilters();
})();
