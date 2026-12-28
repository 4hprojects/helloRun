/*
 * Philippine address lookup for the shipping form. The postal code fills or narrows the
 * province and city, and the city decides which barangays are listed. Without this script,
 * or when a list cannot load, the plain text fields still work and the server decides.
 */
(function initPhilippineAddressFields() {
  'use strict';

  const OTHER = '__other';
  const DATA_URL = '/data/ph-address';
  const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

  function setup(group) {
    const form = group.closest('form');
    const version = encodeURIComponent(group.dataset.version || '');
    const zipInput = group.querySelector('[data-ph-zip]');
    const status = group.querySelector('[data-ph-status]');
    const barangayLists = new Map();
    let places = null;
    let isLoading = false;
    let latestCity = '';

    const field = (part) => group.querySelector(`[data-ph-part="${part}"]`);
    const getJson = async (path) => {
      const response = await fetch(`${DATA_URL}/${path}?v=${version}`);
      if (!response.ok) throw new Error(`Address list ${path} returned ${response.status}`);
      return response.json();
    };
    const say = (text) => { if (status) status.textContent = text; };
    // The page's own summary and error handling listen for change events on the form.
    const announceChange = () => form?.dispatchEvent(new Event('change'));

    const swap = (part, tagName) => {
      const current = field(part);
      if (current.tagName === tagName.toUpperCase()) return current;
      const next = document.createElement(tagName);
      ['id', 'name', 'data-ph-part', 'aria-invalid', 'aria-describedby', 'autocomplete'].forEach((name) => {
        if (current.hasAttribute(name)) next.setAttribute(name, current.getAttribute(name));
      });
      if (tagName === 'input') {
        next.type = 'text';
        next.maxLength = 100;
        next.placeholder = ' ';
      }
      next.disabled = current.disabled;
      current.replaceWith(next);
      return next;
    };

    /** @param {Array<{label: string, names: string[]}>} groups */
    const fillSelect = (part, prompt, groups, value, { allowOther = true } = {}) => {
      const names = groups.flatMap((item) => item.names);
      const match = names.find((name) => normalize(name) === normalize(value));
      // An answer that is not in the list is kept as typed, never dropped.
      if (value && !match && allowOther) {
        swap(part, 'input').value = value;
        return;
      }
      const select = swap(part, 'select');
      select.replaceChildren(new Option(prompt, ''));
      groups.forEach(({ label, names: groupNames }) => {
        let parent = select;
        if (label) {
          parent = document.createElement('optgroup');
          parent.label = label;
          select.append(parent);
        }
        groupNames.forEach((name) => parent.append(new Option(name, name)));
      });
      if (allowOther && names.length) select.append(new Option('Not listed. Type it instead.', OTHER));
      select.value = match || '';
    };

    const provinceName = (code) => places.provinces.find(([id]) => id === code)?.[1] || '';
    const provinceCode = () => places.provinces.find(([, name]) => normalize(name) === normalize(field('province').value))?.[0] || '';
    const citiesForZip = () => (places.zips[zipInput.value.trim()] || []).map((code) => places.cities.find(([id]) => id === code));
    const currentCity = () => {
      const province = provinceCode();
      return places.cities.find(([, name, parent]) => parent === province && normalize(name) === normalize(field('city').value));
    };

    const showCities = (value) => {
      const province = provinceCode();
      const all = places.cities.filter(([, , parent]) => parent === province).map(([, name]) => name);
      const suggested = citiesForZip().filter(([, , parent]) => parent === province).map(([, name]) => name);
      const groups = suggested.length > 1
        ? [{ label: `Postal code ${zipInput.value.trim()}`, names: suggested }, { label: 'Other places', names: all.filter((name) => !suggested.includes(name)) }]
        : [{ label: '', names: all }];
      fillSelect('city', province ? 'Select a city or municipality' : 'Select a province first', groups, value);
    };

    const showBarangays = async (value) => {
      const city = currentCity();
      latestCity = city?.[0] || '';
      if (!city) {
        // A typed city has no list, so its barangay is typed too.
        if (field('city').tagName === 'INPUT') swap('barangay', 'input').value = value || '';
        else fillSelect('barangay', 'Select a city first', [{ label: '', names: [] }], value);
        return;
      }
      const [code, , province] = city;
      try {
        if (!barangayLists.has(province)) barangayLists.set(province, getJson(`barangays/${province}.json`));
        const byCity = await barangayLists.get(province);
        if (latestCity !== code) return;
        fillSelect('barangay', 'Select a barangay', [{ label: '', names: byCity[code] || [] }], value);
      } catch (_) {
        barangayLists.delete(province);
        if (latestCity === code) swap('barangay', 'input').value = value || '';
      }
    };

    const describeZip = () => {
      const zip = zipInput.value.trim();
      if (!/^\d{4}$/.test(zip)) return say('');
      const matches = citiesForZip();
      if (!matches.length) return say('We could not find this postal code. Choose the province and city.');
      const names = matches.map(([, name, province]) => `${name}, ${provinceName(province)}`).join(' or ');
      const city = currentCity();
      if (city && !matches.some(([code]) => code === city[0])) return say(`${zip} is usually for ${names}. Check the postal code.`);
      return say(matches.length > 1 && !city ? `${zip} covers ${names}. Choose yours.` : '');
    };

    const applyZip = async () => {
      const matches = /^\d{4}$/.test(zipInput.value.trim()) ? citiesForZip() : [];
      const before = currentCity()?.[0];
      if (matches.length && !matches.some(([code]) => code === before)) {
        const provinces = new Set(matches.map(([, , province]) => province));
        if (provinces.size === 1) field('province').value = provinceName(matches[0][2]);
        showCities(matches.length === 1 ? matches[0][1] : '');
        await showBarangays('');
      }
      describeZip();
      announceChange();
    };

    const start = async () => {
      if (places || isLoading || group.hidden) return;
      isLoading = true;
      try {
        places = await getJson('places.json');
      } catch (_) {
        return;
      } finally {
        isLoading = false;
      }
      const typed = { province: field('province').value, city: field('city').value, barangay: field('barangay').value };
      // An unknown province stays as typed, together with the city and barangay below it.
      const isKnownProvince = !typed.province || Boolean(provinceCode());
      if (!isKnownProvince) return;
      fillSelect('province', 'Select a province', [{ label: '', names: places.provinces.map(([, name]) => name) }], typed.province, { allowOther: false });
      showCities(typed.city);
      await showBarangays(typed.barangay);
      if (typed.city) describeZip();
      else await applyZip();
    };

    zipInput.addEventListener('input', () => { if (places && field('province').tagName === 'SELECT') applyZip(); });
    group.addEventListener('change', async (event) => {
      const part = event.target.dataset?.phPart;
      if (!places || !part || field('province').tagName !== 'SELECT') return;
      if (event.target.value === OTHER) {
        const input = swap(part, 'input');
        input.value = '';
        if (part === 'city') await showBarangays('');
        input.focus();
        return announceChange();
      }
      if (part === 'province') {
        showCities('');
        await showBarangays('');
      } else if (part === 'city') {
        await showBarangays('');
        const city = currentCity();
        const zips = city ? Object.keys(places.zips).filter((zip) => places.zips[zip].includes(city[0])) : [];
        if (!zipInput.value.trim() && zips.length === 1) [zipInput.value] = zips;
      }
      describeZip();
      return announceChange();
    });
    // The group is hidden until the runner chooses an item that is shipped.
    new MutationObserver(start).observe(group, { attributes: true, attributeFilter: ['hidden'] });
    start();
  }

  const init = () => document.querySelectorAll('[data-ph-address]').forEach(setup);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
