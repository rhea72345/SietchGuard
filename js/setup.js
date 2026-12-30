import { requireRole } from './auth.js';
import { subscribe, update } from './firebase.js';

await requireRole('admin');
const $ = id => document.getElementById(id);
const clean = text => text.replace(/[<>&"]/g, '').trim();
let picked, centred = false;

const map = L.map('map').setView([22.6, 79], 5);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  { attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
const pin = L.marker([0, 0]);
const layer = L.layerGroup().addTo(map);

map.on('click', e => {
  picked = { lat: e.latlng.lat, lng: e.latlng.lng };
  pin.setLatLng(picked).addTo(map);
  $('picked').textContent = `${picked.lat.toFixed(5)}, ${picked.lng.toFixed(5)}`;
});

$('depot').onclick = () => {
  if (!picked) return alert('Tap a place on the map first');
  update(s => { s.depot = picked; });
};

const nextId = (list, letter) => letter + (Math.max(0, ...list.map(x => Number(x.id.slice(1)))) + 1);

$('sample').onclick = async () => {
  await update(s => {
    if (s.colonies.length || s.tankers.length) return;
    s.depot = { lat: 28.66, lng: 77.22 };
    s.colonies = [
      ['C1', 'Colony A', 28.655, 77.238, 1500, 15000, 4000, 14400],
      ['C2', 'Colony B', 28.672, 77.230, 1200, 12000, 6500, 12000],
      ['C3', 'Colony C', 28.650, 77.210, 700, 10000, 9500, 6000]
    ].map(([id, name, lat, lng, population, capacity, stock, daily]) => ({
      id, name, lat, lng, population, capacity, stock,
      stockAt: Date.now(), avgUse: daily / 24
    }));
    s.tankers = [
      { id: 'T1', name: 'Tanker 1', capacity: 5000 },
      { id: 'T2', name: 'Tanker 2', capacity: 8000 }
    ];
  });
  alert('Sample data is ready (existing data is not changed)');
};

$('addColony').onclick = async () => {
  const name = clean($('cname').value);
  const [population, capacity, stock, daily] =
    ['population', 'capacity', 'stock', 'daily'].map(id => Number($(id).value));
  if (!picked || !name || population <= 0 || capacity <= 0 || daily <= 0 ||
      $('stock').value === '' || stock < 0 || stock > capacity) {
    return alert('Select a place and fill every field correctly');
  }
  await update(s => {
    s.colonies.push({
      id: nextId(s.colonies, 'C'), name, lat: picked.lat, lng: picked.lng,
      population, capacity, stock, stockAt: Date.now(), avgUse: daily / 24
    });
  });
  alert('Colony saved');
};

$('addTanker').onclick = async () => {
  const name = clean($('tname').value);
  const capacity = Number($('tcap').value);
  if (!name || capacity <= 0) return alert('Enter the vehicle number and size');
  await update(s => { s.tankers.push({ id: nextId(s.tankers, 'T'), name, capacity }); });
  alert('Tanker saved');
};

$('saved').addEventListener('click', e => {
  const id = e.target.dataset.remove;
  if (!id || !confirm('Remove this item?')) return;
  update(s => {
    const busy = s.deliveries.some(d => d.status === 'onway' && (d.colonyId === id || d.tankerId === id));
    if (busy) return;
    s.colonies = s.colonies.filter(c => c.id !== id);
    s.tankers = s.tankers.filter(t => t.id !== id);
  });
});

subscribe(state => {
  layer.clearLayers();
  if (state.depot) {
    L.circleMarker(state.depot).addTo(layer).bindTooltip('Depot');
    if (!centred) { map.setView(state.depot, 13); centred = true; }
  }
  state.colonies.forEach(c => L.circleMarker(c, { color: '#ff4d5e' }).addTo(layer).bindTooltip(c.name));
  $('saved').innerHTML = [...state.colonies, ...state.tankers]
    .map(x => `<li><b>${x.id}</b> ${x.name} <button data-remove="${x.id}">Remove</button></li>`).join('');
});
