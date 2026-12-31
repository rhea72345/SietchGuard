import { subscribe, update, ONLINE } from './firebase.js';
import { hoursLeft, liveStock, priority, scoreParts, statusOf, currentTemperature, STATUS_TEXT } from './predict.js';
import { verifyChain } from './fraud.js';
import { count, trustScore } from './verify.js';

import { requireRole } from './auth.js';

await requireRole('admin');
const $ = id => document.getElementById(id);
let state, depotPin, weatherAt = 0;

const map = L.map('map').setView([22.6, 79], 5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const markers = L.layerGroup().addTo(map);

const activeDeliveries = () => state.deliveries.filter(d => d.status === 'onway');

function render() {
  if (state.depot && !depotPin) {
    depotPin = L.marker(state.depot).addTo(map).bindTooltip('Depot');
    map.setView(state.depot, 13);
  }
  const temp = currentTemperature(state);
  const maxPop = Math.max(...state.colonies.map(c => c.population));
  const list = state.colonies.map(c => {
    const hours = hoursLeft(c, temp);
    return { ...c, hours, level: statusOf(hours), score: priority(c, temp, maxPop), parts: scoreParts(c, temp, maxPop) };
  }).sort((a, b) => b.score - a.score);

  $('urgent').textContent = list.filter(c => c.level === 'red').length;
  $('active').textContent = activeDeliveries().length;
  $('problems').textContent = state.alerts.length;

  markers.clearLayers();
  list.forEach(c => {
    const icon = L.divIcon({ className: '', html: `<div class="dot ${c.level}"></div>`, iconSize: [18, 18] });
    L.marker([c.lat, c.lng], { icon }).addTo(markers)
      .bindTooltip(`${c.name}: ${c.hours.toFixed(1)} h (${STATUS_TEXT[c.level]})`);
  });

  const free = state.tankers.filter(t => !activeDeliveries().some(d => d.tankerId === t.id));
  if (!$('colonies').contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') {
    $('colonies').innerHTML = list.map(c => {
      const d = activeDeliveries().find(x => x.colonyId === c.id);
      let action = '<p>All tankers are busy or none added.</p>';
      if (d) {
        action = `<p>${state.tankers.find(t => t.id === d.tankerId)?.name} is on the way.<br>Resident readings: before ${count(d, 'before')}/3, after ${count(d, 'after')}/3</p>`;
      } else if (free.length) {
        const options = free.map(t => `<option value="${t.id}">${t.name} (${t.capacity} L)</option>`).join('');
        action = `<select id="t-${c.id}">${options}</select><button class="primary" data-colony="${c.id}">Send tanker</button>`;
      }
      return `<div class="card"><h2>${c.name}</h2><span class="badge ${c.level}">${STATUS_TEXT[c.level]}</span>
        <p>Water left for about <b>${Math.round(c.hours)} hours</b></p><p><small>Priority ${c.score}/100 = urgency ${c.parts.urgency} + people ${c.parts.people}</small></p>${action}</div>`;
    }).join('') || '<p>No colonies yet. Add them in setup.</p>';
  }

  const done = state.deliveries.filter(d => d.status !== 'onway');
  const sum = list => list.reduce((total, value) => total + value, 0);
  const hoursAdded = sum(done.map(d => {
    const colony = state.colonies.find(c => c.id === d.colonyId);
    return colony?.avgUse ? d.received / colony.avgUse : 0;
  }));
  $('impact').innerHTML = done.length ? `
    <li>${done.filter(d => d.status === 'verified').length} of ${done.length} deliveries verified</li>
    <li>${sum(done.map(d => d.received))} L confirmed by residents</li>
    <li>${sum(done.map(d => Math.max(0, d.claimed - d.received)))} L claimed but not confirmed</li>
    <li>About ${Math.round(hoursAdded)} hours of water supply added</li>` : '<li>Results appear after the first delivery.</li>';

  $('trust').innerHTML = state.tankers.map(t => {
    const score = trustScore(state.deliveries, t.id);
    return `<li class="${score >= 80 ? 'green' : score >= 50 ? 'yellow' : 'red'}">${t.name}: ${score} out of 100</li>`;
  }).join('') || '<li>No tankers yet</li>';
  $('alerts').innerHTML = state.alerts.map(x => `<li class="red">${x.text}</li>`).reverse().join('')
    || '<li class="green">No problems reported</li>';
}

$('colonies').addEventListener('click', e => {
  const colonyId = e.target.dataset.colony;
  if (!colonyId) return;
  const tankerId = $(`t-${colonyId}`).value;
  update(s => {
    const busy = s.deliveries.some(d => d.status === 'onway' &&
      (d.tankerId === tankerId || d.colonyId === colonyId));
    if (busy) return;
    const otp = String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000);
    s.deliveries.push({ id: 'DL' + Date.now(), colonyId, tankerId, otp, status: 'onway', tries: 0,
      readings: { before: {}, after: {} } });
  });
});

$('verify').onclick = async () => ($('chain').textContent = await verifyChain(state.deliveries));

async function loadWeather() {
  if (!state.depot || Date.now() - weatherAt < 1800000) return;
  weatherAt = Date.now();
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?current=temperature_2m' +
      `&latitude=${state.depot.lat}&longitude=${state.depot.lng}`;
    const data = await (await fetch(url)).json();
    await update(s => { s.temperature = data.current.temperature_2m; });
  } catch (error) {
    console.warn('Weather not available', error);
  }
}

subscribe(s => { state = s; render(); loadWeather(); });
setInterval(() => { if (state) { render(); loadWeather(); } }, 60000);
console.log(ONLINE ? 'Firebase mode' : 'Local mode');