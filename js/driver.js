import { subscribe, update } from './firebase.js';
import { roadRoute } from './route.js';
import { liveStock, currentTemperature } from './predict.js';
import { checkDelivery, makeHash, chainOf } from './fraud.js';
import { isComplete, measuredLitres, count } from './verify.js';

import { requireRole } from './auth.js';

const me = await requireRole('driver');
const $ = id => document.getElementById(id);
let state, shownId;

const map = L.map('map').setView([22.6, 79], 5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const layer = L.layerGroup().addTo(map);


const myTask = s => s.deliveries.find(d => d.tankerId === me.tanker && d.status === 'onway');

function progress(task) {
  const before = task ? count(task, 'before') : 0;
  const step = !task ? -1 : before < 3 ? 0 : count(task, 'after') < 3 ? 1 : 2;
  [...$('steps').children].forEach((li, i) => li.classList.toggle('on', i === step));
  $('hint').textContent = ['Go to the colony and wait for 3 residents to record the tank level.',
    'Now fill the tank. Residents will record the new level.',
    'Enter the litres and the code a resident gives you.'][step] || '';
  $('confirm').disabled = step !== 2;
}

function render() {
  document.querySelector('header span').textContent = state.tankers.find(t => t.id === me.tanker)?.name || 'No tanker assigned to you';
  const task = myTask(state);
  progress(task);
  $('form').hidden = !task;
  if (task?.id === shownId && task) return;
  shownId = task?.id;
  layer.clearLayers();
  if (!task) { $('task').textContent = 'No delivery yet. A task appears here when the control room sends your tanker.'; return; }
  const colony = state.colonies.find(c => c.id === task.colonyId);
  const tanker = state.tankers.find(t => t.id === task.tankerId);
  $('task').textContent = `${colony.name} | finding route...`;
  $('claimed').value = tanker.capacity;
  $('otp').value = '';
  showRoute(state.depot, colony);
}

async function showRoute(depot, colony) {
  try {
    const route = await roadRoute(depot, colony);
    $('task').textContent = `${colony.name} | ${route.km.toFixed(1)} km | ${route.minutes} min`;
    const line = L.polyline(route.line, { color: '#19c3e6', weight: 5 }).addTo(layer);
    L.marker(colony).addTo(layer).bindTooltip(colony.name);
    map.invalidateSize();
    map.fitBounds(line.getBounds(), { padding: [30, 30] });
  } catch (error) {
    $('task').textContent = `${colony.name} | route not available`;
    L.marker(colony).addTo(layer).bindTooltip(colony.name);
  }
}

const getLocation = () => new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
  p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), reject,
  { enableHighAccuracy: true, timeout: 10000 }));

function say(text, colour) {
  $('message').textContent = text;
  $('message').className = colour;
}

$('confirm').onclick = async () => {
  const task = myTask(state);
  const claimed = Number($('claimed').value);
  if (!task || claimed <= 0) return say('Enter the litres delivered', 'red');

  const colony = state.colonies.find(c => c.id === task.colonyId);
  let location;
  try { location = me.demo ? { lat: colony.lat, lng: colony.lng } : await getLocation(); }
  catch { return say('Location not found. Allow location access.', 'red'); }

  const otp = $('otp').value.trim();
  let result = ['This delivery is no longer open', 'red'];
  $('confirm').disabled = true;
  try {
    await update(async s => {
      const d = s.deliveries.find(x => x.id === task.id && x.status === 'onway');
      if (!d) return;
      const c = s.colonies.find(x => x.id === d.colonyId);

      if (!isComplete(d)) { result = ['Resident readings are not complete', 'red']; return; }
      const received = measuredLitres(d, c.capacity);

      if (otp !== d.otp) {
        d.tries += 1;
        if (d.tries === 3) s.alerts.push({ text: `${c.name}: ${d.tankerId} entered a wrong code 3 times` });
        result = ['Wrong code', 'red'];
        return;
      }
      const tankerCapacity = state.tankers.find(t => t.id === d.tankerId).capacity;
      const reasons = checkDelivery({ claimed, received, tankerCapacity, driverLocation: location, colony: c });

      const now = liveStock(c, currentTemperature(s));
      c.stock = Math.min(c.capacity, now + received);
      c.stockAt = Date.now();

      const chain = chainOf(s.deliveries);
      Object.assign(d, {
        claimed, received, reasons, time: new Date().toISOString(),
        status: reasons.length ? 'suspicious' : 'verified', seq: chain.length + 1
      });
      d.prevHash = chain.length ? chain[chain.length - 1].hash : 'START';
      d.hash = await makeHash(d, d.prevHash);

      if (reasons.length) s.alerts.push({ text: `${c.name} (${d.tankerId}): ${reasons.join('; ')}` });
      result = reasons.length
        ? ['Recorded with a problem: ' + reasons.join('; '), 'yellow']
        : ['Delivery verified ✅', 'green'];
    });
    say(...result);
  } catch (error) {
    say('Could not save: ' + error.message, 'red');
  }
  $('confirm').disabled = false;
};

subscribe(s => { state = s; render(); });
