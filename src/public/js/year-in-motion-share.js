'use strict';
(() => {
  const root = document.querySelector('[data-yim-recap]');
  if (!root) return;
  const sheet = root.querySelector('[data-share-sheet]');
  if (!sheet) return;
  const image = sheet.querySelector('[data-share-image]');
  const message = sheet.querySelector('[data-share-message]');
  const options = sheet.querySelector('[data-share-options]');
  const download = sheet.querySelector('[data-share-download]');
  const nativeShare = sheet.querySelector('[data-share-native]');
  let opener;
  let card;
  let imageUrl;
  let file;
  let sequence = 0;
  let controller;
  const invalidate = () => {
    sequence += 1;
    controller?.abort();
    file = null;
    download.disabled = true;
    nativeShare.disabled = true;
    image.hidden = true;
    if (imageUrl) { URL.revokeObjectURL(imageUrl); imageUrl = null; }
  };
  const generate = async () => {
    invalidate();
    const requested = sequence;
    controller = new AbortController();
    message.textContent = 'Preparing your private share image…';
    const values = new FormData(options);
    try {
      const response = await fetch(`/api/runner/year-in-motion/${root.dataset.yimYear}/export`, {
        method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf },
        body: JSON.stringify({ revision: root.dataset.revision, recapRevision: root.dataset.recapRevision, card,
          settings: { size: values.get('size'), alias: values.get('alias'), showName: values.get('showName') === 'on' } })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || (response.status === 429 ? 'Image creation is busy. Wait before retrying.' : 'Unable to create this image. Please retry.'));
      }
      const blob = await response.blob();
      if (sequence !== requested || !sheet.open) return;
      file = new File([blob], `year-in-motion-${root.dataset.yimYear}-${card}.png`, { type: 'image/png' });
      imageUrl = URL.createObjectURL(blob);
      image.src = imageUrl;
      image.hidden = false;
      download.disabled = false;
      nativeShare.hidden = !(navigator.share && navigator.canShare?.({ files: [file] }));
      nativeShare.disabled = nativeShare.hidden;
      message.textContent = 'Image ready. Review it, then download or share.';
    } catch (error) {
      if (sequence === requested && error.name !== 'AbortError') message.textContent = error.message;
    }
  };
  const close = () => {
    invalidate();
    if (sheet.open && sheet.close) sheet.close(); else sheet.removeAttribute('open');
    opener?.focus();
  };
  root.querySelectorAll('[data-share-card]').forEach(button => button.addEventListener('click', () => {
    if (button.disabled) return;
    opener = button;
    card = button.dataset.shareCard;
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute('open', '');
    sheet.querySelector('[data-share-close]').focus();
    generate();
  }));
  sheet.querySelector('[data-share-close]').addEventListener('click', close);
  sheet.addEventListener('cancel', event => { event.preventDefault(); close(); });
  sheet.addEventListener('close', () => { invalidate(); opener?.focus(); });
  sheet.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const controls = [...sheet.querySelectorAll('button, input, select, a[href]')].filter(node => !node.disabled && !node.hidden);
    const first = controls[0]; const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });
  options.addEventListener('input', () => { invalidate(); message.textContent = 'Settings changed. Select Update image to prepare your new preview.'; });
  options.addEventListener('submit', event => { event.preventDefault(); generate(); });
  options.querySelector('[name=size]').addEventListener('change', generate);
  download.addEventListener('click', () => {
    if (!file || !imageUrl) return;
    const link = document.createElement('a'); link.href = imageUrl; link.download = file.name; link.click();
    message.textContent = 'Your PNG download is ready.';
  });
  nativeShare.addEventListener('click', async () => {
    if (!file) return;
    try {
      // The file is prepared before this fresh user gesture; no network await precedes native sharing.
      const sharing = navigator.share({ files: [file], title: 'HelloRun Year in Motion' });
      if (window.HelloRunPrivacy?.analytics) fetch('/api/year-in-motion/events', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf }, body: JSON.stringify({ event: 'share_requested' }) }).catch(() => {});
      await sharing;
      message.textContent = 'Share dialog closed. Your destination controls whether it was posted.';
    } catch (error) { message.textContent = error.name === 'AbortError' ? 'Sharing canceled. Your image is still ready.' : 'Sharing is unavailable. Download the PNG instead.'; }
  });
})();
