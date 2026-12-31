import { initialState } from './data.js';

export const DEMO_PASSWORD = 'water123';
export const DEMO_USERS = {
  'admin@sietch.demo': { label: 'Admin', role: 'admin' },
  'driver@sietch.demo': { label: 'Driver', role: 'driver' },
  'resident1@sietch.demo': { label: 'Resident 1', role: 'resident' },
  'resident2@sietch.demo': { label: 'Resident 2', role: 'resident' },
  'resident3@sietch.demo': { label: 'Resident 3', role: 'resident' }
};
const KEY = 'sietchguard-demo';
const PAGE = { admin: 'admin.html', driver: 'driver.html', resident: 'resident.html' };

export function enterDemo(email) {
  const user = { ...DEMO_USERS[email], id: email.split('@')[0], colony: 'C1', tanker: 'T1', demo: true };
  sessionStorage.setItem('demo', JSON.stringify(user));
  location.href = PAGE[user.role];
}

function nextStep() {
  const state = JSON.parse(localStorage.getItem(KEY));
  const delivery = state?.deliveries.find(d => d.status === 'onway');
  if (!delivery) {
    return state?.deliveries.length
            ? ['admin@sietch.demo', 'Delivery complete. See Impact on Admin, or press Restart to try again']
      : ['admin@sietch.demo', 'As Admin, send a tanker to Colony A'];
  }
  const missing = phase => [1, 2, 3].find(n => delivery.readings?.[phase]?.['resident' + n] === undefined);
  const before = missing('before');
  if (before) return [`resident${before}@sietch.demo`, `Resident ${before}: save level 27 before filling`];
  const after = missing('after');
  if (after) return [`resident${after}@sietch.demo`, `Resident ${after}: save 60 (full delivery) or 34 (short delivery)`];
  return ['driver@sietch.demo', `Driver: confirm using code ${delivery.otp}`];
}

export function showGuide(user) {
  const bar = document.createElement('aside');
  bar.className = 'guide';
  bar.innerHTML = `<div><small>Demo tour · you are ${user.label}</small><b></b></div><button id="next">Go</button><button id="restart">Restart</button>`;
  document.querySelector('header').after(bar);
  let target;
  const refresh = () => {
    const [email, text] = nextStep();
    target = email;
    bar.querySelector('b').textContent = text;
  };
  bar.querySelector('#next').onclick = () => enterDemo(target);
  bar.querySelector('#restart').onclick = () => {
    localStorage.removeItem(KEY);
    enterDemo('admin@sietch.demo');
  };
  window.addEventListener('local-change', refresh);
  window.addEventListener('storage', refresh);
  refresh();
}

export function demoState() {
  const colony = (id, name, lat, lng, population, capacity, stock, daily) =>
    ({ id, name, lat, lng, population, capacity, stock, stockAt: Date.now(), avgUse: daily / 24 });
  return {
    ...initialState(),
    depot: { lat: 28.66, lng: 77.22 },
    colonies: [
      colony('C1', 'Colony A', 28.655, 77.238, 1500, 15000, 4000, 14400),
      colony('C2', 'Colony B', 28.672, 77.230, 1200, 12000, 6500, 12000),
      colony('C3', 'Colony C', 28.650, 77.210, 700, 10000, 9500, 6000)
    ],
    tankers: [{ id: 'T1', name: 'Tanker 1', capacity: 5000 }]
  };
}
