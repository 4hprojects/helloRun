(function initShareMenus() {
  'use strict';

  // Instagram accepts pictures from the phone's share sheet, not links from a website. On a phone
  // the page's share image goes to that sheet. Elsewhere a window offers the image to download.

  var statusTimer = null;
  var imageRequests = new Map();
  var viewer = null;

  function showStatus(message, isError) {
    var region = document.querySelector('[data-share-status]');
    if (!region) {
      region = document.createElement('div');
      region.className = 'share-status';
      region.setAttribute('data-share-status', '');
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
    }
    // An open window covers the page, so the message goes inside it.
    var host = viewer && viewer.open ? viewer : document.body;
    if (region.parentNode !== host) host.appendChild(region);
    window.clearTimeout(statusTimer);
    region.textContent = '';
    region.classList.toggle('is-error', Boolean(isError));
    window.requestAnimationFrame(function () {
      region.textContent = message;
      region.classList.add('is-visible');
    });
    statusTimer = window.setTimeout(function () { region.classList.remove('is-visible'); }, isError ? 6000 : 3500);
  }

  function copyWithField(value) {
    var field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    (viewer && viewer.open ? viewer : document.body).appendChild(field);
    field.select();
    var copied = false;
    try { copied = document.execCommand('copy'); } catch (_) { copied = false; }
    field.remove();
    return copied;
  }

  async function copyLink(value) {
    var copied = false;
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
    } catch (_) {
      copied = copyWithField(value);
    }
    showStatus(copied ? 'Link copied.' : 'Could not copy the link. Please try again.', !copied);
  }

  function readShare(root) {
    return {
      url: root.dataset.shareUrl || window.location.href,
      title: root.dataset.shareTitle || 'HelloRun',
      image: root.dataset.shareImage || ''
    };
  }

  function loadImage(path) {
    if (!imageRequests.has(path)) {
      var request = fetch(path, { credentials: 'same-origin' }).then(function (response) {
        if (!response.ok) throw new Error('Share image unavailable');
        return response.blob();
      }).then(function (blob) {
        return new File([blob], 'hellorun-share.jpg', { type: 'image/jpeg' });
      });
      request.catch(function () { imageRequests.delete(path); });
      imageRequests.set(path, request);
    }
    return imageRequests.get(path);
  }

  function canShareFile(file) {
    try {
      return Boolean(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (_) {
      return false;
    }
  }

  function isPhone() {
    return Boolean(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  function createViewer() {
    var dialog = document.createElement('dialog');
    dialog.className = 'share-viewer';
    dialog.setAttribute('aria-labelledby', 'shareViewerTitle');
    dialog.innerHTML = '<div class="share-viewer-bar"><h2 id="shareViewerTitle">Share to Instagram</h2>'
      + '<button type="button" class="share-viewer-close" aria-label="Close" data-share-close>&times;</button></div>'
      + '<img alt="" width="1080" height="1350">'
      + '<p>Download the image, then post it from the Instagram app. Links in captions cannot be tapped, so add yours to a Story sticker or your bio.</p>'
      + '<div class="share-viewer-actions"><button type="button" class="btn btn-primary" data-share-send hidden>Share image</button>'
      + '<a class="btn btn-primary" data-share-download download="hellorun-share.jpg">Download image</a>'
      + '<button type="button" class="btn btn-outline" data-share-copy>Copy link</button></div>';
    dialog.addEventListener('click', function (event) {
      if (event.target === dialog || event.target.closest('[data-share-close]')) dialog.close();
      else if (event.target.closest('[data-share-copy]')) copyLink(dialog.dataset.url);
      else if (event.target.closest('[data-share-send]')) sendImage(dialog.shareFile, dialog.dataset.title);
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function openViewer(share, file) {
    viewer = viewer || createViewer();
    viewer.shareFile = file || null;
    viewer.dataset.url = share.url;
    viewer.dataset.title = share.title;
    viewer.querySelector('img').src = share.image;
    viewer.querySelector('img').alt = 'Share image for ' + share.title;
    viewer.querySelector('[data-share-download]').href = share.image;
    viewer.querySelector('[data-share-send]').hidden = !file;
    viewer.querySelector('[data-share-download]').classList.toggle('btn-primary', !file);
    viewer.querySelector('[data-share-download]').classList.toggle('btn-outline', Boolean(file));
    if (typeof viewer.showModal === 'function') viewer.showModal();
    else window.open(share.image, '_blank', 'noopener');
  }

  async function sendImage(file, title) {
    try {
      await navigator.share({ files: [file], title: title });
      return true;
    } catch (error) {
      return Boolean(error && error.name === 'AbortError');
    }
  }

  async function shareToInstagram(share) {
    if (!share.image) {
      showStatus('This page has no image to share.', true);
      return;
    }
    if (!isPhone()) {
      openViewer(share, null);
      return;
    }
    var file;
    try {
      file = await loadImage(share.image);
    } catch (_) {
      showStatus('Could not load the image. Please try again.', true);
      return;
    }
    if (!canShareFile(file)) {
      openViewer(share, null);
      return;
    }
    // A slow image can outlast the tap that allows sharing. The window then offers a fresh tap.
    if (!await sendImage(file, share.title)) openViewer(share, file);
  }

  function closeMenu(menu, restoreFocus) {
    if (!menu || !menu.open) return;
    menu.open = false;
    if (restoreFocus) menu.querySelector('summary').focus();
  }

  function openMenus() {
    return Array.from(document.querySelectorAll('details[data-share][open]'));
  }

  // Listeners sit on the document because the dashboard replaces parts of the page.
  document.addEventListener('toggle', function (event) {
    var menu = event.target;
    if (!menu.matches || !menu.matches('details[data-share]') || !menu.open) return;
    openMenus().forEach(function (other) { if (other !== menu) closeMenu(other, false); });
    menu.querySelector('[role="menuitem"]').focus({ preventScroll: true });
    if (isPhone() && menu.dataset.shareImage) loadImage(menu.dataset.shareImage).catch(function () {});
  }, true);

  document.addEventListener('click', function (event) {
    var root = event.target.closest('[data-share]');
    openMenus().forEach(function (menu) { if (menu !== root) closeMenu(menu, false); });
    var option = root && event.target.closest('.share-option');
    if (!option) return;
    var action = option.dataset.shareAction;
    if (root.matches('details')) closeMenu(root, Boolean(action));
    if (action === 'copy') copyLink(readShare(root).url);
    if (action === 'instagram') shareToInstagram(readShare(root));
  });

  document.addEventListener('keydown', function (event) {
    var menu = openMenus()[0];
    if (!menu) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu(menu, true);
      return;
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].indexOf(event.key) === -1 || !menu.contains(event.target)) return;
    var items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
    var current = items.indexOf(event.target);
    event.preventDefault();
    if (event.key === 'Home') items[0].focus();
    else if (event.key === 'End') items[items.length - 1].focus();
    else items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
  });
})();
