import { distanceM } from './route.js';

export function checkDelivery({ claimed, received, tankerCapacity, driverLocation, colony }) {
  const reasons = [];
  if (claimed > tankerCapacity) reasons.push('Claimed amount is more than the tanker can carry');
  const away = distanceM(driverLocation, colony);
  if (away > 200) reasons.push(`Driver was ${Math.round(away)} m away from the colony`);
  if (received < 0.8 * claimed) reasons.push(`Only ${received} L reached the tank, driver claimed ${claimed} L`);
  return reasons;
}

function toText(d) {
  return JSON.stringify([d.id, d.colonyId, d.tankerId, d.claimed, d.received,
    d.status, d.reasons, d.time]);
}

export async function makeHash(delivery, prevHash) {
  const data = new TextEncoder().encode(prevHash + toText(delivery));
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export function chainOf(deliveries) {
  return deliveries.filter(d => d.hash).sort((a, b) => a.seq - b.seq);
}

export async function verifyChain(deliveries) {
  const chain = chainOf(deliveries);
  if (!chain.length) return 'No completed deliveries to check yet';
  let prev = 'START';
  for (const d of chain) {
    if (d.prevHash !== prev) return `Broken link before record ${d.id}: a record may be missing or reordered`;
    if (d.hash !== await makeHash(d, prev)) return `Record ${d.id} was edited after it was saved`;
    prev = d.hash;
  }
  return `All ${chain.length} records are intact`;
}