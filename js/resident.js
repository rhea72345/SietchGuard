import { requireRole } from './auth.js';
import { subscribe, update } from './firebase.js';
import { hoursLeft, liveStock, statusOf, currentTemperature, STATUS_TEXT } from './predict.js';
import { count, isComplete } from './verify.js';

const me = await requireRole('resident');
const $ = id => document.getElementById(id);
let state;

const active = s => s.deliveries.find(d => d.colonyId === me.colony && d.status === 'onway');

function phaseFor(d) {
  if (!d) return 'level';
  if (count(d, 'before') < 3) return d.readings?.before?.[me.id] === undefined ? 'before' : 'wait';
  return d.readings?.after?.[me.id] === undefined && count(d, 'after') < 3 ? 'after' : 'wait';
}

function render() {
  const colony = state.colonies.find(c => c.id === me.colony);
  if (!colony) { $('place').textContent = 'Your colony is not set up yet'; $('entry').hidden = true; return; }
  const temp = currentTemperature(state);
  const percent = Math.round(100 * liveStock(colony, temp) / colony.capacity);
  const hours = hoursLeft(colony, temp);
  const level = statusOf(hours);
  $('place').textContent = colony.name;
  $('water').style.height = percent + '%';
  $('level').textContent = percent + '%';
  $('hours').innerHTML = `About ${Math.round(hours)} hours of water left <span class="badge ${level}">${STATUS_TEXT[level]}</span>`;

  const d = active(state);
  const phase = phaseFor(d);
  const ready = d && isComplete(d);
  const text = {
    level: ['No tanker coming right now', 'You can still update the tank level.', 'Update tank level'],
    before: ['A tanker is coming', 'Record the level BEFORE water is filled.', 'Save level before filling'],
    after: ['Filling time', 'Once the tanker has finished, record the new level.', 'Save level after filling'],
    wait: ['Thank you', ready ? '' : `Waiting for others: before ${count(d || {}, 'before')}/3, after ${count(d || {}, 'after')}/3`, '']
  }[phase];
  $('title').textContent = ready ? 'Tell this code to the driver' : text[0];
  $('help').textContent = text[1];
  $('send').textContent = text[2];
  $('entry').hidden = phase === 'wait';
  $('otp').textContent = ready ? d.otp : '';

  $('history').innerHTML = state.deliveries
    .filter(x => x.colonyId === me.colony && x.status !== 'onway')
    .map(x => `<li class="${x.status === 'verified' ? 'green' : 'yellow'}">${new Date(x.time).toLocaleDateString()}: ${x.received} L received (${x.status === 'verified' ? 'verified' : 'problem found'})</li>`)
    .reverse().join('') || '<li>No deliveries yet</li>';
}

$('send').onclick = async () => {
  const value = Number($('mark').value);
  if ($('mark').value === '' || value < 0 || value > 100) { $('message').textContent = 'Enter a number from 0 to 100'; return; }
  await update(s => {
    const d = active(s);
    const phase = phaseFor(d);
    if (phase === 'level') {
      const c = s.colonies.find(x => x.id === me.colony);
      c.stock = c.capacity * value / 100;
      c.stockAt = Date.now();
    } else if (phase !== 'wait') {
      d.readings = d.readings || {};
      d.readings[phase] = d.readings[phase] || {};
      d.readings[phase][me.id] = value;
    }
  });
  $('message').textContent = 'Saved';
  $('mark').value = '';
};

$('report').onclick = async () => {
  if (!confirm('Report that water did not arrive?')) return;
  await update(s => {
    const name = s.colonies.find(c => c.id === me.colony).name;
    s.alerts.push({ text: `${name}: a resident reports that water did not arrive` });
  });
  $('message').textContent = 'Reported to the control room';
};

subscribe(s => { state = s; render(); });
