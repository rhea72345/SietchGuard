export const currentTemperature = state => state.temperature ?? 35;

const factor = temperature => 1 + 0.025 * Math.max(0, temperature - 35);

const hourlyUse = (colony, temperature) => Math.max(colony.avgUse || 0, 0.001) * factor(temperature);

export function liveStock(colony, temperature, now = Date.now()) {
  const hours = (now - colony.stockAt) / 3600000;
  return Math.max(0, colony.stock - hourlyUse(colony, temperature) * hours);
}

export function hoursLeft(colony, temperature) {
  return liveStock(colony, temperature) / hourlyUse(colony, temperature);
}

export function scoreParts(colony, temperature, maxPopulation) {
  const urgency = Math.max(0, (24 - hoursLeft(colony, temperature)) / 24);
  return {
    urgency: Math.round(70 * urgency),
    people: Math.round(30 * (colony.population || 0) / (maxPopulation || 1))
  };
}

export function priority(colony, temperature, maxPopulation) {
  const parts = scoreParts(colony, temperature, maxPopulation);
  return parts.urgency + parts.people;
}

export function statusOf(hours) {
  if (hours < 12) return 'red';
  if (hours < 24) return 'yellow';
  return 'green';
}

export const STATUS_TEXT = { red: 'Urgent', yellow: 'Soon', green: 'Safe' };
export const STATUS_COLOR = { red: '#ff4d5e', yellow: '#ffc53d', green: '#2ee59d' };