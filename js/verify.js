export const NEEDED = 3;

export function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

export function count(delivery, phase) {
  return Object.keys(delivery.readings?.[phase] || {}).length;
}

export function isComplete(delivery) {
  return count(delivery, 'before') >= NEEDED &&
    count(delivery, 'after') >= NEEDED;
}

export function measuredLitres(delivery, capacity) {
  const before = median(Object.values(delivery.readings.before));
  const after = median(Object.values(delivery.readings.after));
  return Math.round(Math.max(0, after - before) / 100 * capacity);
}

export function trustScore(deliveries, tankerId) {
  const bad = deliveries.filter(d => d.tankerId === tankerId && d.status === 'suspicious').length;
  return Math.max(0, 100 - 20 * bad);
}
