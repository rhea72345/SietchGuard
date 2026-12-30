export const currentTemperature = state => state.temperature ?? 35;

const factor = temperature => 1 + 0.025 * Math.max(0, temperature - 35);

export function liveStock(colony, temperature, now = Date.now()) {
  const hours = (now - colony.stockAt) / 3600000;
  return Math.max(0, colony.stock - colony.avgUse * factor(temperature) * hours);
}

export function hoursLeft(colony, temperature) {
  return liveStock(colony, temperature) / (colony.avgUse * factor(temperature));
}

export function priority(colony, temperature, maxPopulation) {
  const urgency = Math.max(0, (24 - hoursLeft(colony, temperature)) / 24);
  return Math.round(100 * (0.7 * urgency + 0.3 * colony.population / maxPopulation));
}

export function statusOf(hours) {
  if (hours < 12) return 'red';
  if (hours < 24) return 'yellow';
  return 'green';
}

export const STATUS_TEXT = { red: 'Urgent', yellow: 'Soon', green: 'Safe' };
export const STATUS_COLOR = { red: '#ff4d5e', yellow: '#ffc53d', green: '#2ee59d' };
