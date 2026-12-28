/*
 * Opens a merch photo larger, over the form. The links work without this script: they open
 * the photo in a new tab. The native dialog handles Esc, and returns focus to the photo.
 */
(function initMerchPhotoViewer() {
  'use strict';

  let dialog = null;

  function buildDialog() {
    const element = document.createElement('dialog');
    element.className = 'merch-photo-viewer';
    element.setAttribute('aria-labelledby', 'merchPhotoTitle');
    element.innerHTML = [
      '<div class="merch-photo-viewer-bar">',
      '<h2 id="merchPhotoTitle"></h2>',
      '<button type="button" data-photo-close aria-label="Close photo">&times;</button>',
      '</div>',
      '<div class="merch-photo-viewer-stage">',
      '<button type="button" data-photo-zoom aria-pressed="false"><img alt=""></button>',
      '</div>'
    ].join('');
    document.body.appendChild(element);

    const zoomButton = element.querySelector('[data-photo-zoom]');
    zoomButton.addEventListener('click', () => setZoom(element, zoomButton.getAttribute('aria-pressed') !== 'true'));
    element.querySelector('[data-photo-close]').addEventListener('click', () => element.close());
    // Only the backdrop and the empty space around the photo close it.
    element.addEventListener('click', (event) => {
      if (event.target === element || event.target.classList.contains('merch-photo-viewer-stage')) element.close();
    });
    return element;
  }

  function setZoom(element, isZoomed) {
    const stage = element.querySelector('.merch-photo-viewer-stage');
    const button = element.querySelector('[data-photo-zoom]');
    button.setAttribute('aria-pressed', String(isZoomed));
    button.setAttribute('aria-label', isZoomed ? 'Fit photo to screen' : 'Zoom in on photo');
    element.classList.toggle('is-zoomed', isZoomed);
    // Start from the middle, so both the front and the back are one swipe away.
    stage.scrollLeft = isZoomed ? (stage.scrollWidth - stage.clientWidth) / 2 : 0;
    stage.scrollTop = isZoomed ? (stage.scrollHeight - stage.clientHeight) / 2 : 0;
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('[data-merch-photo]');
    // Ctrl, Shift, and Cmd clicks keep their usual meaning: open in a new tab or window.
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || typeof HTMLDialogElement === 'undefined') return;
    event.preventDefault();
    dialog ||= buildDialog();
    const image = dialog.querySelector('img');
    image.src = link.href;
    image.alt = link.dataset.merchPhoto;
    dialog.querySelector('h2').textContent = link.dataset.merchPhoto;
    dialog.showModal();
    setZoom(dialog, false);
  });
})();
