'use strict';

const get = id => document.getElementById(id);
const phases = [...document.querySelectorAll('[data-phase]')];
const names = {landing: 'Arrival', gate: 'Return gate', home: 'Roundtable Hold', before: 'Earlier view'};
const notes = {
  21: 'The revised landing leads to the exterior stairs.',
  22: 'The Settlement gate is beside the arrival point. The combat test used an earlier build.',
  23: 'The route opens under a ruined archway.',
  26: 'The shadows behind the bright columns are unusually deep.',
  27: 'The first sample showed both grounded and falling. The gate and return samples were stable.',
  28: 'Black patches are visible on the floor of the banner hall.',
  29: 'The floating wall above the courtyard no longer blocks the arch.',
  32: 'The gate is over the crest. Rectangular scenery edges are visible in the distance.',
  33: 'Firelink Shrine and the Cemetery of Ash share this map.',
  36: 'The gate stands on the sloped roof. A seam is visible in the distance.',
  37: 'The distant ridge ends abruptly.',
  40: 'The travel menu calls this Filianore’s Rest. The in-game title reads The Ringed City.',
  41: 'The return beam is to the left of the landing.'
};
const prior = {
  21: 'Visits v2 opened in a lower room. Select Arrival to see the new exterior landing.',
  29: 'A floating wall crossed the courtyard in Visits v4. Select Arrival to compare the arch.'
};
const number = n => String(n).padStart(2, '0');

function mount(routes) {
  const slots = routes.map(r => Number(r.map.split('_')[1]));
  let current = 0;
  const buttons = routes.map((r, i) => {
    const item = document.createElement('button');
    item.type = 'button';
    const n = document.createElement('span');
    n.textContent = number(i + 1);
    item.append(n, r.name);
    item.addEventListener('click', () => select(i));
    get('list').append(item);
    get('destination').add(new Option(r.name, String(i)));
    return item;
  });
  function select(index, phase = 'landing') {
    current = (index + routes.length) % routes.length;
    const r = routes[current], slot = slots[current];
    if (!(phase in names) || (phase === 'before' && !prior[slot])) phase = 'landing';
    const active = buttons[current];
    for (const el of buttons) el.setAttribute('aria-pressed', String(el === active));
    const list = get('list');
    if (active.offsetTop < list.scrollTop || active.offsetTop + active.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
    }
    get('destination').value = String(current);
    get('name').textContent = r.name;
    get('index').textContent = number(current + 1) + ' / ' + routes.length;
    get('map').textContent = r.map;
    for (const el of phases) {
      el.hidden = el.dataset.phase === 'before' && !prior[slot];
      el.setAttribute('aria-pressed', String(el.dataset.phase === phase));
    }
    const file = 'captures/' + slot + '-' + phase + '.jpg';
    get('full').href = file;
    get('scene').alt = r.name + ' · ' + names[phase];
    get('scene').src = file;
    const sample = r.samples[r[phase]];
    get('reading').textContent = sample ? sample.hp.toLocaleString('en-US') + ' HP' : 'Earlier build';
    get('detail').textContent = {
      landing: notes[slot] || 'The character landed on solid ground.',
      gate: 'The Examine prompt appeared at the test gate.',
      home: 'The character returned to Roundtable Hold on solid ground.',
      before: prior[slot]
    }[phase];
    for (const k of ['enemies', 'bossParts', 'npcParts', 'treasures']) {
      get(k).textContent = r.placements[k];
    }
    history.replaceState(null, '', '#' + slot + '-' + phase);
  }
  function fromHash() {
    const match = /^#(\d{2})-(landing|gate|home|before)$/.exec(location.hash);
    if (!match || !slots.includes(Number(match[1]))) return false;
    select(slots.indexOf(Number(match[1])), match[2]);
    return true;
  }
  get('destination').onchange = e => select(Number(e.target.value));
  get('next').onclick = () => select(current + 1);
  get('prev').onclick = () => select(current - 1);
  for (const el of phases) el.onclick = () => select(current, el.dataset.phase);
  for (const link of document.querySelectorAll('[data-jump]')) {
    link.addEventListener('click', () => {
      select(slots.indexOf(Number(link.dataset.jump)));
      get('full').focus({preventScroll: true});
      get('journeys').scrollIntoView();
    });
  }
  get('load').hidden = true;
  get('picker').hidden = get('current').hidden = false;
  const anchor = location.hash;
  if (!fromHash()) {
    select(slots.indexOf(21));
    if (['#data', '#findings', '#journeys'].includes(anchor)) {
      history.replaceState(null, '', anchor);
      document.querySelector(anchor).scrollIntoView();
    }
  }
  window.addEventListener('hashchange', fromHash);
}
get('load').hidden = false;
fetch('trips.json').then(response => {
  if (!response.ok) throw new Error('Missing data');
  return response.json();
}).then(data => mount(data.routes)).catch(() => {
  get('picker').hidden = get('current').hidden = true;
  get('load').hidden = false;
  get('load').textContent = 'The destinations could not load. Refresh this page or download the route table below.';
});
