'use strict';
(() => {
  const root = document.querySelector('[data-yim-studio]');
  if (!root) return;
  const form = root.querySelector('[data-design-form]');
  const message = root.querySelector('[data-studio-message]');
  const preview = root.querySelector('[data-studio-preview]');
  const download = root.querySelector('[data-download]');
  const share = root.querySelector('[data-native-share]');
  const endpoint = `/api/runner/year-in-motion/${root.dataset.year}`;
  let imageUrl;
  let currentBlob;
  let previewSettings;
  let sequence = 0;
  let previewTimer;
  const metricInputs = [...form.querySelectorAll('[name=metrics]')];
  const unavailableMetrics = new Set(metricInputs.filter(input => input.disabled));
  const updateMetricLimit = () => {
    const count = metricInputs.filter(input => input.checked && !unavailableMetrics.has(input)).length;
    const label = root.querySelector('[data-metric-count]');
    if (label) label.textContent = `${count} of 6 metrics selected`;
    metricInputs.forEach(input => { input.disabled = unavailableMetrics.has(input) || count >= 6 && !input.checked; });
  };
  metricInputs.forEach(input => input.addEventListener('change', updateMetricLimit));
  updateMetricLimit();
  const settings = () => { const data = new FormData(form); return { template: data.get('template'), theme: data.get('theme'), size: data.get('size'), alias: data.get('alias'), showName: data.get('showName') === 'on', metrics: data.getAll('metrics') }; };
  const invalidate = () => { currentBlob = null; previewSettings = null; download.disabled = true; share.disabled = true; };
  async function request(operation, method, body, image = false) {
    const response = await fetch(`${endpoint}/${operation}`, { method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf }, body: JSON.stringify(body) });
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message || 'Unable to create your image. Please retry.'); }
    return image ? response.blob() : response.json();
  }
  async function updatePreview() {
    const requestNumber = ++sequence;
    invalidate();
    const chosen = settings();
    message.textContent = 'Creating your preview…';
    try {
      const blob = await request('preview', 'POST', { revision: root.dataset.revision, settings: chosen }, true);
      if (requestNumber !== sequence) return;
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      imageUrl = URL.createObjectURL(blob);
      preview.src = imageUrl; preview.hidden = false;
      currentBlob = blob; previewSettings = chosen;
      download.disabled = false; share.disabled = false;
      message.textContent = 'Preview ready. These are the exact settings used for your download.';
    } catch (error) { if (requestNumber === sequence) message.textContent = error.message; }
  }
  const changed = () => {
    sequence += 1; invalidate(); clearTimeout(previewTimer);
    message.textContent = 'Settings changed. Updating your preview…';
    if (!form.querySelector('[type="submit"]').disabled) previewTimer = setTimeout(updatePreview, 600);
  };
  form.addEventListener('change', changed);
  form.addEventListener('input', changed);
  form.addEventListener('submit', (event) => { event.preventDefault(); updatePreview(); });
  root.querySelector('[data-save-design]').addEventListener('click', async () => {
    try { const result = await request('design', 'PUT', { version: Number(root.dataset.designVersion), settings: settings() }); root.dataset.designVersion = String(result.version); message.textContent = 'Your private design settings are saved.'; }
    catch (error) { message.textContent = error.message; }
  });
  root.querySelector('[data-reset-design]').addEventListener('click', async () => {
    if (!await (window.helloRunConfirm?.({ title: 'Delete saved design settings?', message: 'Your activity and downloaded files are unchanged.', confirmLabel: 'Delete settings' }) ?? Promise.resolve(false))) return;
    try { await request('design', 'DELETE', { version: Number(root.dataset.designVersion) }); window.location.reload(); }
    catch (error) { message.textContent = error.message; }
  });
  async function freshImage() {
    if (!currentBlob || !previewSettings) throw new Error('Update the preview first.');
    return request('export', 'POST', { revision: root.dataset.revision, settings: previewSettings }, true);
  }
  download.addEventListener('click', async () => {
    download.disabled = true;
    try { const blob = await freshImage(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `year-in-motion-${root.dataset.year}.png`; link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); message.textContent = 'Your PNG download is ready.'; }
    catch (error) { message.textContent = error.message; invalidate(); }
    finally { download.disabled = !currentBlob; }
  });
  if (navigator.share && navigator.canShare) share.hidden = false;
  share.addEventListener('click', async () => {
    try {
      const blob = await freshImage();
      const file = new File([blob], `year-in-motion-${root.dataset.year}.png`, { type: 'image/png' });
      if (!navigator.canShare({ files: [file] })) throw new Error('Image sharing is unavailable. Download the PNG instead.');
      if (window.HelloRunPrivacy?.analytics) fetch('/api/year-in-motion/events', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': root.dataset.csrf }, body: JSON.stringify({ event: 'share_requested' }) }).catch(() => {});
      await navigator.share({ files: [file], title: 'HelloRun Year in Motion' });
      message.textContent = 'Share dialog closed. Your destination controls whether it was posted.';
    } catch (error) { message.textContent = error.name === 'AbortError' ? 'Sharing canceled. Your preview is still here.' : error.message; }
  });
  root.querySelector('[data-copy-campaign]').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('https://hellorun.online/year-in-motion'); message.textContent = 'HelloRun campaign link copied.'; }
    catch (_) { message.textContent = 'Copy this link: https://hellorun.online/year-in-motion'; }
  });
  const openedRevision = new URLSearchParams(window.location.search).get('revision');
  if (openedRevision && openedRevision !== root.dataset.revision) message.textContent = 'Your activity changed since the recap. This Studio uses the refreshed summary. Update the preview to continue.';
  else if (!form.querySelector('[type="submit"]').disabled) updatePreview();
})();
